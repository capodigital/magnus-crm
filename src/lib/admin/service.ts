import 'server-only'

import type { Prisma } from '../../../prisma/generated/prisma'

import { allowAddition, checkCapacity, lockedAccount } from '@/lib/billing/limits'
import { planCode as resolvePlan } from '@/lib/billing/plans'
import { createCompanyWorkspace } from '@/lib/auth/create-company-workspace'
import { booleanInput, choice, CrmError, objectInput, optionalText, textInput } from '@/lib/crm/contracts'
import prisma from '@/lib/prisma'
import { billingLabels, companyLabels, roleLabels, subscriptionLabels } from './contracts'

const option = <T extends Record<string, string>>(value: unknown, options: T) =>
  choice(value, Object.keys(options) as Array<Extract<keyof T, string>>)

const parseDay = (value: unknown) => {
  if (!value) return null

  const day = textInput(value, 'Fecha', 10)
  const date = new Date(day + 'T00:00:00.000Z')

  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day)
    throw new CrmError('Selecciona una fecha válida.')

  return date
}

type Tx = Prisma.TransactionClient
type Input = Record<string, unknown>

async function accountByEmail(tx: Tx, input: unknown) {
  const email = textInput(input, 'Correo', 254).toLowerCase()

  const user = await tx.user.findUnique({
    where: { email },
    select: { id: true, role: true, disabledAt: true }
  })

  if (!user || user.disabledAt) throw new CrmError('No hay una cuenta activa con ese correo.', 404)

  return { ...user, email }
}

async function saveSubscription(tx: Tx, id: string, data: Input) {
  const account = await lockedAccount(tx, id)

  if (account.stripeSubscriptionId || account.stripeCustomerId)
    throw new CrmError('Stripe gestiona esta suscripción. Actualiza su estado desde Facturación.', 409)
  const active = data.status !== 'NONE'
  const subscriptionStatus = active ? option(data.status, subscriptionLabels) : null
  const subscriptionEndsOn = active ? parseDay(data.endsOn) : null
  const planCode = active ? textInput(data.planCode, 'Plan', 60) : null
  const code = resolvePlan(planCode)

  if (code) checkCapacity(account, code)
  else if (active && planCode !== account.planCode && data.billingMode !== 'META_ONLY')
    throw new CrmError('Elige Starter, Business o Pro.')
  const billingMode = option(data.billingMode, billingLabels)

  await tx.tenant.update({
    where: { id },
    data: { subscriptionStatus, subscriptionEndsOn, planCode, billingMode },
    select: { id: true }
  })
}

async function changeAccess(tx: Tx, id: string, data: Input) {
  const membership = await tx.membership.findUniqueOrThrow({
    where: { id },
    select: { role: true, isOwner: true, user: { select: { role: true } } }
  })

  if (membership.isOwner || membership.role === 'OWNER' || membership.user.role === 'SUPER_ADMIN')
    throw new CrmError('No puedes modificar un acceso protegido.', 403)

  if (data.role === 'REMOVE') {
    await tx.membership.delete({ where: { id } })
  } else {
    await tx.membership.update({ where: { id }, data: { role: option(data.role, roleLabels) } })
  }
}

async function execute(tx: Tx, action: string, data: Input) {
  if (action === 'createCompany') {
    const owner = await accountByEmail(tx, data.email)

    const result = await createCompanyWorkspace(tx, {
      companyName: textInput(data.name, 'Nombre de empresa', 120),
      ownerId: owner.id,
      ownerEmail: owner.email
    })

    return result.tenantId
  }

  const id = textInput(data.id, 'Identificador', 100)

  switch (action) {
    case 'company': {
      const name = textInput(data.name, 'Nombre de empresa', 120)
      const status = option(data.status, companyLabels)

      const current = await tx.tenant.findUniqueOrThrow({
        where: { id },
        select: {
          name: true,
          memberships: { where: { user: { role: 'SUPER_ADMIN' }, isOwner: true }, take: 1, select: { id: true } }
        }
      })

      if (status !== 'ACTIVE' && current.memberships.length)
        throw new CrmError('Mantén activa la empresa del superadministrador para conservar la vista de cliente.', 409)

      await tx.tenant.update({ where: { id }, data: { name, status }, select: { id: true } })
      await tx.tenantBranding.updateMany({ where: { tenantId: id, appName: current.name }, data: { appName: name } })
      break
    }

    case 'user': {
      const user = await tx.user.findUniqueOrThrow({ where: { id }, select: { role: true, disabledAt: true } })

      if (user.role === 'SUPER_ADMIN') throw new CrmError('La cuenta del superadministrador está protegida.', 403)

      const disabledAt = booleanInput(data.disabled) ? (user.disabledAt ?? new Date()) : null

      await tx.user.update({
        where: { id },
        data: { name: optionalText(data.name, 120), disabledAt },
        select: { id: true }
      })
      break
    }

    case 'addMember': {
      const user = await accountByEmail(tx, data.email)

      if (user.role === 'SUPER_ADMIN') throw new CrmError('No se puede añadir esta cuenta desde el panel.', 403)

      await tx.tenant.findUniqueOrThrow({ where: { id }, select: { id: true } })
      await allowAddition(tx, id, 'user')
      await tx.membership.create({ data: { tenantId: id, userId: user.id, role: option(data.role, roleLabels) } })
      break
    }

    case 'membership':
      await changeAccess(tx, id, data)
      break
    case 'subscription':
      await saveSubscription(tx, id, data)
      break
    case 'whatsapp':
      await tx.whatsappPhoneNumber.update({
        where: { id },
        data: { pausedAt: booleanInput(data.paused) ? new Date() : null },
        select: { id: true }
      })
      break
    default:
      throw new CrmError('Acción desconocida.')
  }

  return id
}

export async function applyAdminChange(actorId: string, input: unknown) {
  const data = objectInput(input)
  const action = textInput(data.action, 'Acción', 32)

  return prisma.$transaction(
    async tx => {
      const actor = await tx.user.findFirst({
        where: { id: actorId, role: 'SUPER_ADMIN', disabledAt: null },
        select: { id: true }
      })

      if (!actor) throw new CrmError('Acceso denegado.', 403)

      const targetId = await execute(tx, action, data)

      await tx.platformAdminEvent.create({ data: { actorId, action, targetId } })

      return { ok: true }
    },
    { isolationLevel: 'Serializable' }
  )
}
