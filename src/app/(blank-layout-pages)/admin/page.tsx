import AdminPanel from '@components/admin/AdminPanel'

import { requirePlatformAdmin } from '@/lib/admin/access'
import { getAdminPage } from '@/lib/admin/query'

export const metadata = { title: 'Administración', robots: { index: false, follow: false } }

export default async function Administration({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await requirePlatformAdmin()

  const data = await getAdminPage(await searchParams)

  return <AdminPanel data={data} />
}
