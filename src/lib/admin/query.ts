import 'server-only'

import type { Prisma } from '../../../prisma/generated/prisma'

import { toClient } from '@/lib/crm/contracts'
import prisma from '@/lib/prisma'
import { filters, pageSize, sections, type Section } from './contracts'

type Params = Record<string, string | string[] | undefined>

export const parseAdminParams = (params: Params) => {
  const section = sections.find(item => item === params.section) ?? 'empresas'
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : ''

  const status =
    typeof params.status === 'string' && Object.hasOwn(filters[section], params.status) ? params.status : ''

  const page = /^\d{1,6}$/.test(String(params.page)) ? Math.max(1, Number(params.page)) : 1

  return { section, q, status, page }
}

async function loadRows({ section, q, status, page }: ReturnType<typeof parseAdminParams>) {
  const search = { contains: q, mode: 'insensitive' as const }
  const window = { take: pageSize, skip: (page - 1) * pageSize }
  const orderBy = [{ name: 'asc' as const }, { id: 'asc' as const }]

  if (section === 'usuarios') {
    const where: Prisma.UserWhereInput = {
      ...(status && { disabledAt: status === 'DISABLED' ? { not: null } : null }),
      ...(q && { OR: [{ email: search }, { name: search }, { memberships: { some: { tenant: { name: search } } } }] })
    }

    const [total, records] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        ...window,
        where,
        orderBy,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          disabledAt: true,
          createdAt: true,
          memberships: {
            orderBy: [{ isOwner: 'desc' }, { createdAt: 'asc' }],
            select: { id: true, role: true, isOwner: true, tenant: { select: { name: true } } }
          }
        }
      })
    ])

    return { total, rows: records.map(row => ({ ...row, kind: 'usuarios' as const })) }
  }

  if (section === 'whatsapp') {
    const now = new Date()

    const where: Prisma.WhatsappPhoneNumberWhereInput = {
      ...(q && {
        OR: [
          { displayPhoneNumber: search },
          { verifiedName: search },
          { tenant: { name: search } },
          { wabaId: search },
          { phoneNumberId: search }
        ]
      }),
      ...(status === 'PAUSED'
        ? { pausedAt: { not: null } }
        : status === 'EXPIRED'
          ? { pausedAt: null, accessTokenExpiresAt: { lte: now } }
          : status
            ? {
                pausedAt: null,
                registrationStatus: status as 'REGISTERED' | 'PENDING' | 'FAILED',
                AND: [{ OR: [{ accessTokenExpiresAt: null }, { accessTokenExpiresAt: { gt: now } }] }]
              }
            : {})
    }

    const [total, records] = await Promise.all([
      prisma.whatsappPhoneNumber.count({ where }),
      prisma.whatsappPhoneNumber.findMany({
        ...window,
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          tenant: { select: { name: true, status: true } },
          wabaId: true,
          phoneNumberId: true,
          displayPhoneNumber: true,
          verifiedName: true,
          qualityRating: true,
          connectionSource: true,
          registrationStatus: true,
          connectedAt: true,
          pausedAt: true,
          accessTokenExpiresAt: true
        }
      })
    ])

    return {
      total,
      rows: records.map(row => ({
        ...row,
        kind: 'whatsapp' as const,
        state: row.pausedAt
          ? ('PAUSED' as const)
          : row.accessTokenExpiresAt && row.accessTokenExpiresAt <= now
            ? ('EXPIRED' as const)
            : row.registrationStatus
      }))
    }
  }

  const where: Prisma.TenantWhereInput = {
    ...(q && {
      OR: [
        { name: search },
        { slug: search },
        { planCode: search },
        { memberships: { some: { isOwner: true, user: { email: search } } } }
      ]
    }),
    ...(status &&
      (section === 'empresas'
        ? { status: status as keyof typeof filters.empresas }
        : {
            subscriptionStatus:
              status === 'NONE' ? null : (status as Exclude<keyof typeof filters.suscripciones, 'NONE'>)
          }))
  }

  const [total, records] = await Promise.all([
    prisma.tenant.count({ where }),
    prisma.tenant.findMany({
      ...window,
      where,
      orderBy,
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        createdAt: true,
        planCode: true,
        subscriptionStatus: true,
        subscriptionEndsOn: true,
        billingMode: true,
        stripeStatus: true,
        stripeCustomerId: true,
        stripeCancelAtEnd: true,
        _count: { select: { memberships: true, whatsappPhoneNumbers: true } },
        memberships: { where: { isOwner: true }, take: 1, select: { user: { select: { email: true, role: true } } } }
      }
    })
  ])

  return {
    total,
    rows: records.map(({ memberships, stripeCustomerId, ...row }) => ({
      ...row,
      managed: !!stripeCustomerId,
      kind: section,
      owner: memberships[0]?.user ?? null
    }))
  }
}

export async function getAdminPage(params: Params) {
  const query = parseAdminParams(params)

  const [result, empresas, usuarios, suscripciones, whatsapp] = await Promise.all([
    loadRows(query),
    prisma.tenant.count(),
    prisma.user.count(),
    prisma.tenant.count({ where: { subscriptionStatus: { in: ['ACTIVE', 'TRIAL'] } } }),
    prisma.whatsappPhoneNumber.count()
  ])

  const counts: Record<Section, number> = { empresas, usuarios, suscripciones, whatsapp }

  return toClient({ ...query, counts, ...result })
}

export type AdminPageData = Awaited<ReturnType<typeof getAdminPage>>
export type AdminRow = AdminPageData['rows'][number]
