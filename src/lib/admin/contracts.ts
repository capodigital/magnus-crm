export const sectionLabels = {
  empresas: 'Empresas',
  usuarios: 'Usuarios',
  suscripciones: 'Suscripciones',
  whatsapp: 'WhatsApp'
}

export type Section = keyof typeof sectionLabels
export const sections = Object.keys(sectionLabels) as Section[]
export const pageSize = 15
export const companyLabels = { ACTIVE: 'Activa', SUSPENDED: 'Suspendida', ARCHIVED: 'Archivada' }
export const subscriptionLabels = { TRIAL: 'En prueba', ACTIVE: 'Activa', PAUSED: 'Pausada', CANCELLED: 'Cancelada' }
export const billingLabels = {
  PLATFORM_PLUS_META: 'CRM de pago · Meta directo',
  META_ONLY: 'CRM exento · Meta directo'
}
export const roleLabels = { ADMIN: 'Administrador', MEMBER: 'Miembro', AGENT: 'Agente', VIEWER: 'Solo lectura' }
export const userLabels = { ACTIVE: 'Activo', DISABLED: 'Suspendido' }
export const phoneLabels = {
  REGISTERED: 'Registrada',
  PENDING: 'Pendiente',
  FAILED: 'Fallida',
  PAUSED: 'Pausada',
  EXPIRED: 'Autorización vencida'
}
export const filters = {
  empresas: companyLabels,
  usuarios: userLabels,
  suscripciones: { ...subscriptionLabels, NONE: 'Sin suscripción' },
  whatsapp: phoneLabels
}

export const formatDay = (date: string | null) =>
  date
    ? new Date(date).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
    : '—'

export function adminUrl(section: Section, q = '', status = '', page = 1) {
  const params = new URLSearchParams({ section })

  if (q) params.set('q', q)
  if (status) params.set('status', status)
  if (page > 1) params.set('page', String(page))

  return '/admin?' + params
}
