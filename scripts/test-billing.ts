import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

import type Stripe from 'stripe'

import prisma, { disconnectPrisma } from '../src/lib/prisma'
import { currentMonth, period, recordDelivery, reserveSend, withReservation } from '../src/lib/billing/usage'
import { getBillingReport, overview } from '../src/lib/billing/report'
import { classify, estimate } from '../src/lib/billing/rates'
import { parseHealth } from '../src/lib/billing/meta-health'
import { budgetLevel, budgetLimit, fits } from '../src/lib/billing/plans'
import { openBilling, product } from '../src/lib/billing/checkout'
import { assertPaid, allowAddition } from '../src/lib/billing/limits'
import { getStripe, matchPrice, stripeConfig } from '../src/lib/billing/stripe'
import { handleStripeEvent, syncBilling } from '../src/lib/billing/sync'
import { POST } from '../src/app/api/billing/webhook/route'

async function test() {
  assert.ok(
    ['localhost', '127.0.0.1'].includes(new URL(process.env.DATABASE_URL ?? 'postgresql://invalid').hostname),
    'Use an isolated local database only.'
  )
  Object.assign(process.env, {
    STRIPE_SECRET_KEY: 'sk_test_offline',
    STRIPE_WEBHOOK_SECRET: 'whsec_offline',
    NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    STRIPE_PRICE_STARTER_MONTHLY: 'price_a',
    STRIPE_PRICE_BUSINESS_MONTHLY: 'price_b',
    STRIPE_PRICE_PRO_MONTHLY: 'price_c',
    STRIPE_PORTAL_CONFIGURATION_ID: 'bpc_tests',
    BILLING_ENABLED: 'false'
  })
  const production = { ...process.env, NODE_ENV: 'production', VERCEL_ENV: 'production' } as const
  const live = { ...production, STRIPE_SECRET_KEY: 'rk_live_fixture' }

  assert.equal(stripeConfig({ ...production, ALLOW_TEST_PAYMENTS: 'true' }), null)
  assert.equal(stripeConfig({ ...production, ALLOW_TEST_PAYMENTS: 'true', VERCEL_ENV: 'preview' })?.live, false)
  assert.equal(stripeConfig({ ...live, VERCEL_ENV: 'preview' }), null)
  assert.equal(stripeConfig({ ...live, NODE_ENV: 'development' }), null)
  assert.equal(stripeConfig({ ...live, STRIPE_WEBHOOK_SECRET: '' }), null)
  assert.equal(stripeConfig(live)?.live, true)
  assert.equal(budgetLimit(300, 150), 150)
  assert.equal(budgetLimit(null, 0), 0)
  assert.deepEqual(
    [0, 50, 80, 90, 100].map(p => budgetLevel(100, p * 100)),
    [0, 50, 80, 90, 100]
  )
  assert.equal(fits('PRO', 15, 5), true)
  assert.equal(fits('BUSINESS', 6, 2), false)
  assert.equal(estimate('525555555555', 'MARKETING').costUnits, 397)
  assert.equal(estimate('+1 809 555 0100', 'UTILITY').costUnits, 113)
  assert.equal(estimate('34600000000', 'SERVICE').costUnits, 200)
  assert.equal(estimate(null, 'SERVICE').costUnits, null)
  assert.equal(classify({ type: 'free_entry_point', billable: true }), 'FREE_ENTRY')
  assert.equal(classify(undefined), 'UNKNOWN')
  assert.equal(period('2026-12').lt.toISOString(), '2027-01-01T00:00:00.000Z')
  assert.equal(parseHealth({ health_status: { entities: [{ errors: [{ error_code: 141006 }] }] } }).paymentIssue, true)
  const key = randomUUID()

  const tenantId = 'company-' + key,
    other = 'other-' + key,
    userId = 'owner-' + key,
    customer = 'cus_' + key

  const eventId = 'evt_' + key

  try {
    await prisma.user.create({ data: { id: userId, email: key + '@test.invalid' } })
    await prisma.tenant.create({
      data: {
        name: key,
        slug: key,
        id: tenantId,
        whatsappCapCents: 4,
        planCode: 'STARTER',
        memberships: { create: { userId, isOwner: true, role: 'OWNER' } }
      }
    })
    await prisma.tenant.create({ data: { name: other, slug: other, id: other } })
    const phone = await prisma.whatsappPhoneNumber.create({ data: { tenantId, phoneNumberId: key, wabaId: key } })

    await assert.rejects(
      prisma.$transaction(tx => allowAddition(tx, tenantId, 'phone')),
      /permite/
    )
    await assert.rejects(reserveSend(other, key, '525555555555', 'MARKETING'), /disponible/)

    const send = (id: string) =>
      withReservation(tenantId, key, '525555555555', 'MARKETING', async () => ({ messages: [{ id }] }))

    await send('m1')
    await assert.rejects(send('m2'), /presupuesto/)

    const event = {
      externalMessageId: 'm1',
      externalStatus: 'delivered',
      eventTimestamp: new Date(),
      contactWaId: '525555555555',
      rawPayload: { status: { pricing: { category: 'marketing', type: 'regular' } } }
    }

    await recordDelivery(tenantId, phone.id, event)
    await recordDelivery(tenantId, phone.id, { ...event, externalStatus: 'read', rawPayload: {} })
    await recordDelivery(tenantId, phone.id, event)
    const report = () => getBillingReport(tenantId, currentMonth())
    const initial = await report()

    assert.equal(initial.totals.units, 397)
    assert.equal(initial.totals.paid, 1)
    assert.equal(initial.totals.pending, 0)
    assert.equal(initial.details.length, 0)
    assert.equal((await getBillingReport(tenantId, currentMonth(), true)).details.length, 1)
    assert.equal((await getBillingReport(other, currentMonth())).totals.delivered, 0)
    assert.equal((await overview(currentMonth(), key, 1)).items.length, 2)
    await prisma.tenant.update({ where: { id: tenantId }, data: { whatsappCapCents: 0 } })
    await withReservation(tenantId, key, '525555555555', 'SERVICE', async () => ({ messages: [{ id: 's1' }] }))
    await recordDelivery(tenantId, phone.id, {
      ...event,
      externalMessageId: 's1',
      rawPayload: { status: { pricing: { category: 'service', type: 'free_customer_service' } } }
    })
    await prisma.whatsappUsage.createMany({
      data: Array.from({ length: 999 }, () => ({
        tenantId,
        phoneId: phone.id,
        market: 'MX',
        category: 'SERVICE',
        pricingType: 'FREE',
        costUnits: 0
      }))
    })
    assert.equal((await report()).totals.free, 1000)
    await assert.rejects(reserveSend(tenantId, key, '525555555555', 'SERVICE'), /presupuesto/)
    await prisma.tenant.update({ where: { id: tenantId }, data: { whatsappCapCents: null } })
    await assert.rejects(
      withReservation(tenantId, key, '525555555555', 'UTILITY', async () => {
        throw new Error('rejected')
      }),
      /rejected/
    )
    assert.equal((await report()).totals.pending, 0)
    await send('m3')
    await recordDelivery(tenantId, phone.id, { ...event, externalMessageId: 'm3', externalStatus: 'failed' })
    assert.equal((await report()).totals.pending, 0)
    process.env.BILLING_ENABLED = 'true'

    const price = {
      id: 'price_a',
      active: true,
      livemode: false,
      unit_amount: 2900,
      currency: 'usd',
      recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' }
    } as Stripe.Price

    assert.throws(() => matchPrice({ ...price, unit_amount: 100 }), /precio/)

    const sub = {
      id: 'sub_' + key,
      customer,
      metadata: { product, tenantId },
      livemode: false,
      status: 'active',
      latest_invoice: { status: 'open' },
      items: { data: [{ quantity: 1, price, current_period_end: Math.floor(Date.now() / 1000) + 86400 }] }
    } as unknown as Stripe.Subscription

    const subscriptions: Stripe.Subscription[] = []
    const sessions: Stripe.Checkout.SessionCreateParams[] = []

    const stripe = {
      prices: { retrieve: async () => price },
      customers: { create: async () => ({ id: customer }) },
      subscriptions: {
        list: () => ({
          data: subscriptions,
          has_more: false,
          async *[Symbol.asyncIterator]() {
            yield* subscriptions
          }
        })
      },
      checkout: {
        sessions: {
          list: async () => ({ data: sessions.map(s => ({ ...s, url: 'https://checkout.stripe.com/test' })) }),
          create: async (s: Stripe.Checkout.SessionCreateParams) => {
            sessions.push(s)

            return { url: 'https://checkout.stripe.com/test' }
          }
        }
      }
    } as unknown as Stripe

    await assert.rejects(openBilling(tenantId, 'intruder', 'STARTER', stripe), /propietario/)
    await openBilling(tenantId, userId, 'STARTER', stripe)
    await openBilling(tenantId, userId, 'STARTER', stripe)
    assert.equal(sessions.length, 1)
    assert.deepEqual(sessions[0].line_items, [{ price: 'price_a', quantity: 1 }])
    assert.equal(sessions[0].custom_text, undefined)
    assert.equal(sessions[0].allowed_payment_method_types, undefined)
    assert.deepEqual(sessions[0].subscription_data?.metadata, { product, tenantId })
    subscriptions.push(sub)

    const notification = {
      id: eventId,
      livemode: false,
      type: 'customer.subscription.updated',
      data: { object: { customer } }
    } as Stripe.Event

    await handleStripeEvent(notification, stripe)
    await handleStripeEvent(notification, stripe)
    const account = () => prisma.tenant.findUniqueOrThrow({ where: { id: tenantId } })

    assert.equal((await account()).subscriptionStatus, 'PAUSED')
    const pending = await account()

    assert.throws(() => assertPaid(pending), /suscripción/)
    await assert.rejects(openBilling(tenantId, userId, 'STARTER', stripe), /existe/)

    const receive = async (type: Stripe.Event.Type, suffix: string) => {
      await handleStripeEvent({ ...notification, type, id: eventId + suffix } as Stripe.Event, stripe)
    }

    const invoice = sub.latest_invoice as Stripe.Invoice

    invoice.status = 'paid'
    await receive('checkout.session.async_payment_succeeded', '-paid')
    assert.equal((await account()).subscriptionStatus, 'ACTIVE')
    assertPaid(await account())

    const firstEnd = sub.items.data[0].current_period_end

    sub.items.data[0].current_period_end += 30 * 86400
    await receive('invoice.paid', '-renewed')
    const renewed = await account()

    assertPaid(renewed)
    assert.equal(renewed.stripeRenewsAt?.getTime(), (firstEnd + 30 * 86400) * 1000)
    sub.status = 'past_due'
    await receive('invoice.payment_failed', '-failed')
    const overdue = await account()

    assert.throws(() => assertPaid(overdue), /suscripción/)
    assert.equal(overdue.subscriptionStatus, 'PAUSED')
    sub.status = 'active'
    await receive('invoice.paid', '-recovered')
    assertPaid(await account())
    await receive('invoice.payment_failed', '-failed')
    await receive('invoice.payment_failed', '-late')
    assertPaid(await account())
    sub.cancel_at_period_end = true
    await receive('customer.subscription.updated', '-scheduled')
    const scheduled = await account()

    assert.equal(scheduled.stripeCancelAtEnd, true)
    assertPaid(scheduled)
    sub.status = 'canceled'
    sub.cancel_at_period_end = false
    await receive('customer.subscription.deleted', '-deleted')
    const canceled = await account()

    assert.equal(canceled.subscriptionStatus, 'CANCELLED')
    assert.throws(() => assertPaid(canceled), /suscripción/)
    await syncBilling(tenantId, stripe)
    assert.equal((await account()).subscriptionStatus, 'CANCELLED')
    assert.equal(await prisma.stripeEvent.count({ where: { id: { startsWith: eventId } } }), 8)
    console.log('Renewal, failure, recovery, late delivery, duplicate event and scheduled cancellation passed.')
    const payload = JSON.stringify({ ...notification, type: 'ignored' })

    const post = (signature: string) =>
      POST(
        new Request('http://localhost/api/billing/webhook', {
          method: 'POST',
          headers: { 'stripe-signature': signature },
          body: payload
        })
      )

    assert.equal((await post('bad')).status, 400)
    assert.equal(
      (await post(getStripe().webhooks.generateTestHeaderString({ payload, secret: 'whsec_offline' }))).status,
      200
    )
    console.log('Billing, isolation, signed Stripe events, Meta usage and limits passed. No live requests.')
  } finally {
    await prisma.stripeEvent.deleteMany({ where: { id: { startsWith: eventId } } })
    await prisma.tenant.deleteMany({ where: { id: { in: [tenantId, other] } } })
    await prisma.user.deleteMany({ where: { id: userId } })
  }
}

test()
  .catch(e => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(disconnectPrisma)
