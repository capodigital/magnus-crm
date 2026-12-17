import { requirePlatformAdmin } from '@/lib/admin/access'
import { applyAdminChange } from '@/lib/admin/service'
import { crmRoute } from '@/lib/crm/access'
import { CrmError } from '@/lib/crm/contracts'

export async function POST(request: Request) {
  return crmRoute(async () => {
    const actorId = await requirePlatformAdmin(true)

    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
      throw new CrmError('Se requiere JSON.', 415)
    }

    return applyAdminChange(actorId, await request.json())
  })
}
