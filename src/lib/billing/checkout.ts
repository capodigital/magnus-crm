import 'server-only'

import type Stripe from 'stripe'

import { CrmError } from '@/lib/crm/contracts'
import prisma from '@/lib/prisma'
import { checkCapacity, lockedAccount } from './limits'
import { plans, type PlanCode } from './plans'
import { checkoutReady, portalReady, getStripe, matchPrice, priceId, stripeConfig } from './stripe'

export const product = 'magnus-crm'
export const terminal = (status: string | null) => status === 'canceled' || status === 'incomplete_expired'
export const billingTransaction = { maxWait: 10000, timeout: 55000 }

export async function openBilling(
  tenantId: string,
  userId: string,
  code: PlanCode | null,
  stripe: Stripe = getStripe()
) {
  if (!(code ? checkoutReady() : portalReady())) throw new CrmError('El pago online aún no está configurado.', 503)
  const url = process.env.NEXT_PUBLIC_APP_URL!.replace(/\/$/, '') + '/billing'
  const live = stripeConfig()!.live

  if (code) {
    const price = await stripe.prices.retrieve(priceId(code)!)

    if (!price.active || price.livemode !== live || matchPrice(price) !== code)
      throw new CrmError('Precio no disponible.', 409)
  }

  return prisma.$transaction(async tx => {
    const tenant = await lockedAccount(tx, tenantId)

    const owner = await tx.membership.findFirst({
      where: { tenantId, userId, role: 'OWNER', user: { disabledAt: null } },
      select: { user: { select: { email: true } } }
    })

    if (!owner || tenant.status !== 'ACTIVE') throw new CrmError('Solo el propietario puede gestionar los pagos.', 403)
    if (tenant.stripeLive !== null && tenant.stripeLive !== live)
      throw new CrmError('La cuenta pertenece a otro entorno de Stripe.', 409)
    let customer = tenant.stripeCustomerId

    if (!code) {
      if (!customer) throw new CrmError('Esta empresa todavía no tiene una cuenta de facturación.', 409)

      const session = await stripe.billingPortal.sessions.create({
        customer,
        configuration: process.env.STRIPE_PORTAL_CONFIGURATION_ID,
        locale: 'es',
        return_url: url
      })

      return { url: session.url }
    }

    if (
      !tenant.stripeSubscriptionId &&
      tenant.subscriptionStatus === 'ACTIVE' &&
      (!tenant.subscriptionEndsOn || tenant.subscriptionEndsOn.getTime() + 86400000 > Date.now())
    )
      throw new CrmError('Ya tienes un plan manual activo. Contacta con soporte antes de pasar a Stripe.', 409)
    if (tenant.billingMode === 'META_ONLY') throw new CrmError('Tu empresa está exenta de la cuota del CRM.', 409)
    checkCapacity(tenant, code)
    if (tenant.stripeSubscriptionId && !terminal(tenant.stripeStatus))
      throw new CrmError('Ya existe una suscripción. Gestiona el plan desde Stripe.', 409)
    const metadata = { tenantId, product }

    if (!customer) {
      customer = (
        await stripe.customers.create(
          { email: owner.user.email ?? undefined, name: tenant.name, metadata },
          { idempotencyKey: 'magnus:customer:' + tenantId }
        )
      ).id
      await tx.tenant.update({ where: { id: tenantId }, data: { stripeCustomerId: customer, stripeLive: live } })
    }

    const sessions = await stripe.checkout.sessions.list({ customer, status: 'open', limit: 100 })
    const price = priceId(code)!
    let pending: string | undefined

    for (const session of sessions.data) {
      if (session.metadata?.tenantId !== tenantId || session.metadata?.product !== product) continue
      if (session.metadata.price === price && session.url && !pending) pending = session.url
      else await stripe.checkout.sessions.expire(session.id)
    }

    for await (const subscription of stripe.subscriptions.list({ customer, status: 'all', limit: 100 })) {
      if (!terminal(subscription.status))
        throw new CrmError('Ya existe una suscripción en Stripe. Actualiza la facturación.', 409)
    }

    if (pending) return { url: pending }

    const session = await stripe.checkout.sessions.create(
      {
        mode: 'subscription',
        customer,
        locale: 'es',
        client_reference_id: tenantId,
        line_items: [{ price, quantity: 1 }],
        allowed_payment_method_types: ['card'],
        metadata: { ...metadata, price },
        subscription_data: { metadata },
        success_url: url + '?checkout=success',
        cancel_url: url + '?checkout=cancel',
        custom_text: {
          submit: {
            message:
              'Magnus ' +
              plans[code].name +
              ' · ' +
              plans[code].usd +
              ' USD al mes con renovación automática. Meta factura por separado el consumo de WhatsApp a tu empresa.'
          }
        }
      },
      { idempotencyKey: ['magnus', tenantId, price, tenant.stripeAttempt].join(':') }
    )

    if (!session.url) throw new CrmError('No pudimos abrir el pago.', 502)
    await tx.tenant.update({ where: { id: tenantId }, data: { stripeAttempt: { increment: 1 } } })

    return { url: session.url }
  }, billingTransaction)
}
