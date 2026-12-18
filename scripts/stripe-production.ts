import { accessSync, appendFileSync, constants } from 'node:fs'

import Stripe from 'stripe'

import { ConfigurationError, ensureStripeCatalog } from './stripe-catalog'

const file = '.env.stripe.production.local'
const app = 'https://crm.magnusecosystems.com'
const url = app + '/api/billing/webhook'

const events: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'customer.subscription.paused',
  'customer.subscription.resumed',
  'invoice.paid',
  'invoice.payment_failed',
  'invoice.payment_action_required'
]

function save(values: Record<string, string>) {
  const entries = Object.entries(values).filter(([key]) => !process.env[key])

  if (!entries.length) return
  if (entries.some(([, value]) => /[\r\n]/.test(value))) throw new ConfigurationError('Valor de entorno inválido.')

  appendFileSync(file, '\n' + entries.map(([key, value]) => key + '=' + value).join('\n') + '\n', { mode: 0o600 })
  Object.assign(process.env, Object.fromEntries(entries))
}

async function production() {
  const key = process.env.STRIPE_SECRET_KEY?.trim()
  const [arg, extra] = process.argv.slice(2)
  const prepare = !!arg

  if (!key || !/^(sk|rk)_live_/.test(key)) throw new ConfigurationError('Falta la clave de producción de Magnus.')
  if (extra || (prepare && !/^--prepare=acct_[a-zA-Z0-9]+$/.test(arg)))
    throw new ConfigurationError('Usa el comando sin argumentos para consultar o --prepare=acct_… para preparar.')
  if (process.env.ALLOW_TEST_PAYMENTS === 'true' || (prepare && process.env.BILLING_ENABLED === 'true'))
    throw new ConfigurationError('Desactiva las altas y los pagos de prueba antes de preparar producción.')

  const stripe = new Stripe(key, { maxNetworkRetries: 1, timeout: 12000 })
  const account = await stripe.accounts.retrieve(null)

  console.log('Cuenta de producción', account.id)
  if (prepare && arg !== '--prepare=' + account.id)
    throw new ConfigurationError('La cuenta de Stripe no coincide con la seleccionada.')
  if (!account.charges_enabled) throw new ConfigurationError('Stripe aún no permite cobrar en esta cuenta.')
  if (prepare) accessSync(file, constants.W_OK)

  let endpoint: Stripe.WebhookEndpoint | undefined

  for await (const item of stripe.webhookEndpoints.list({ limit: 100 })) {
    if (item.url.replace(/\/$/, '') !== url) continue
    if (endpoint) throw new ConfigurationError('Hay más de un destino para Magnus. Revisa los webhooks.')
    endpoint = item
  }

  if (endpoint) {
    const selected = endpoint.enabled_events

    if (
      !endpoint.livemode ||
      endpoint.status !== 'enabled' ||
      endpoint.url !== url ||
      (!selected.includes('*') && events.some(type => !selected.includes(type)))
    )
      throw new ConfigurationError('Revisa el estado, la URL y los eventos del destino existente en Stripe.')
    if (!process.env.STRIPE_WEBHOOK_SECRET?.startsWith('whsec_'))
      throw new ConfigurationError('Guarda STRIPE_WEBHOOK_SECRET del destino existente en el archivo de producción.')
  } else if (process.env.STRIPE_WEBHOOK_SECRET) {
    throw new ConfigurationError('Hay un secreto configurado sin un destino correspondiente en la cuenta.')
  }

  const catalog = await ensureStripeCatalog(stripe, { live: true, readOnly: !prepare })
  const config = { ...catalog, NEXT_PUBLIC_APP_URL: app, ALLOW_TEST_PAYMENTS: 'false' }

  for (const [name, value] of Object.entries(config)) {
    if (process.env[name] && process.env[name] !== value)
      throw new ConfigurationError('Revisa la variable ' + name + '. No coincide con el entorno de producción.')
  }

  if (prepare) {
    save({ ...config, BILLING_ENABLED: 'false' })

    if (!endpoint) {
      endpoint = await stripe.webhookEndpoints.create(
        { url, enabled_events: events, metadata: { app: 'magnus-crm' }, description: 'Magnus CRM · Suscripciones' },
        { idempotencyKey: 'magnus-crm:production:billing-webhook:v1' }
      )
      if (!endpoint.livemode || !endpoint.secret?.startsWith('whsec_'))
        throw new ConfigurationError('Revisa la firma del nuevo destino en Stripe.')
      save({ STRIPE_WEBHOOK_SECRET: endpoint.secret })
    }
  }

  if (!endpoint) throw new ConfigurationError('Falta el destino de notificaciones de Magnus.')
  const missing = [...Object.keys(config), 'BILLING_ENABLED'].filter(name => !process.env[name])

  if (missing.length) throw new ConfigurationError('Faltan variables en el entorno local. ' + missing.join(', '))
  console.log('Catálogo, portal y destino comprobados. La entrega firmada se verifica después del despliegue.')
}

production().catch(error => {
  const reason =
    error instanceof ConfigurationError
      ? error.message
      : error instanceof Stripe.errors.StripeError
        ? (error.code ?? error.type)
        : 'Revisa el catálogo y el archivo local.'

  console.error('Preparación interrumpida.', reason)
  process.exitCode = 1
})
