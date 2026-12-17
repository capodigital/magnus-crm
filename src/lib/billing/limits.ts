import 'server-only'

import type { Prisma } from '../../../prisma/generated/prisma'
import { CrmError } from '@/lib/crm/contracts'
import { fits, planCode, plans, type PlanCode } from './plans'

type Tx = Prisma.TransactionClient

export async function lockTenant(tx: Tx, id: string) {
  await tx.$queryRaw`SELECT id FROM tenants WHERE id = ${id} FOR UPDATE`
}

export async function lockedAccount(tx: Tx, tenantId: string) {
  await lockTenant(tx, tenantId)

  return tx.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    include: { _count: { select: { memberships: true, whatsappPhoneNumbers: true } } }
  })
}

type Account = Awaited<ReturnType<typeof lockedAccount>>

export function checkCapacity(account: Pick<Account, '_count'>, code: PlanCode, addedUsers = 0, addedPhones = 0) {
  const counts = account._count

  if (!fits(code, counts.memberships + addedUsers, counts.whatsappPhoneNumbers + addedPhones))
    throw new CrmError(
      'El plan ' +
        plans[code].name +
        ' permite ' +
        plans[code].users +
        ' usuarios y ' +
        plans[code].phones +
        ' números. Elige un plan con más capacidad.',
      409
    )
}

export function assertPaid(
  account: Pick<
    Account,
    'stripeSubscriptionId' | 'subscriptionStatus' | 'billingMode' | 'stripeRenewsAt' | 'subscriptionEndsOn' | 'planCode'
  >
) {
  if (account.billingMode === 'META_ONLY' && !account.stripeSubscriptionId) return
  if (!account.stripeSubscriptionId && process.env.BILLING_ENABLED !== 'true') return

  const expired = account.stripeSubscriptionId
    ? !account.stripeRenewsAt || account.stripeRenewsAt.getTime() <= Date.now()
    : account.subscriptionEndsOn && account.subscriptionEndsOn.getTime() + 86400000 <= Date.now()

  if (expired || !['ACTIVE', 'TRIAL'].includes(account.subscriptionStatus ?? '') || !planCode(account.planCode))
    throw new CrmError('Revisa la suscripción de tu empresa en Facturación para continuar.', 402)
}

export async function allowAddition(tx: Tx, tenantId: string, kind: 'user' | 'phone') {
  const account = await lockedAccount(tx, tenantId)

  if (kind === 'phone') assertPaid(account)
  const plan = planCode(account.planCode)

  if (plan) checkCapacity(account, plan, Number(kind === 'user'), Number(kind === 'phone'))
}
