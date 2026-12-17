import 'server-only'

import prisma from '@/lib/prisma'
import { CrmError } from '@/lib/crm/contracts'
import { requestMetaApi } from '@/lib/whatsapp/meta-client'
import { resolveMetaAccessToken } from '@/lib/whatsapp/token-vault'

type Health = {
  health_status?: { can_send_message?: string; entities?: { errors?: { error_code: number }[] }[] }
  business_verification_status?: string
}

export function parseHealth(data: Health) {
  const errors = data.health_status?.entities?.flatMap(entity => entity.errors ?? []) ?? []

  return {
    paymentIssue: errors.some(error => Number(error.error_code) === 141006)
      ? true
      : data.health_status?.can_send_message === 'AVAILABLE'
        ? false
        : null,
    businessVerification:
      data.business_verification_status ??
      (errors.some(error => Number(error.error_code) === 141010) ? 'not_verified' : null),
    metaSendState: data.health_status?.can_send_message ?? null
  }
}

export async function refreshHealth(tenantId: string, id: string) {
  const phone = await prisma.whatsappPhoneNumber.findFirst({
    where: { id, tenantId, pausedAt: null, tenant: { status: 'ACTIVE' } }
  })

  if (!phone || !/^\d+$/.test(phone.wabaId)) throw new CrmError('Número no disponible.', 409)

  try {
    const info = await requestMetaApi<Health>(
      phone.wabaId + '?fields=health_status,business_verification_status',
      { method: 'GET', signal: AbortSignal.timeout(7500) },
      resolveMetaAccessToken(phone)
    )

    if (!info.health_status) throw new Error()
    await prisma.whatsappPhoneNumber.updateMany({
      where: { tenantId, id, wabaId: phone.wabaId },
      data: { ...parseHealth(info), healthCheckedAt: new Date() }
    })
  } catch {
    throw new CrmError('No pudimos consultar el estado en Meta. Comprueba la autorización del número.', 502)
  }
}
