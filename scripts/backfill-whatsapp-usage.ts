import { recordDelivery } from '../src/lib/billing/usage'
import prisma, { disconnectPrisma } from '../src/lib/prisma'

async function main() {
  let cursor: string | undefined
  let processed = 0

  for (;;) {
    const events = await prisma.whatsappWebhookEvent.findMany({
      where: { eventType: 'STATUS', externalStatus: { in: ['delivered', 'read', 'failed'] } },
      select: {
        id: true,
        tenantId: true,
        whatsappPhoneNumberId: true,
        externalMessageId: true,
        eventTimestamp: true,
        externalStatus: true,
        rawPayload: true,
        contactWaId: true,
        createdAt: true
      },
      orderBy: { id: 'asc' },
      take: 250,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {})
    })

    if (!events.length) break
    for (const e of events)
      await recordDelivery(e.tenantId, e.whatsappPhoneNumberId, {
        ...e,
        eventTimestamp: e.eventTimestamp ?? e.createdAt
      })
    cursor = events.at(-1)?.id
    processed += events.length
  }

  console.log('Estados revisados', processed)
}

main()
  .catch(error => {
    console.error(error.name)
    process.exitCode = 1
  })
  .finally(disconnectPrisma)
