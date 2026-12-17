import { notFound } from 'next/navigation'

import Box from '@mui/material/Box'

import BillingPanel from '@components/billing/BillingPanel'
import { requirePlatformAdmin } from '@/lib/admin/access'
import { getBillingReport, validMonth } from '@/lib/billing/report'
import { CrmError } from '@/lib/crm/contracts'

export default async function TenantBilling({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ month?: string }>
}) {
  await requirePlatformAdmin()
  const { id } = await params
  const month = validMonth((await searchParams).month)

  const data = await getBillingReport(id, month, true).catch(error => {
    if (error instanceof CrmError && error.status === 404) notFound()
    throw error
  })

  return (
    <Box component='main' sx={{ maxWidth: 1140, mx: 'auto', p: { xs: 4, md: 8 } }}>
      <BillingPanel key={id + month} admin data={data} />
    </Box>
  )
}
