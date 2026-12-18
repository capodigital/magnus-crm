import type Stripe from 'stripe'

import { codes, plans } from '../src/lib/billing/plans'

const taxCode = 'txcd_10103001'

export class ConfigurationError extends Error {}

export async function ensureStripeCatalog(
  stripe: Stripe,
  { readOnly = false, live = false }: { readOnly?: boolean; live?: boolean } = {}
) {
  const env: Record<string, string> = {}
  const metadata = { app: 'magnus-crm', catalog: 'magnus-usd-monthly-v1' }
  const products: { product: string; prices: string[] }[] = []
  let accountTax: Stripe.Tax.Settings | undefined

  for (const code of codes) {
    const plan = plans[code]
    const lookup = metadata.catalog + '-' + code.toLowerCase()
    const found = await stripe.prices.list({ lookup_keys: [lookup], limit: 1, expand: ['data.product'] })

    if (!found.data.length && readOnly) throw new ConfigurationError('Falta el precio de ' + plan.name)

    const price =
      found.data[0] ??
      (await stripe.prices.create(
        {
          // Stripe Managed Payments requires a tax code. Magnus is browser-based SaaS for businesses.
          product_data: { name: 'Magnus CRM · ' + plan.name, metadata, tax_code: taxCode },
          metadata,
          expand: ['product'],
          lookup_key: lookup,
          currency: 'usd',
          unit_amount: plan.usd * 100,
          tax_behavior: 'exclusive',
          recurring: { interval: 'month' }
        },
        { idempotencyKey: lookup }
      ))

    const product = price.product

    // A price copied from a sandbox can inherit the live account's tax setting.
    if (live && price.tax_behavior === 'unspecified') {
      accountTax ??= await stripe.tax.settings.retrieve()
      if (!accountTax.livemode || accountTax.status !== 'active' || accountTax.defaults.tax_behavior !== 'exclusive')
        throw new ConfigurationError('Comprueba si Stripe añade los impuestos al precio base de ' + plan.name)
    }

    if (
      !price.active ||
      price.livemode !== live ||
      price.tax_behavior === 'inclusive' ||
      (live && price.tax_behavior !== 'exclusive' && price.tax_behavior !== 'unspecified') ||
      price.metadata.app !== metadata.app ||
      price.metadata.catalog !== metadata.catalog ||
      price.currency !== 'usd' ||
      price.unit_amount !== plan.usd * 100 ||
      price.recurring?.interval !== 'month' ||
      price.recurring.interval_count !== 1 ||
      price.recurring.usage_type !== 'licensed' ||
      typeof product === 'string' ||
      product.deleted ||
      !product.active ||
      product.livemode !== live ||
      product.metadata.app !== metadata.app ||
      product.metadata.catalog !== metadata.catalog ||
      product.tax_code !== taxCode
    )
      throw new ConfigurationError('Revisa el precio, los impuestos y el producto de ' + plan.name)
    products.push({ product: product.id, prices: [price.id] })
    env['STRIPE_PRICE_' + code + '_MONTHLY'] = price.id
  }

  let portal: string | undefined

  for await (const item of stripe.billingPortal.configurations.list({ active: true, limit: 100 })) {
    if (item.metadata?.app === metadata.app && item.metadata.catalog === metadata.catalog) {
      portal = item.id
      break
    }
  }

  if (!portal) {
    if (readOnly) throw new ConfigurationError('Falta el portal de Magnus CRM.')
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

  const config = await stripe.billingPortal.configurations.retrieve(portal, {
    expand: ['features.subscription_update.products']
  })

  const features = config.features
  const updates = features.subscription_update

  if (
    !config.active ||
    config.livemode !== live ||
    !features.invoice_history.enabled ||
    !features.payment_method_update.enabled ||
    !features.subscription_cancel.enabled ||
    features.subscription_cancel.mode !== 'at_period_end' ||
    !updates.enabled ||
    updates.proration_behavior !== 'always_invoice' ||
    updates.default_allowed_updates.length !== 1 ||
    !updates.default_allowed_updates.includes('price') ||
    updates.products?.length !== products.length ||
    !products.every(expected =>
      updates.products?.some(
        p => p.product === expected.product && p.prices.length === 1 && p.prices[0] === expected.prices[0]
      )
    )
  )
    throw new ConfigurationError('Revisa los planes y las funciones del portal de Magnus en Stripe.')

  env.STRIPE_PORTAL_CONFIGURATION_ID = portal

  return env
}
