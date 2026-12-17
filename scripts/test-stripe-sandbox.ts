import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { setTimeout as delay } from 'node:timers/promises'

import Stripe from 'stripe'

import { codes, plans } from '../src/lib/billing/plans'
import { ensureStripeCatalog } from './stripe-catalog'

async function advance(stripe: Stripe, clock: string, until: number) {
  await stripe.testHelpers.testClocks.advance(clock, { frozen_time: until })

  for (let attempt = 0; attempt < 60; attempt++) {
    const state = await stripe.testHelpers.testClocks.retrieve(clock)

    if (state.status === 'ready' && state.frozen_time >= until) return
    if (state.status === 'internal_failure') break
    await delay(2000)
  }

  throw new Error('Reloj de prueba sin confirmar.')
}

async function test() {
  const key = process.env.STRIPE_SECRET_KEY
  const database = process.env.STRIPE_SANDBOX_DATABASE_URL

  if (!key?.startsWith('sk_test_') || process.env.NODE_ENV === 'production') {
    console.error('Se requiere la clave de prueba de Magnus en un entorno local.')
    process.exitCode = 1

    return
  }

  const target = database && URL.canParse(database) ? new URL(database) : null

  if (
    !target ||
    !['postgres:', 'postgresql:'].includes(target.protocol) ||
    !['localhost', '127.0.0.1'].includes(target.hostname) ||
    target.searchParams.has('host') ||
    target.searchParams.has('hostaddr')
  ) {
    console.error('Configura STRIPE_SANDBOX_DATABASE_URL con una base local aislada.')
    process.exitCode = 1

    return
  }

  // Keep the sandbox isolated from the app's normal database and signing secret.
  const secret = 'whsec_' + randomUUID()

  Object.assign(process.env, {
    DATABASE_URL: database,
    STRIPE_WEBHOOK_SECRET: secret,
    BILLING_ENABLED: 'true',
    NEXT_PUBLIC_APP_URL: 'http://localhost:3000'
  })
  const { default: prisma } = await import('../src/lib/prisma')
  const { openBilling, product } = await import('../src/lib/billing/checkout')
  const { assertPaid } = await import('../src/lib/billing/limits')
  const { syncBilling } = await import('../src/lib/billing/sync')
  const { POST } = await import('../src/app/api/billing/webhook/route')
  const stripe = new Stripe(key, { maxNetworkRetries: 1, timeout: 12000 })
  const id = 'sandbox-' + randomUUID()
  const eventId = 'evt_' + id
  const metadata = { product, tenantId: id }
  let clock: string | undefined
  let checkoutCustomer: string | undefined
  let createdUser = false
  let createdTenant = false
  const account = () => prisma.tenant.findUniqueOrThrow({ where: { id } })

  async function removeCheckoutCustomer() {
    if (checkoutCustomer) return stripe.customers.del(checkoutCustomer)

    // If Checkout fails, its database transaction rolls back after Stripe created the test customer.
    if (!createdTenant) return
    const { data } = await stripe.customers.list({ email: id + '@example.invalid' })

    for (const customer of data) {
      if (!customer.livemode && customer.metadata.tenantId === id && customer.metadata.product === product)
        await stripe.customers.del(customer.id)
    }
  }

  const sync = async () => {
    await syncBilling(id, stripe)

    return account()
  }

  try {
    await prisma.user.create({ data: { id, email: id + '@example.invalid' } })
    createdUser = true
    await prisma.tenant.create({
      data: {
        name: 'Magnus CRM · Prueba',
        slug: id,
        id,
        memberships: { create: { userId: id, role: 'OWNER', isOwner: true } }
      }
    })
    createdTenant = true
    const catalog = await ensureStripeCatalog(stripe)

    Object.assign(process.env, catalog)
    console.log('Catálogo de prueba preparado. Tres precios y un portal.')

    for (const plan of codes) {
      const { url } = await openBilling(id, id, plan, stripe)

      checkoutCustomer = (await account()).stripeCustomerId ?? undefined
      assert.ok(checkoutCustomer)
      const sessions = await stripe.checkout.sessions.list({ customer: checkoutCustomer, status: 'open', limit: 2 })

      assert.equal(sessions.data.length, 1)
      const session = sessions.data[0]

      assert.ok(!session.livemode && session.url === url && session.metadata?.tenantId === id)
      assert.equal(session.amount_total, plans[plan].usd * 100)
      assert.equal(session.currency, 'usd')
      await stripe.checkout.sessions.expire(session.id)
    }

    assert.ok((await openBilling(id, id, null, stripe)).url)
    console.log('Checkout y portal abiertos por API. Se han cerrado las sesiones de prueba sin realizar compras.')

    // Checkout is hosted. Exercise recurring billing separately with a clock and Stripe test methods.
    const timer = await stripe.testHelpers.testClocks.create({ frozen_time: Math.floor(Date.now() / 1000), name: id })

    clock = timer.id
    const customer = await stripe.customers.create({ test_clock: clock, metadata })

    assert.equal(customer.livemode, false)
    await prisma.tenant.update({ where: { id }, data: { stripeCustomerId: customer.id } })
    const good = await stripe.paymentMethods.attach('pm_card_visa', { customer: customer.id })
    const bad = await stripe.paymentMethods.attach('pm_card_chargeCustomerFail', { customer: customer.id })

    const sub = await stripe.subscriptions.create({
      customer: customer.id,
      items: [{ price: catalog.STRIPE_PRICE_STARTER_MONTHLY, quantity: 1 }],
      metadata,
      default_payment_method: good.id,
      payment_behavior: 'error_if_incomplete'
    })

    const invoice = async () => {
      const s = await stripe.subscriptions.retrieve(sub.id)

      assert.ok(typeof s.latest_invoice === 'string')

      return stripe.invoices.retrieve(s.latest_invoice)
    }

    // Post a signed local notification to the real handler. Stripe's external delivery is tested separately.
    const payload = JSON.stringify({
      id: eventId,
      type: 'customer.subscription.created',
      livemode: false,
      data: { object: sub }
    })

    for (let i = 0; i < 2; i++) {
      const response = await POST(
        new Request('http://localhost:3000/api/billing/webhook', {
          method: 'POST',
          headers: { 'stripe-signature': stripe.webhooks.generateTestHeaderString({ payload, secret }) },
          body: payload
        })
      )

      assert.equal(response.status, 200)
    }

    assert.equal(await prisma.stripeEvent.count({ where: { id: eventId } }), 1)
    const initial = await account()

    assert.equal(initial.subscriptionStatus, 'ACTIVE')
    assertPaid(initial)
    const monthly = plans.STARTER.usd * 100

    assert.equal((await invoice()).amount_paid, monthly)

    const renew = async () => {
      const next = (await stripe.subscriptions.retrieve(sub.id)).items.data[0].current_period_end

      await advance(stripe, timer.id, next + 60)
      await advance(stripe, timer.id, next + 7200)
    }

    await renew()
    const renewed = await sync()

    assert.equal(renewed.subscriptionStatus, 'ACTIVE')
    assert.ok(renewed.stripeRenewsAt && initial.stripeRenewsAt && renewed.stripeRenewsAt > initial.stripeRenewsAt)
    assert.equal((await invoice()).amount_paid, monthly)
    console.log('Alta y renovación correctas.')
    await stripe.subscriptions.update(sub.id, { default_payment_method: bad.id })
    await renew()
    const failed = await sync()

    assert.equal(failed.stripeStatus, 'past_due')
    assert.throws(() => assertPaid(failed), /suscripción/)
    const due = await invoice()

    assert.equal(due.status, 'open')
    assert.ok(due.id)
    await stripe.subscriptions.update(sub.id, { default_payment_method: good.id })

    if ((await stripe.invoices.retrieve(due.id)).status !== 'paid') {
      await stripe.invoices.pay(due.id, { payment_method: good.id })
    }

    assertPaid(await sync())
    assert.equal((await invoice()).amount_paid, monthly)
    console.log('Se verificaron el rechazo de la renovación y la recuperación.')
    const scheduled = await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true })
    const access = await sync()

    assert.ok(access.stripeCancelAtEnd)
    assertPaid(access)
    await advance(stripe, clock, scheduled.items.data[0].current_period_end + 60)
    const canceled = await sync()

    assert.equal(canceled.subscriptionStatus, 'CANCELLED')
    assert.throws(() => assertPaid(canceled), /suscripción/)
    console.log('Cancelación programada y retirada del acceso verificadas.')
  } finally {
    const cleanup = await Promise.allSettled([
      prisma.stripeEvent.deleteMany({ where: { id: eventId } }),
      ...(clock ? [stripe.testHelpers.testClocks.del(clock)] : []),
      removeCheckoutCustomer(),
      ...(createdTenant ? [prisma.tenant.delete({ where: { id } })] : []),
      ...(createdUser ? [prisma.user.delete({ where: { id } })] : [])
    ])

    await prisma.$disconnect()

    if (cleanup.some(r => r.status === 'rejected')) {
      console.error('Comprueba la limpieza de los recursos de prueba de', id)
      process.exitCode = 1
    }
  }
}

test().catch(error => {
  console.error(
    'Prueba de Stripe interrumpida.',
    error instanceof Stripe.errors.StripeError ? (error.code ?? error.type) : error.name
  )
  process.exitCode = 1
})
