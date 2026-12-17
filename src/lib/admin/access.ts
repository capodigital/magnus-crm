import 'server-only'

import { headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'

import { auth } from '@/lib/auth'
import { CrmError } from '@/lib/crm/contracts'
import { resolveTenantContext } from '@/lib/tenant'

export async function requirePlatformAdmin(write = false) {
  const [session, requestHeaders] = await Promise.all([auth(), headers()])
  const host = requestHeaders.get('host')
  const user = session?.user

  // The auth callback refreshes this role and the account status from PostgreSQL on every request.
  if (!user?.id) {
    if (write) throw new CrmError('Inicia sesión para continuar.', 401)
    redirect(session ? '/acceso-pausado' : '/login?callbackUrl=/admin')
  }

  if (!host || !resolveTenantContext(host).isPlatformHost || user.role !== 'SUPER_ADMIN') {
    if (write) throw new CrmError('Solo el superadministrador puede gestionar la plataforma.', 403)
    notFound()
  }

  if (write) {
    const origin = requestHeaders.get('origin')
    const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)

    if (origin !== 'https://' + host && !(local && origin === 'http://' + host)) {
      throw new CrmError('Origen no permitido.', 403)
    }
  }

  return user.id
}
