import Alert from '@mui/material/Alert'

import BillingPanel from '@components/billing/BillingPanel'
import { requireTenantAccess } from '@/lib/app-context'
import { getBillingReport, validMonth } from '@/lib/billing/report'

export default async function BillingPage({
  searchParams
}: {
  searchParams: Promise<{ month?: string; checkout?: string }>
}) {
  const context = await requireTenantAccess()
  const membership = context.membership ?? context.memberships[0]

  if (!membership || !['OWNER', 'ADMIN'].includes(membership.role))
    return (
      <Alert severity='info'>
        El propietario y los administradores de tu empresa pueden consultar el consumo y la facturación.
      </Alert>
    )
  const params = await searchParams
  const data = await getBillingReport(membership.tenantId, validMonth(params.month))

  return (
    <BillingPanel
      key={data.company.id + data.month}
      data={data}
      owner={membership.role === 'OWNER'}
      checkout={params.checkout}
    />
  )
}
