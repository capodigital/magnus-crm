import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import {
  billingLabels,
  companyLabels,
  formatDay,
  phoneLabels,
  roleLabels,
  subscriptionLabels,
  type Section
} from '@/lib/admin/contracts'
import type { AdminPageData, AdminRow } from '@/lib/admin/query'

const columns = {
  empresas: ['Empresa', 'Usuarios', 'Plan', 'Estado'],
  usuarios: ['Usuario', 'Empresa', 'Rol', 'Acceso'],
  suscripciones: ['Empresa', 'Plan', 'Fin del período', 'Suscripción'],
  whatsapp: ['Número', 'Empresa', 'Calidad', 'Conexión']
}

function display(row: AdminRow) {
  if (row.kind === 'usuarios') {
    const first = row.memberships[0]
    const more = row.memberships.length - 1

    return {
      name: row.name || row.email || 'Sin nombre',
      detail: row.name ? row.email : null,
      a: first ? first.tenant.name + (more > 0 ? ' +' + more : '') : 'Sin empresa',
      b:
        row.role === 'SUPER_ADMIN'
          ? 'Superadministrador'
          : first
            ? first.role === 'OWNER'
              ? 'Propietario'
              : roleLabels[first.role]
            : '—',
      status: row.disabledAt ? 'Suspendido' : 'Activo',
      color: row.disabledAt ? ('error' as const) : ('success' as const)
    }
  }

  if (row.kind === 'whatsapp')
    return {
      name: row.displayPhoneNumber || row.phoneNumberId,
      detail: row.verifiedName || 'Sin nombre verificado',
      a: row.tenant.name,
      b: row.qualityRating
        ? ({ GREEN: 'Alta', YELLOW: 'Media', RED: 'Baja' } as Record<string, string>)[row.qualityRating] ||
          row.qualityRating
        : '—',
      status: phoneLabels[row.state],
      color:
        row.state === 'REGISTERED'
          ? ('success' as const)
          : row.state === 'FAILED' || row.state === 'EXPIRED'
            ? ('error' as const)
            : ('warning' as const)
    }

  if (row.kind === 'suscripciones')
    return {
      name: row.name,
      detail: row.stripeStatus
        ? 'Stripe · ' + row.stripeStatus + (row.stripeCancelAtEnd ? ' · Fin programado' : '')
        : billingLabels[row.billingMode],
      a: row.planCode || 'Sin asignar',
      b: formatDay(row.subscriptionEndsOn),
      status: row.subscriptionStatus ? subscriptionLabels[row.subscriptionStatus] : 'Sin suscripción',
      color:
        row.subscriptionStatus === 'ACTIVE'
          ? ('success' as const)
          : row.subscriptionStatus === 'TRIAL'
            ? ('info' as const)
            : row.subscriptionStatus === 'PAUSED'
              ? ('warning' as const)
              : ('default' as const)
    }

  return {
    name: row.name,
    detail: row.owner?.email || row.slug,
    a: String(row._count.memberships),
    b: row.planCode || 'Sin asignar',
    status: companyLabels[row.status],
    color:
      row.status === 'ACTIVE'
        ? ('success' as const)
        : row.status === 'SUSPENDED'
          ? ('warning' as const)
          : ('default' as const)
  }
}

const grid = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr 1fr', md: 'minmax(0,2fr) minmax(0,1.1fr) minmax(0,1.25fr) minmax(132px,1fr) 106px' },
  alignItems: 'center',
  columnGap: 3,
  rowGap: 2.5,
  px: { xs: 4, sm: 5 },
  py: 3.5,
  borderTop: 1,
  borderColor: 'divider'
}

export default function AdminList({
  section,
  rows,
  onEdit
}: {
  section: Section
  rows: AdminPageData['rows']
  onEdit: (row: AdminRow) => void
}) {
  return (
    <>
      <Box aria-hidden sx={{ ...grid, display: { xs: 'none', md: 'grid' }, bgcolor: 'action.hover', py: 2.5 }}>
        {columns[section].map(name => (
          <Typography key={name} variant='caption' fontWeight={650} color='text.secondary'>
            {name}
          </Typography>
        ))}
      </Box>
      <Box component='ul' sx={{ p: 0, m: 0, listStyle: 'none' }}>
        {rows.map(row => {
          const item = display(row)
          const readOnly = row.kind === 'usuarios' && row.role === 'SUPER_ADMIN'

          return (
            <Box
              component='li'
              key={row.id}
              sx={{ ...grid, overflowWrap: 'anywhere', '&:hover': { bgcolor: 'action.hover' } }}
            >
              <Stack
                direction='row'
                spacing={3}
                alignItems='center'
                sx={{ gridColumn: { xs: '1/-1', md: 'auto' }, minWidth: 0 }}
              >
                <Box
                  aria-hidden
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: 1,
                    flexShrink: 0,
                    display: 'grid',
                    placeItems: 'center',
                    color: 'primary.main',
                    bgcolor: 'primary.lightOpacity',
                    fontWeight: 700,
                    fontSize: 14
                  }}
                >
                  {row.kind === 'whatsapp' ? (
                    <i className='tabler-brand-whatsapp' />
                  ) : (
                    item.name
                      .trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map(t => t[0])
                      .join('')
                      .toUpperCase()
                  )}
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography fontWeight={600} color='text.primary' variant='body2'>
                    {item.name}
                  </Typography>
                  {item.detail && (
                    <Typography color='text.secondary' variant='caption'>
                      {item.detail}
                    </Typography>
                  )}
                </Box>
              </Stack>
              {[item.a, item.b].map((value, index) => (
                <Box key={index}>
                  <Typography variant='caption' color='text.secondary' sx={{ display: { xs: 'block', md: 'none' } }}>
                    {columns[section][index + 1]}
                  </Typography>
                  <Typography variant='body2'>{value}</Typography>
                </Box>
              ))}
              <Chip
                label={item.status}
                variant='tonal'
                color={item.color}
                size='small'
                sx={{ justifySelf: 'start', maxWidth: '100%' }}
              />
              <Button
                size='small'
                variant='text'
                sx={{ justifySelf: 'end' }}
                aria-label={(readOnly ? 'Ver ' : 'Gestionar ') + item.name}
                endIcon={<i className='tabler-chevron-right' />}
                onClick={() => onEdit(row)}
              >
                {readOnly ? 'Ver' : 'Gestionar'}
              </Button>
            </Box>
          )
        })}
      </Box>
    </>
  )
}
