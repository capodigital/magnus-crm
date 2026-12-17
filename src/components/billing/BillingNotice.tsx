import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'

import prisma from '@/lib/prisma'
import { currentMonth, usageFilter } from '@/lib/billing/usage'
import { budgetLimit, budgetLevel } from '@/lib/billing/plans'
import { assertPaid } from '@/lib/billing/limits'
import { CrmError } from '@/lib/crm/contracts'

export default async function BillingNotice({ tenantId }: { tenantId: string }) {
  const tenant = await prisma.tenant.findUniqueOrThrow({
    where: { id: tenantId },
    select: {
      whatsappBudgetCents: true,
      whatsappCapCents: true,
      billingMode: true,
      planCode: true,
      subscriptionStatus: true,
      stripeSubscriptionId: true,
      stripeRenewsAt: true,
      subscriptionEndsOn: true
    }
  })

  const limit = budgetLimit(tenant.whatsappBudgetCents, tenant.whatsappCapCents)
  let message = ''

  try {
    assertPaid(tenant)
  } catch (e) {
    if (!(e instanceof CrmError)) throw e
    message = 'Para guardar cambios y enviar mensajes, revisa la suscripción de Magnus.'
  }

  if (!message && limit !== null) {
    const usage = await prisma.whatsappUsage.aggregate({
      where: usageFilter(tenantId, currentMonth()),
      _sum: { costUnits: true }
    })

    const level = budgetLevel(limit, usage._sum.costUnits ?? 0)

    if (level === 100)
      message = 'Límite mensual de WhatsApp alcanzado. Los envíos con coste previsto están restringidos.'
    else if (level >= 90)
      message = 'Revisa los próximos envíos. El consumo estimado de WhatsApp alcanzó el 90 % del presupuesto.'
    else if (level) message = 'El consumo estimado de WhatsApp alcanzó el ' + level + ' % del presupuesto mensual.'
  }

  if (!message) return null

  return (
    <Stack sx={{ mb: 4 }}>
      <Alert
        severity='warning'
        sx={{ flexWrap: 'wrap' }}
        action={
          <Button href='/billing' color='inherit'>
            Facturación
          </Button>
        }
      >
        {message}
      </Alert>
    </Stack>
  )
}
