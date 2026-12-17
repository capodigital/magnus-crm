import 'server-only'

import type { Prisma } from '../../../prisma/generated/prisma'
import prisma from '@/lib/prisma'
import { CrmError } from '@/lib/crm/contracts'
import { assertPaid, checkCapacity, lockTenant, lockedAccount } from './limits'
import { budgetLimit, planCode } from './plans'
import { classify, estimate } from './rates'

export const currentMonth = (date = new Date()) => date.toISOString().slice(0, 7)

export function period(month: string) {
  if (!/^20\d\d-(0[1-9]|1[012])$/.test(month)) throw new CrmError('Mes no válido.')
  const gte = new Date(month + '-01T00:00:00Z')
  const lt = new Date(gte)

  lt.setUTCMonth(lt.getUTCMonth() + 1)

  return { gte, lt }
}

export function usageFilter(tenantId: string | string[], month: string): Prisma.WhatsappUsageWhereInput {
  const range = period(month)

  return {
    tenantId: typeof tenantId === 'string' ? tenantId : { in: tenantId },
    OR: [
      { occurredAt: range, pricingType: { not: 'PENDING' } },
      ...(month === currentMonth()
        ? [{ pricingType: 'PENDING', occurredAt: { gte: new Date(Date.now() - 86400000) } }]
        : [])
    ]
  }
}

type Status = {
  externalMessageId: string | null
  externalStatus: string | null
  eventTimestamp: Date | null
  contactWaId: string | null
  rawPayload: unknown
}

export async function recordDelivery(tenantId: string, phoneId: string, event: Status) {
  const { externalMessageId: messageId, externalStatus: status } = event

  if (!messageId || !status || !['delivered', 'read', 'failed'].includes(status)) return
  const pricing = (event.rawPayload as { status?: { pricing?: { category?: string } } } | null)?.status?.pricing
  const type = classify(pricing)
  const where = { phoneId_messageId: { phoneId, messageId } }

  await prisma.$transaction(async tx => {
    await lockTenant(tx, tenantId)
    const previous = await tx.whatsappUsage.findUnique({ where })

    if (status === 'failed') {
      await tx.whatsappUsage.deleteMany({ where: { tenantId, phoneId, messageId, pricingType: 'PENDING' } })

      return
    }

    const confirmed = previous && previous.pricingType !== 'PENDING'

    // A read receipt can arrive first. Never erase an explicit charge with an unpriced receipt.
    if (confirmed && previous.pricingType !== 'UNKNOWN' && (status === 'read' || type === 'UNKNOWN')) {
      if (status === 'delivered' && event.eventTimestamp && event.eventTimestamp < previous.occurredAt)
        await tx.whatsappUsage.update({ where, data: { occurredAt: event.eventTimestamp } })

      return
    }

    const category =
      typeof pricing?.category === 'string' ? pricing.category.toUpperCase() : (previous?.category ?? 'UNKNOWN')

    const { market, costUnits } = estimate(event.contactWaId, category)
    const occurredAt = event.eventTimestamp ?? new Date()

    const data = {
      category,
      market,
      pricingType: type,
      costUnits: type.startsWith('FREE') ? 0 : type === 'PAID' ? costUnits : null,
      occurredAt: confirmed && previous.occurredAt < occurredAt ? previous.occurredAt : occurredAt
    }

    await tx.whatsappUsage.upsert({ where, create: { tenantId, phoneId, messageId, ...data }, update: data })
  })
}

export async function reserveSend(tenantId: string, phoneNumberId: string, recipient: string, category: string) {
  return prisma.$transaction(async tx => {
    const tenant = await lockedAccount(tx, tenantId)

    if (tenant.status !== 'ACTIVE') throw new CrmError('Empresa suspendida.', 403)
    assertPaid(tenant)
    const code = planCode(tenant.planCode)

    if (code) checkCapacity(tenant, code)

    const phone = await tx.whatsappPhoneNumber.findFirst({
      where: { tenantId, phoneNumberId, pausedAt: null },
      select: { id: true }
    })

    if (!phone) throw new CrmError('Número no disponible.', 409)
    const limit = budgetLimit(tenant.whatsappBudgetCents, tenant.whatsappCapCents)
    const { market, costUnits } = estimate(recipient, category)
    const where = usageFilter(tenantId, currentMonth())
    const service = category === 'SERVICE'

    const usage = service
      ? await tx.whatsappUsage.groupBy({
          by: ['pricingType'],
          where: { ...where, phoneId: phone.id, category, pricingType: { not: 'FREE_ENTRY' } },
          _count: { _all: true }
        })
      : []

    const free =
      service &&
      !usage.some(row => row.pricingType === 'PAID') &&
      usage.reduce((n, row) => n + row._count._all, 0) < 1000

    if (limit !== null && !free) {
      const totals = await tx.whatsappUsage.aggregate({
        where,
        _sum: { costUnits: true },
        _count: { costUnits: true, _all: true }
      })

      if (costUnits === null || totals._count.costUnits !== totals._count._all)
        throw new CrmError('Hay importes sin confirmar. Revisa Consumo de WhatsApp antes de continuar.', 409)
      if ((totals._sum.costUnits ?? 0) + costUnits > limit * 100)
        throw new CrmError('Este envío superaría el presupuesto mensual de WhatsApp. Revisa Facturación.', 409)
    }

    return tx.whatsappUsage.create({
      data: { tenantId, phoneId: phone.id, pricingType: 'PENDING', category, market, costUnits: free ? 0 : costUnits },
      select: { id: true, phoneId: true, tenantId: true }
    })
  })
}

export async function withReservation<T extends { messages?: { id?: string }[] }>(
  tenantId: string,
  phoneNumberId: string,
  recipient: string,
  category: string,
  send: () => Promise<T>
) {
  const reservation = await reserveSend(tenantId, phoneNumberId, recipient, category)
  let result: T

  try {
    result = await send()
  } catch (error) {
    await prisma.whatsappUsage.deleteMany({ where: { id: reservation.id, pricingType: 'PENDING' } })
    throw error
  }

  const messageId = result.messages?.[0]?.id?.trim()

  if (messageId) {
    // Meta may post a delivery while its original HTTP response is still in transit.
    await prisma.$transaction(async tx => {
      await lockTenant(tx, tenantId)

      const delivered = await tx.whatsappUsage.findUnique({
        where: { phoneId_messageId: { phoneId: reservation.phoneId, messageId } }
      })

      const failed = await tx.whatsappWebhookEvent.findFirst({
        where: {
          tenantId,
          whatsappPhoneNumberId: reservation.phoneId,
          externalMessageId: messageId,
          externalStatus: 'failed'
        },
        select: { id: true }
      })

      if (delivered || failed) await tx.whatsappUsage.delete({ where: { id: reservation.id } })
      else await tx.whatsappUsage.update({ where: { id: reservation.id }, data: { messageId } })
    })
  }

  return result
}
