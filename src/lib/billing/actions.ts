import 'server-only'

import { headers } from 'next/headers'

import { getCurrentAppContext } from '@/lib/app-context'
import { requirePlatformAdmin } from '@/lib/admin/access'
import { choice, CrmError, integerInput, objectInput, textInput } from '@/lib/crm/contracts'
import prisma from '@/lib/prisma'
import { codes } from './plans'
import { openBilling } from './checkout'
import { syncBilling } from './sync'
import { refreshHealth } from './meta-health'

export async function billingAction(request: Request) {
  const h = await headers()
  const host = h.get('host')

  if (
    !host ||
    !request.headers.get('content-type')?.startsWith('application/json') ||
    h.get('origin') !== (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? 'http://' : 'https://') + host
  )
    throw new CrmError('Origen no permitido.', 403)
  const data = objectInput(await request.json())
  const admin = data.admin === true
  const context = await getCurrentAppContext()
  const actor = admin ? await requirePlatformAdmin(true) : context.session?.user?.id

  if (!actor) throw new CrmError('Inicia sesión para continuar.', 401)
  const membership = context.membership ?? context.memberships[0]
  const id = textInput(data.tenantId, 'Empresa', 100)

  if (!admin && (id !== membership?.tenantId || !['OWNER', 'ADMIN'].includes(membership.role)))
    throw new CrmError('No tienes acceso a la facturación de esta empresa.', 403)
  const action = choice(data.action, ['budget', 'health', 'sync', 'checkout', 'portal'])

  if (action === 'budget') {
    const limit = data.cents === null ? null : integerInput(data.cents, 100000000)

    await prisma.$transaction(async tx => {
      await tx.tenant.update({
        where: { id },
        data: admin ? { whatsappCapCents: limit } : { whatsappBudgetCents: limit }
      })
      if (admin) await tx.platformAdminEvent.create({ data: { actorId: actor, action: 'whatsappCap', targetId: id } })
    })
  } else if (action === 'health') {
    await refreshHealth(id, textInput(data.phoneId, 'Número', 100))
  } else if (action === 'sync') {
    await syncBilling(id)
  } else {
    if (admin || membership?.role !== 'OWNER') throw new CrmError('Solo el propietario puede gestionar pagos.', 403)

    return openBilling(id, actor, action === 'checkout' ? choice(data.plan, codes) : null)
  }

  return { ok: true }
}
