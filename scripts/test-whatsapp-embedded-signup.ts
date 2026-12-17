import assert from 'node:assert/strict'
import { mock } from 'node:test'

import prisma from '@/lib/prisma'
import { parseEmbeddedSignupMessage } from '@/lib/whatsapp/embedded-signup-message'
import { connectTenantWhatsappViaEmbeddedSignup } from '@/lib/whatsapp/embedded-signup-service'
import { getNextMetaPageCursor } from '@/lib/whatsapp/meta-pagination'
import { decryptMetaAccessToken, type EncryptedMetaAccessToken } from '@/lib/whatsapp/token-vault'

assert.deepEqual(
  parseEmbeddedSignupMessage({
    type: 'WA_EMBEDDED_SIGNUP',
    event: 'FINISH',
    data: {
      waba_id: '123456789012345',
      phone_number_id: '987654321098765',
      business_id: '111111111111111'
    }
  }),
  {
    wabaId: '123456789012345',
    phoneNumberId: '987654321098765',
    businessId: '111111111111111',
    skipPhoneRegistration: false
  }
)

assert.deepEqual(
  parseEmbeddedSignupMessage(
    JSON.stringify({
      type: 'WA_EMBEDDED_SIGNUP',
      data: JSON.stringify({
        waba_id: '123456789012345',
        phone_number_id: '987654321098765'
      })
    })
  ),
  {
    wabaId: '123456789012345',
    phoneNumberId: '987654321098765',
    businessId: null,
    skipPhoneRegistration: false
  }
)

assert.deepEqual(
  parseEmbeddedSignupMessage({
    type: 'WA_EMBEDDED_SIGNUP',
    event: 'FINISH',
    data: {
      waba_ids: ['123456789012345'],
      phone_number_id: '987654321098765'
    }
  }),
  {
    wabaId: '123456789012345',
    phoneNumberId: '987654321098765',
    businessId: null,
    skipPhoneRegistration: false
  }
)

assert.deepEqual(
  parseEmbeddedSignupMessage({
    type: 'WA_EMBEDDED_SIGNUP',
    event: 'FINISH',
    data: {
      waba_ids: ['123456789012345', '222222222222222']
    }
  }),
  {
    error: 'Meta devolvió varios WABA. Selecciona una configuración de un solo WABA e inténtalo nuevamente.'
  }
)

assert.deepEqual(parseEmbeddedSignupMessage({ type: 'OTHER_EVENT' }), null)
assert.deepEqual(parseEmbeddedSignupMessage({ type: 'WA_EMBEDDED_SIGNUP', event: 'CANCEL' }), {
  error: 'La conexión con Meta fue cancelada.'
})
assert.deepEqual(
  parseEmbeddedSignupMessage({
    type: 'WA_EMBEDDED_SIGNUP',
    event: 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING',
    data: { waba_id: '123456789012345' },
    version: 3
  }),
  {
    wabaId: '123456789012345',
    phoneNumberId: null,
    businessId: null,
    skipPhoneRegistration: true
  }
)

assert.equal(
  getNextMetaPageCursor(null, { paging: { next: 'https://graph.facebook.com/next', cursors: { after: 'cursor-1' } } }),
  'cursor-1'
)
assert.equal(
  getNextMetaPageCursor('cursor-1', {
    paging: { next: 'https://graph.facebook.com/next', cursors: { after: 'cursor-1' } }
  }),
  null
)
assert.equal(getNextMetaPageCursor(null, { paging: { cursors: { after: 'cursor-1' } } }), null)

const wabaId = '123456789012345'
const phoneNumberId = '987654321098765'
const businessId = '111111111111111'
const phone = { id: phoneNumberId, display_phone_number: '+15550100000', status: 'PENDING' }
const other = { id: '999999999999999' }
const next = { next: 'https://example.invalid/ignored', cursors: { after: 'cursor-1' } }
const tenantId = 'demo-workspace'
const sessionInfo = { businessId, wabaId, phoneNumberId }

type Binding = EncryptedMetaAccessToken & {
  tenantId: string
  businessId: string | null
  phoneNumberId: string
  registrationStatus: string
  accessTokenExpiresAt: Date
}

const testConnection = async () => {
  process.env.META_APP_ID = '12345678'
  process.env.META_APP_SECRET = 'test-only'
  process.env.META_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')
  process.env.META_SYSTEM_USER_ACCESS_TOKEN = 'not-the-customer-token'
  process.env.META_SYSTEM_USER_ID = '123456789'
  process.env.META_GRAPH_API_VERSION = 'v26.0'

  const saved: Binding[] = []
  const requests: string[] = []
  let existingTenant: string | null = null
  let account: object = { id: wabaId }
  let pages: object[] = [{ data: [phone] }]
  let subscription = { success: true }
  let token = 'customer-token'
  let coexistence = false

  // Exercise the real registration and token encryption without accessing a database.
  const tx = {
    $queryRaw: async () => [],
    tenant: {
      findUnique: async () => ({ id: tenantId, slug: 'demo' }),
      findUniqueOrThrow: async () => ({ id: tenantId, billingMode: 'META_ONLY', planCode: null })
    },
    whatsappPhoneNumber: {
      findUnique: async () => (existingTenant ? { tenantId: existingTenant } : null),
      create: async ({ data }: { data: Binding }) => {
        saved.push(data)

        return { id: 'binding', ...data }
      }
    }
  }

  const originalTransaction = prisma.$transaction
  const transaction = (run: (client: typeof tx) => Promise<unknown>) => run(tx)

  Reflect.set(prisma, '$transaction', transaction)
  assert.equal(prisma.$transaction, transaction)
  mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
    const url = new URL(input)
    const path = url.pathname.replace('/v26.0/', '')

    requests.push(`${init.method} ${path}`)
    assert.equal(url.origin, 'https://graph.facebook.com')
    if (path === 'oauth/access_token') return Response.json({ access_token: token, expires_in: 3600 })

    assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer customer-token')
    if (path === wabaId) return Response.json(account)

    if (path === `${wabaId}/phone_numbers`) {
      const cursor = url.searchParams.get('after')

      assert.ok(!cursor || cursor === 'cursor-1')

      return Response.json(pages[cursor ? 1 : 0])
    }

    if (path === phoneNumberId) {
      return Response.json({ id: phoneNumberId, is_on_biz_app: coexistence, platform_type: 'CLOUD_API' })
    }

    if (path === `${wabaId}/subscribed_apps`) return Response.json(subscription)

    throw new Error('Unexpected Graph API call')
  })

  const connect = (info: Parameters<typeof connectTenantWhatsappViaEmbeddedSignup>[0]['sessionInfo'] = sessionInfo) =>
    connectTenantWhatsappViaEmbeddedSignup({ tenantId, code: 'test-code', sessionInfo: info })

  try {
    pages = [{ data: [other], paging: next }, { data: [phone] }]

    const result = await connect()

    assert.deepEqual(requests, [
      'GET oauth/access_token',
      `GET ${wabaId}`,
      `GET ${wabaId}/phone_numbers`,
      `GET ${wabaId}/phone_numbers`,
      `POST ${wabaId}/subscribed_apps`
    ])
    assert.equal(result.tenantId, tenantId)
    assert.equal(result.wabaId, wabaId)
    assert.equal(result.phoneNumberId, phoneNumberId)
    assert.equal(result.businessId, null)
    assert.equal(result.displayPhoneNumber, phone.display_phone_number)
    assert.equal(saved[0].registrationStatus, 'PENDING')
    assert.ok(saved[0].accessTokenExpiresAt.getTime() > Date.now())
    assert.equal(decryptMetaAccessToken(saved[0]), token)
    assert.ok(!JSON.stringify(result).includes(token))

    requests.length = 0
    token = ' '
    await assert.rejects(connect(), /Meta/)
    assert.deepEqual(requests, ['GET oauth/access_token'])
    token = 'customer-token'
    account = { id: businessId }
    await assert.rejects(connect(), /cuenta de WhatsApp Business/)
    account = { id: wabaId }
    pages = [{ data: [other] }]
    await assert.rejects(connect(), /número autorizado/)
    pages = [{ data: [phone], paging: next }, { data: [other] }]
    await assert.rejects(connect({ wabaId }), /varios números/)
    pages = [
      { data: [phone], paging: next },
      { data: [], paging: next }
    ]
    await assert.rejects(connect({ wabaId }), /lista completa/)
    pages = [{ data: [] }]
    await assert.rejects(connect({ wabaId }), /número autorizado/)
    pages = [{ data: [phone] }]
    await assert.rejects(connect({ wabaId, skipPhoneRegistration: true }), /app de WhatsApp Business/)
    assert.ok(!requests.some(request => request.startsWith('POST')))
    subscription = { success: false }
    await assert.rejects(connect(), /suscripción/)
    subscription = { success: true }
    existingTenant = 'another-tenant'
    await assert.rejects(connect(), { statusCode: 409, message: /otro espacio de trabajo/ })
    assert.equal(saved.length, 1)
    existingTenant = null
    coexistence = true
    await connect({ wabaId, skipPhoneRegistration: true })
    assert.equal(saved[1].registrationStatus, 'REGISTERED')
    pages = [{ data: [{ ...phone, status: 'CONNECTED' }] }]
    await connect()
    assert.equal(saved[2].registrationStatus, 'REGISTERED')
  } finally {
    Reflect.set(prisma, '$transaction', originalTransaction)
    mock.restoreAll()
  }
}

testConnection()
  .then(() => console.log('WhatsApp Embedded Signup checks passed.'))
  .catch(error => {
    console.error(error)
    process.exitCode = 1
  })
