import { billingAction } from '@/lib/billing/actions'
import { crmRoute } from '@/lib/crm/access'

export const maxDuration = 60

export async function POST(request: Request) {
  return crmRoute(() => billingAction(request))
}
