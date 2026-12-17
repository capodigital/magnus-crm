import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

import { getAdminPage } from '../src/lib/admin/query'
import { applyAdminChange } from '../src/lib/admin/service'
import { CrmError } from '../src/lib/crm/contracts'
import prisma, { disconnectPrisma } from '../src/lib/prisma'
import {
  registerTenantWhatsappPhone,
  WhatsappPhoneRegistrationError
} from '../src/lib/whatsapp/phone-registration-service'
import { findWhatsappPhoneNumberBinding } from '../src/lib/whatsapp/webhook-event-store'

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? 'postgresql://invalid')

  assert.ok(['localhost', '127.0.0.1'].includes(url.hostname), 'Use an isolated local database only.')
  const key = randomUUID()
  const admin = 'admin-' + key
  const owner = 'owner-' + key
  const member = 'member-' + key
  const ids = [admin, owner, member]
  const email = (id: string) => id + '@example.test'
  const change = (data: Record<string, unknown>) => applyAdminChange(admin, data)
  const denied = (error: unknown) => error instanceof CrmError && error.status === 403

  await prisma.user.createMany({
    data: [
      { id: admin, email: email(admin), role: 'SUPER_ADMIN' },
      { id: owner, email: email(owner), role: 'ADMIN' },
      { id: member, email: email(member) }
    ]
  })

  try {
    const create = { action: 'createCompany', name: key, email: email(owner) }

    await assert.rejects(applyAdminChange(owner, create), denied)
    await assert.rejects(change({ action: 'user', id: admin, disabled: true }), denied)
    await change(create)
    const company = await prisma.tenant.findFirstOrThrow({ where: { name: key }, include: { memberships: true } })
    const id = company.id

    assert.equal(company.memberships[0].role, 'OWNER')
    await assert.rejects(change({ action: 'membership', id: company.memberships[0].id, role: 'REMOVE' }), denied)
    await change({ action: 'addMember', id, email: email(member), role: 'AGENT' })
    const access = await prisma.membership.findFirstOrThrow({ where: { userId: member, tenantId: id } })

    await assert.rejects(change({ action: 'membership', id: access.id, role: 'SUPER_ADMIN' }), CrmError)
    await change({ action: 'membership', id: access.id, role: 'VIEWER' })
    assert.equal((await prisma.membership.findUniqueOrThrow({ where: { id: access.id } })).role, 'VIEWER')
    await change({ action: 'user', id: member, name: key, disabled: true })
    assert.equal((await getAdminPage({ section: 'usuarios', q: key, status: 'DISABLED' })).total, 1)
    await change({ action: 'user', id: member, name: key, disabled: false })
    await change({ action: 'membership', id: access.id, role: 'REMOVE' })
    assert.equal(await prisma.membership.count({ where: { userId: member } }), 0)

    const plan = { action: 'subscription', id, planCode: 'Prueba', billingMode: 'META_ONLY', status: 'PAUSED' }

    await assert.rejects(change({ ...plan, endsOn: '2027-02-29' }), CrmError)
    await change({ ...plan, endsOn: '2027-02-28' })
    const updated = await prisma.tenant.findUniqueOrThrow({ where: { id } })

    assert.equal(updated.status, 'ACTIVE')
    assert.equal(updated.subscriptionStatus, 'PAUSED')
    assert.equal(updated.subscriptionEndsOn?.toISOString().slice(0, 10), '2027-02-28')

    const phoneNumberId = '999' + Date.now()

    const phone = await prisma.whatsappPhoneNumber.create({
      data: {
        tenantId: id,
        phoneNumberId,
        wabaId: key,
        registrationStatus: 'REGISTERED',
        accessTokenCiphertext: 'test-secret-' + key
      }
    })

    assert.equal((await findWhatsappPhoneNumberBinding(phoneNumberId))?.tenantId, id)
    await change({ action: 'whatsapp', id: phone.id, paused: true })
    const list = await getAdminPage({ section: 'whatsapp', status: 'PAUSED', q: key })

    assert.equal(list.total, 1)
    assert.ok(!JSON.stringify(list).includes('test-secret-'))
    assert.equal(await findWhatsappPhoneNumberBinding(phoneNumberId), null)
    await assert.rejects(
      registerTenantWhatsappPhone({ tenantId: id, phoneNumberId, pin: '123456' }),
      error => error instanceof WhatsappPhoneRegistrationError && error.statusCode === 409
    )
    await change({ action: 'whatsapp', id: phone.id, paused: false })
    assert.equal((await getAdminPage({ section: 'whatsapp', status: 'REGISTERED', q: key })).total, 1)
    await change({ action: 'company', id, name: key, status: 'SUSPENDED' })
    assert.equal(await findWhatsappPhoneNumberBinding(phoneNumberId), null)
    await change({ action: 'company', id, name: key, status: 'ACTIVE' })
    assert.equal((await findWhatsappPhoneNumberBinding(phoneNumberId))?.tenantId, id)
    assert.equal(await prisma.platformAdminEvent.count({ where: { actorId: admin } }), 11)
    console.log('Platform admin checks passed. No external messages sent.')
  } finally {
    await prisma.platformAdminEvent.deleteMany({ where: { actorId: admin } })
    await prisma.tenant.deleteMany({ where: { name: key, memberships: { some: { userId: owner } } } })
    await prisma.user.deleteMany({ where: { id: { in: ids } } })
  }
}

main()
  .catch(error => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(disconnectPrisma)
