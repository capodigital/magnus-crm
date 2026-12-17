import Stripe from 'stripe'

import { ensureStripeCatalog } from './stripe-catalog'

async function setup() {
  const key = process.env.STRIPE_SECRET_KEY
  const mode = process.argv[2]

  if (!key || !['--test', '--live'].includes(mode) || !key.startsWith(mode === '--live' ? 'sk_live_' : 'sk_test_'))
    throw new Error('Indica --test o --live con la clave del entorno correspondiente.')
  const stripe = new Stripe(key, { maxNetworkRetries: 1, timeout: 10000 })
  const catalog = await ensureStripeCatalog(stripe)

  for (const [name, value] of Object.entries(catalog)) console.log(name + '=' + value)
}

setup().catch(error => {
  console.error(
    'No se pudo configurar Stripe.',
    error instanceof Stripe.errors.StripeError ? (error.code ?? error.type) : error.message
  )
  process.exitCode = 1
})
