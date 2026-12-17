import 'server-only'

import { WhatsappConnectionSource, WhatsappPhoneRegistrationStatus } from '../../../prisma/generated/prisma/client'

import { CrmError } from '@/lib/crm/contracts'
import { type EmbeddedSignupSessionInfo } from '@/lib/whatsapp/embedded-signup-message'
import { exchangeMetaEmbeddedSignupCode, requestMetaApi, WhatsappMetaApiError } from '@/lib/whatsapp/meta-client'
import { getNextMetaPageCursor } from '@/lib/whatsapp/meta-pagination'
import {
  registerTenantWhatsappPhoneNumber,
  WhatsappPhoneConflictError,
  preflightPhone
} from '@/lib/whatsapp/phone-number-registration'

type MetaPhone = {
  id: string
  display_phone_number?: string
  verified_name?: string
  quality_rating?: string
  code_verification_status?: string
  status?: string
}

type MetaPhonePage = {
  data?: MetaPhone[]
  paging?: { next?: string; cursors?: { after?: string } }
}

const MAX_PHONE_PAGES = 100
const PHONE_FIELDS = 'id,display_phone_number,verified_name,quality_rating,code_verification_status,status'

export class EmbeddedSignupError extends Error {
  statusCode: number

  constructor(message: string, statusCode = 400) {
    super(message)
    this.name = 'EmbeddedSignupError'
    this.statusCode = statusCode
  }
}

const normalizeId = (value: string, field: string) => {
  const id = value.trim()

  if (!/^\d{6,32}$/.test(id)) {
    throw new EmbeddedSignupError(`${field} no tiene un formato válido.`)
  }

  return id
}

const findAuthorizedPhone = async (wabaId: string, requestedId: string | null, accessToken: string) => {
  const seen = new Set<string>()
  let cursor: string | null = null
  let candidate: MetaPhone | undefined

  // The account's phone list proves membership even when the token can read several accounts.
  for (let page = 0; page < MAX_PHONE_PAGES; page++) {
    const query = new URLSearchParams({ fields: PHONE_FIELDS, limit: '100' })

    if (cursor) query.set('after', cursor)

    const response: MetaPhonePage = await requestMetaApi<MetaPhonePage>(
      `${wabaId}/phone_numbers?${query}`,
      { method: 'GET' },
      accessToken
    )

    if (!Array.isArray(response.data)) {
      throw new EmbeddedSignupError('Meta no devolvió la lista de números de WhatsApp.', 502)
    }

    for (const phone of response.data) {
      if (typeof phone?.id !== 'string' || !/^\d{6,32}$/.test(phone.id)) {
        throw new EmbeddedSignupError('Meta devolvió un identificador de teléfono inválido.', 502)
      }

      if (requestedId) {
        if (phone.id === requestedId) return phone
      } else if (candidate && candidate.id !== phone.id) {
        throw new EmbeddedSignupError('La cuenta tiene varios números. Selecciona uno en Meta e inténtalo de nuevo.')
      } else {
        candidate = phone
      }
    }

    if (!response.paging?.next) {
      if (candidate) return candidate

      throw new EmbeddedSignupError('No se encontró un número autorizado en la cuenta de WhatsApp seleccionada.', 403)
    }

    const next = getNextMetaPageCursor(cursor, response)

    if (!next || seen.has(next)) break
    seen.add(next)
    cursor = next
  }

  throw new EmbeddedSignupError('No se pudo verificar la lista completa de números en Meta. Vuelve a intentarlo.', 502)
}

const getRegistrationStatus = async (phone: MetaPhone, isAppOnboarding: boolean, accessToken: string) => {
  if (phone.status === 'CONNECTED') return WhatsappPhoneRegistrationStatus.REGISTERED
  if (!isAppOnboarding) return WhatsappPhoneRegistrationStatus.PENDING

  // A browser event alone cannot certify that a WhatsApp Business app number is already registered.
  const details = await requestMetaApi<{ id?: string; is_on_biz_app?: boolean; platform_type?: string }>(
    `${phone.id}?fields=id,is_on_biz_app,platform_type`,
    { method: 'GET' },
    accessToken
  )

  if (details.id !== phone.id || details.is_on_biz_app !== true || details.platform_type !== 'CLOUD_API') {
    throw new EmbeddedSignupError(
      'Meta aún no confirma la conexión con la app de WhatsApp Business. Vuelve a intentarlo.',
      409
    )
  }

  return WhatsappPhoneRegistrationStatus.REGISTERED
}

const subscribeAppToWaba = async (wabaId: string, accessToken: string) => {
  const result = await requestMetaApi<{ success?: boolean }>(
    `${wabaId}/subscribed_apps`,
    { method: 'POST' },
    accessToken
  )

  if (result.success !== true) {
    throw new EmbeddedSignupError('Meta no confirmó la suscripción de la cuenta a los webhooks de WhatsApp.', 502)
  }
}

export const connectTenantWhatsappViaEmbeddedSignup = async (input: {
  tenantId: string
  code: string
  sessionInfo: EmbeddedSignupSessionInfo
}) => {
  const { tenantId, sessionInfo } = input
  const code = input.code.trim()
  const wabaId = normalizeId(sessionInfo.wabaId, 'WABA ID')
  const phoneNumberId = sessionInfo.phoneNumberId ? normalizeId(sessionInfo.phoneNumberId, 'Phone Number ID') : null

  if (!code || code.length > 4096) {
    throw new EmbeddedSignupError('Meta no devolvió un código de conexión válido.')
  }

  try {
    const { access_token: accessToken, expires_in: expiresIn } = await exchangeMetaEmbeddedSignupCode(code)
    const account = await requestMetaApi<{ id?: string }>(`${wabaId}?fields=id,name`, { method: 'GET' }, accessToken)

    if (account.id !== wabaId) {
      throw new EmbeddedSignupError('Meta no confirmó la cuenta de WhatsApp Business seleccionada.', 403)
    }

    const phone = await findAuthorizedPhone(wabaId, phoneNumberId, accessToken)

    const registrationStatus = await getRegistrationStatus(
      phone,
      sessionInfo.skipPhoneRegistration === true,
      accessToken
    )

    await preflightPhone(tenantId, phone.id!)
    await subscribeAppToWaba(wabaId, accessToken)

    // The browser's business_id is not proof of portfolio ownership. Only persist verified assets.
    const connected = await registerTenantWhatsappPhoneNumber({
      tenantId,
      wabaId,
      phoneNumberId: phone.id,
      displayPhoneNumber: phone.display_phone_number,
      verifiedName: phone.verified_name,
      qualityRating: phone.quality_rating,
      codeVerificationStatus: phone.code_verification_status,
      accessToken,
      accessTokenExpiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : null,
      registrationStatus,
      connectionSource: WhatsappConnectionSource.EMBEDDED_SIGNUP
    })

    return connected
  } catch (error) {
    if (error instanceof CrmError) throw new EmbeddedSignupError(error.message, error.status)

    if (error instanceof WhatsappPhoneConflictError) {
      throw new EmbeddedSignupError('Este número de WhatsApp ya está vinculado a otro espacio de trabajo.', 409)
    }

    if (error instanceof EmbeddedSignupError || error instanceof WhatsappMetaApiError) throw error

    throw new EmbeddedSignupError('No pudimos completar la conexión de WhatsApp con Meta.', 502)
  }
}
