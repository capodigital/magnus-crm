export const plans = {
  STARTER: { name: 'Starter', usd: 29, users: 2, phones: 1, advanced: false },
  BUSINESS: { name: 'Business', usd: 59, users: 5, phones: 2, advanced: true },
  PRO: { name: 'Pro', usd: 99, users: 15, phones: 5, advanced: true }
} as const

export type PlanCode = keyof typeof plans
export const codes = Object.keys(plans) as PlanCode[]
export const planCode = (name?: string | null) => codes.find(key => key === name?.toUpperCase())
export const metaPayments = 'https://business.facebook.com/latest/billing_hub/payment_methods/'
export const metaVerification = 'https://business.facebook.com/settings/security'
export const metaRates = 'https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing'

export function fits(code: PlanCode, users: number, phones: number) {
  return users <= plans[code].users && phones <= plans[code].phones
}

export function budgetLimit(budget: number | null, cap: number | null) {
  return budget == null ? cap : cap == null ? budget : Math.min(budget, cap)
}

export const dollars = (units: number) =>
  new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'code',
    maximumFractionDigits: 4
  }).format(units / 10000)

export function budgetLevel(limitCents: number | null, units: number) {
  if (limitCents === null) return 0

  return [100, 90, 80, 50].find(percent => units >= percent * limitCents) ?? 0
}
