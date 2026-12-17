'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { requireAppSession, workspaceCookie } from '@/lib/app-context'
import { EMBEDDED_SIGNUP_STATE_COOKIE } from '@/lib/whatsapp/embedded-signup-state'

export async function selectWorkspace(membershipId: string) {
  const context = await requireAppSession()

  if (context.requestTenant.isPlatformHost && context.memberships.some(item => item.id === membershipId)) {
    const store = await cookies()

    store.set(workspaceCookie, membershipId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/'
    })
    store.delete(EMBEDDED_SIGNUP_STATE_COOKIE)
  }

  redirect('/home')
}
