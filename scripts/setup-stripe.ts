import Stripe from 'stripe'

import { codes, plans } from '../src/lib/billing/plans'

async function setup() {
  const key = process.env.STRIPE_SECRET_KEY
  const mode = process.argv[2]

  if (!key || !['--test', '--live'].includes(mode) || !key.startsWith(mode === '--live' ? 'sk_live_' : 'sk_test_'))
    throw new Error('Indica --test o --live con la clave del entorno correspondiente.')
  const stripe = new Stripe(key, { maxNetworkRetries: 1, timeout: 10000 })
  const metadata = { app: 'magnus-crm', catalog: 'magnus-usd-monthly-v1' }
  const products: { product: string; prices: string[] }[] = []

  for (const code of codes) {
    const plan = plans[code]
    const lookup = metadata.catalog + '-' + code.toLowerCase()
    const found = await stripe.prices.list({ lookup_keys: [lookup], limit: 1 })

    const price =
      found.data[0] ??
      (await stripe.prices.create(
        {
          product_data: { name: 'Magnus CRM · ' + plan.name, metadata },
          metadata,
          lookup_key: lookup,
          currency: 'usd',
          unit_amount: plan.usd * 100,
          recurring: { interval: 'month' }
        },
        { idempotencyKey: lookup }
      ))

    if (
      !price.active ||
      price.metadata.app !== metadata.app ||
      price.currency !== 'usd' ||
      price.unit_amount !== plan.usd * 100 ||
      price.recurring?.interval !== 'month' ||
      price.recurring.interval_count !== 1 ||
      typeof price.product !== 'string'
    )
      throw new Error('Precio incompatible para ' + code)
    products.push({ product: price.product, prices: [price.id] })
    console.log('STRIPE_PRICE_' + code + '_MONTHLY=' + price.id)
  }

  let portal: string | undefined

  for await (const item of stripe.billingPortal.configurations.list({ active: true, limit: 100 })) {
    if (item.metadata?.catalog === metadata.catalog) {
      portal = item.id
      break
    }
  }

  if (!portal) {
    portal = (
      await stripe.billingPortal.configurations.create(
        {
          metadata,
          business_profile: { headline: 'Gestiona tu suscripción a Magnus CRM' },
          features: {
            invoice_history: { enabled: true },
            payment_method_update: { enabled: true },
            subscription_cancel: { enabled: true, mode: 'at_period_end' },
            subscription_update: {
              enabled: true,
              products,
              default_allowed_updates: ['price'],
              proration_behavior: 'always_invoice'
            }
          }
        },
        { idempotencyKey: metadata.catalog + '-portal' }
      )
    ).id
  }

  console.log('STRIPE_PORTAL_CONFIGURATION_ID=' + portal)
}

setup().catch(error => {
  console.error(
    'No se pudo configurar Stripe.',
    error instanceof Stripe.errors.StripeError ? (error.code ?? error.type) : error.message
  )
  process.exitCode = 1
})
