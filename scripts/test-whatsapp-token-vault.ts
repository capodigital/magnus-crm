import assert from 'node:assert/strict'

import {
  decryptMetaAccessToken,
  encryptMetaAccessToken,
  hasValidMetaEncryptionKey,
  resolveMetaAccessToken
} from '@/lib/whatsapp/token-vault'

process.env.META_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')

assert.equal(hasValidMetaEncryptionKey(), true)

process.env.META_ENCRYPTION_KEY = 'not-a-valid-32-byte-key'
assert.equal(hasValidMetaEncryptionKey(), false)
process.env.META_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64')

const plaintext = 'test-tenant-token'
const encrypted = encryptMetaAccessToken(plaintext)

assert.notEqual(encrypted.accessTokenCiphertext, plaintext)
assert.equal(decryptMetaAccessToken(encrypted), plaintext)

process.env.META_SYSTEM_USER_ACCESS_TOKEN = 'manual-connection-only'
assert.equal(resolveMetaAccessToken({}), 'manual-connection-only')
assert.equal(resolveMetaAccessToken(encrypted), plaintext)
assert.throws(() => resolveMetaAccessToken({ pausedAt: new Date() }), /pausada/)
assert.throws(() => resolveMetaAccessToken({ ...encrypted, pausedAt: new Date() }), /pausada/)
assert.throws(() => resolveMetaAccessToken({ ...encrypted, accessTokenExpiresAt: new Date(0) }), /expiró/)
assert.throws(() => resolveMetaAccessToken({ ...encrypted, accessTokenIv: null }), /incompleta/)

console.log('WhatsApp token vault checks passed.')
