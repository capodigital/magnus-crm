import Stripe from 'stripe'

import { ConfigurationError, ensureStripeCatalog } from './stripe-catalog'

async function setup() {
  const key = process.env.STRIPE_SECRET_KEY
  const mode = process.argv[2]

  if (!key || !['--test', '--live'].includes(mode) || !/^(sk|rk)_/.test(key) || key.split('_')[1] !== mode.slice(2))
    throw new ConfigurationError('Indica --test o --live con la clave del entorno correspondiente.')
  const stripe = new Stripe(key, { maxNetworkRetries: 1, timeout: 10000 })
  const catalog = await ensureStripeCatalog(stripe, { live: mode === '--live' })

  for (const [name, value] of Object.entries(catalog)) console.log(name + '=' + value)
}

setup().catch(error => {
  console.error(
    'No se pudo configurar Stripe.',
    error instanceof Stripe.errors.StripeError
      ? (error.code ?? error.type)
      : error instanceof ConfigurationError
        ? error.message
        : 'Revisa el entorno local.'
  )
  process.exitCode = 1
})
