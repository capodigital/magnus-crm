import 'server-only'

import prisma from '@/lib/prisma'
import { CrmError, toClient } from '@/lib/crm/contracts'
import { budgetLevel, budgetLimit, planCode, plans } from './plans'
import { checkoutReady, portalReady } from './stripe'
import { currentMonth, usageFilter } from './usage'

export function validMonth(value?: string) {
  return value && /^20\d\d-(0[1-9]|1[012])$/.test(value) && value <= currentMonth() ? value : currentMonth()
}

function groups(ids: string[], month: string) {
  return prisma.whatsappUsage.groupBy({
    by: ['tenantId', 'phoneId', 'market', 'category', 'pricingType'],
    where: usageFilter(ids, month),
    _count: { _all: true, costUnits: true },
    _sum: { costUnits: true }
  })
}

type Groups = Awaited<ReturnType<typeof groups>>

function aggregate(rows: Groups) {
  const totals = { paid: 0, free: 0, pending: 0, unpriced: 0, delivered: 0, units: 0, reserved: 0, serviceUsed: 0 }

  for (const row of rows) {
    const count = row._count._all
    const sum = row._sum.costUnits ?? 0

    totals.unpriced += count - row._count.costUnits

    if (row.pricingType === 'PENDING') {
      totals.pending += count
      totals.reserved += sum
      continue
    }

    totals.delivered += count
    totals.units += sum
    if (row.pricingType === 'PAID') totals.paid += count
    if (row.pricingType.startsWith('FREE')) totals.free += count
    if (row.category === 'SERVICE' && row.pricingType !== 'FREE_ENTRY') totals.serviceUsed += count
  }

  if (rows.some(row => row.category === 'SERVICE' && row.pricingType === 'PAID'))
    totals.serviceUsed = Math.max(1000, totals.serviceUsed)

  return totals
}

export async function getBillingReport(id: string, month: string, admin = false) {
  const [tenant, rows] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id },
      select: {
        name: true,
        id: true,
        planCode: true,
        billingMode: true,
        subscriptionStatus: true,
        subscriptionEndsOn: true,
        stripeCustomerId: true,
        stripeStatus: true,
        stripeRenewsAt: true,
        stripeCancelAtEnd: true,
        stripeSyncedAt: true,
        whatsappBudgetCents: true,
        whatsappCapCents: true,
        _count: { select: { memberships: true } },
        whatsappPhoneNumbers: {
          orderBy: { createdAt: 'asc' },
          select: {
            id: true,
            verifiedName: true,
            displayPhoneNumber: true,
            healthCheckedAt: true,
            pausedAt: true,
            registrationStatus: true,
            businessVerification: true,
            paymentIssue: true,
            metaSendState: true
          }
        }
      }
    }),
    groups([id], month)
  ])

  if (!tenant) throw new CrmError('Empresa no encontrada.', 404)
  const { stripeCustomerId, whatsappPhoneNumbers, ...company } = tenant
  const code = planCode(tenant.planCode)
  const detailed = admin || !code || plans[code].advanced

  const phones = whatsappPhoneNumbers.map((phone, i) => ({
    ...phone,
    label: phone.displayPhoneNumber || phone.verifiedName || 'Número ' + (i + 1),
    ...aggregate(rows.filter(row => row.phoneId === phone.id))
  }))

  const categories = Array.from(new Set(rows.map(g => g.category)))
    .sort()
    .map(category => ({ category, ...aggregate(rows.filter(r => r.category === category)) }))

  const details = detailed
    ? rows
        .map(r => ({
          phone: phones.find(p => p.id === r.phoneId)?.label ?? 'Desconocido',
          category: r.category,
          market: r.market,
          pricing: r.pricingType,
          total: r._count._all,
          units: r._sum.costUnits,
          unpriced: r._count._all - r._count.costUnits
        }))
        .sort((a, b) => (b.units ?? 0) - (a.units ?? 0))
    : []

  return toClient({
    company,
    code: code ?? null,
    month,
    phones,
    totals: aggregate(rows),
    categories,
    details,
    detailed,
    hasStripe: !!stripeCustomerId,
    ready: checkoutReady(),
    portalReady: portalReady(),
    currentMonth: currentMonth()
  })
}

export type Report = Awaited<ReturnType<typeof getBillingReport>>

export async function overview(month: string, search: string, page: number) {
  const where = search ? { name: { contains: search, mode: 'insensitive' as const } } : {}

  const [tenants, total] = await Promise.all([
    prisma.tenant.findMany({
      where,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: 20,
      skip: (page - 1) * 20,
      select: {
        id: true,
        name: true,
        planCode: true,
        whatsappBudgetCents: true,
        whatsappCapCents: true,
        stripeStatus: true,
        subscriptionStatus: true,
        whatsappPhoneNumbers: {
          select: { paymentIssue: true, healthCheckedAt: true, businessVerification: true, metaSendState: true }
        }
      }
    }),
    prisma.tenant.count({ where })
  ])

  const rows = await groups(
    tenants.map(t => t.id),
    month
  )

  return {
    total,
    items: tenants.map(t => {
      const limit = budgetLimit(t.whatsappBudgetCents, t.whatsappCapCents)
      const totals = aggregate(rows.filter(g => g.tenantId === t.id))
      const phones = t.whatsappPhoneNumbers

      const health = !phones.length
        ? 'Sin número'
        : phones.some(p => p.paymentIssue)
          ? 'Revisar pago'
          : phones.some(p => !p.healthCheckedAt)
            ? 'Sin consultar'
            : phones.some(p => p.metaSendState !== 'AVAILABLE' || p.businessVerification !== 'verified')
              ? 'Revisar Meta'
              : 'Disponible'

      return {
        id: t.id,
        name: t.name,
        plan: t.planCode,
        health,
        limit,
        level: budgetLevel(limit, totals.units + totals.reserved),
        ...totals
      }
    })
  }
}
