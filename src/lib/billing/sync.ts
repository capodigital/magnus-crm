import 'server-only'

import type Stripe from 'stripe'

import prisma from '@/lib/prisma'
import { CrmError } from '@/lib/crm/contracts'
import { billingTransaction, product, terminal } from './checkout'
import { lockedAccount } from './limits'
import { getStripe, matchPrice, stripeConfig } from './stripe'

export function subscriptionState(sub: Stripe.Subscription) {
  const item = sub.items.data[0]

  if (!item || item.quantity !== 1 || sub.items.has_more || sub.items.data.length !== 1)
    throw new CrmError('Suscripción incompatible. Revisa el plan en Stripe.', 409)
  const code = matchPrice(item.price)
  const renewal = new Date(item.current_period_end * 1000)

  // Delayed payment methods can activate a subscription while the invoice is still open.
  const invoice = sub.latest_invoice
  const paid = typeof invoice === 'object' && invoice?.status === 'paid'

  const status = terminal(sub.status)
    ? 'CANCELLED'
    : sub.pause_collection
      ? 'PAUSED'
      : sub.status === 'trialing'
        ? 'TRIAL'
        : sub.status === 'active' && paid
          ? 'ACTIVE'
          : 'PAUSED'

  return {
    planCode: code,
    subscriptionStatus: status as 'CANCELLED' | 'PAUSED' | 'TRIAL' | 'ACTIVE',
    subscriptionEndsOn: renewal,
    stripeSubscriptionId: sub.id,
    stripeStatus: sub.status,
    stripeRenewsAt: renewal,
    stripeCancelAtEnd: sub.cancel_at_period_end || Boolean(sub.cancel_at),
    stripeSyncedAt: new Date()
  }
}

// Retrieve the current state under the same lock as Checkout. Stripe can retry or reorder notifications.
async function reconcile(tenantId: string, stripe: Stripe, event?: Stripe.Event) {
  return prisma.$transaction(async tx => {
    const tenant = await lockedAccount(tx, tenantId)
    const customer = tenant.stripeCustomerId

    if (!customer || tenant.stripeLive !== stripeConfig()?.live)
      throw new CrmError('No hay una cuenta de Stripe en este entorno.', 409)

    if (event) {
      if (await tx.stripeEvent.findUnique({ where: { id: event.id } })) return
      await tx.stripeEvent.create({ data: { id: event.id, type: event.type } })
    }

    const { data, has_more } = await stripe.subscriptions.list({
      customer,
      status: 'all',
      limit: 100,
      expand: ['data.latest_invoice']
    })

    const owned = data.filter(
      sub =>
        sub.customer === customer &&
        sub.livemode === tenant.stripeLive &&
        sub.metadata.product === product &&
        sub.metadata.tenantId === tenantId
    )

    const current = owned.filter(sub => !terminal(sub.status))

    if (current.length > 1) throw new CrmError('Más de una suscripción activa. Revisa Stripe.', 409)
    const sub = current[0] ?? owned.find(s => s.id === tenant.stripeSubscriptionId) ?? owned[0]

    if (!sub) {
      if (tenant.stripeSubscriptionId || has_more)
        throw new CrmError('Stripe no devolvió la suscripción asociada.', 502)

      return
    }

    if (has_more && !current.length) throw new CrmError('Revisa el historial en Stripe.', 409)
    await tx.tenant.update({ where: { id: tenantId }, data: subscriptionState(sub) })
  }, billingTransaction)
}

export async function syncBilling(tenantId: string, stripe: Stripe = getStripe()) {
  await reconcile(tenantId, stripe)
}

export async function handleStripeEvent(event: Stripe.Event, stripe: Stripe = getStripe()) {
  if (event.livemode !== stripeConfig()?.live) throw new CrmError('Entorno de pago incorrecto.', 400)
  if (
    !/^(customer\.subscription\.|invoice\.|checkout\.session\.(completed|async_payment_succeeded|async_payment_failed)$)/.test(
      event.type
    )
  )
    return
  const obj = event.data.object as { customer?: string | { id: string } }
  const customer = typeof obj.customer === 'string' ? obj.customer : obj.customer?.id

  if (!customer) return
  const tenant = await prisma.tenant.findUnique({ where: { stripeCustomerId: customer }, select: { id: true } })

  if (tenant) await reconcile(tenant.id, stripe, event)
}
