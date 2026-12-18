import 'server-only'

import Stripe from 'stripe'

import { CrmError } from '@/lib/crm/contracts'
import { codes, plans, type PlanCode } from './plans'

export const priceId = (code: PlanCode) => process.env['STRIPE_PRICE_' + code + '_MONTHLY']?.trim()

export function stripeConfig(env = process.env) {
  const key = env.STRIPE_SECRET_KEY?.trim()
  const secret = env.STRIPE_WEBHOOK_SECRET?.trim()
  const live = /^(sk|rk)_live_/.test(key ?? '')

  if (!key || !secret?.startsWith('whsec_') || (!live && !/^(sk|rk)_test_/.test(key))) return null
  if (env.VERCEL_ENV === 'production' && !live) return null
  if (env.NODE_ENV === 'production' && !live && env.ALLOW_TEST_PAYMENTS !== 'true') return null
  if (live && (env.NODE_ENV !== 'production' || (env.VERCEL_ENV && env.VERCEL_ENV !== 'production'))) return null

  return { key, secret, live }
}

export function portalReady() {
  const url = process.env.NEXT_PUBLIC_APP_URL ?? ''
  const config = stripeConfig()

  return (
    !!config &&
    /^(https:\/\/[\w.-]+(:\d+)?|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)\/?$/.test(url) &&
    (!config.live || url.startsWith('https://')) &&
    !!process.env.STRIPE_PORTAL_CONFIGURATION_ID?.startsWith('bpc_')
  )
}

export function checkoutReady() {
  const prices = codes.map(priceId)

  return (
    portalReady() &&
    process.env.BILLING_ENABLED === 'true' &&
    prices.every(id => id?.startsWith('price_')) &&
    new Set(prices).size === codes.length
  )
}

export function getStripe() {
  const config = stripeConfig()

  if (!config) throw new CrmError('Los pagos online aún no están disponibles.', 503)

  return new Stripe(config.key, { timeout: 10000, maxNetworkRetries: 1 })
}

export function matchPrice(price: Stripe.Price) {
  const code = codes.find(p => priceId(p) === price.id)

  if (
    !code ||
    price.currency !== 'usd' ||
    price.unit_amount !== plans[code].usd * 100 ||
    price.recurring?.interval !== 'month' ||
    price.recurring.interval_count !== 1 ||
    price.recurring.usage_type !== 'licensed'
  )
    throw new CrmError('El precio de Stripe no coincide con el plan mensual de Magnus.', 409)

  return code
}
