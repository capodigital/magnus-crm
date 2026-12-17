import Link from 'next/link'

import Box from '@mui/material/Box'

import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Divider from '@mui/material/Divider'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import Button from '@components/crm/LinkButton'

import CrmShortcuts from './CrmShortcuts'
import LeadsTable, { leadStatusLabels } from './LeadsTable'

import type { WorkspaceSummary } from '@/lib/crm/workspace-query'

type Props = { workspaceName: string | null; summary: WorkspaceSummary | null; canWrite: boolean; canMarket: boolean }

const statusColors: Record<string, string> = {
  OPEN: 'primary.main',
  WON: 'success.main',
  LOST: 'error.main',
  ARCHIVED: 'text.disabled'
}

export default function HomeDashboard({ workspaceName, summary, canWrite, canMarket }: Props) {
  const metrics = [
    {
      label: 'Contactos',
      value: summary?.contacts ?? 0,
      description: 'Ver contactos',
      icon: 'tabler-address-book',
      href: '/contacts'
    },
    {
      label: 'Oportunidades',
      value: summary?.opportunities ?? 0,
      description: 'Ver abiertas',
      icon: 'tabler-target-arrow',
      href: '/opportunities'
    },
    {
      label: 'Conversaciones',
      value: summary?.conversations ?? 0,
      description: 'Abrir bandeja',
      icon: 'tabler-messages',
      href: '/inbox'
    },
    {
      label: 'Ventas ganadas',
      value: summary?.won ?? 0,
      description: 'Ver pipeline',
      icon: 'tabler-trophy',
      href: '/pipeline'
    }
  ]

  const totalLeads = summary?.leadStatuses.reduce((total, group) => total + group._count._all, 0) ?? 0

  return (
    <Stack spacing={{ xs: 4, md: 5 }}>
      <Stack
        component='section'
        spacing={5}
        direction={{ xs: 'column', md: 'row' }}
        justifyContent='space-between'
        alignItems={{ xs: 'stretch', md: 'center' }}
        sx={{
          p: { xs: 5, sm: 6, lg: 7 },
          borderRadius: 2,
          overflow: 'hidden',
          position: 'relative',
          bgcolor: '#103E45',
          color: '#fff',
          backgroundImage: 'radial-gradient(ellipse at 100% 110%, #126D65, transparent 68%)',
          '&::before': {
            content: '""',
            position: 'absolute',
            pointerEvents: 'none',
            border: '1px solid #91DED933',
            borderRadius: '50%',
            width: 335,
            height: 335,
            right: '5%',
            top: '-90%',
            boxShadow: '0 0 0 35px #96FFEE0B,0 0 0 70px #96FFEE0A,0 0 0 105px #96FFEE09'
          }
        }}
      >
        <Stack spacing={1.5} sx={{ position: 'relative', minWidth: 0 }}>
          <Typography
            variant='overline'
            sx={{ fontWeight: 700, color: '#A3EEDE', lineHeight: 1.4, overflowWrap: 'anywhere' }}
          >
            {workspaceName ?? 'Tu empresa'}
          </Typography>
          <Typography
            component='h1'
            variant='h3'
            sx={{ color: 'inherit', fontWeight: 700, letterSpacing: '-.7px', lineHeight: 1.2 }}
          >
            Resumen comercial
          </Typography>
          <Typography sx={{ color: '#E2F5F4', maxWidth: 500 }}>
            {!summary?.contacts && canWrite
              ? 'Añade tu primer cliente para organizar sus conversaciones, propuestas y próximos pasos.'
              : 'Revisa las conversaciones pendientes y el avance de tus ventas.'}
          </Typography>
        </Stack>
        <Button
          href={canWrite ? '/contacts?create=customer' : '/contacts'}
          variant='contained'
          startIcon={<i className={canWrite ? 'tabler-user-plus' : 'tabler-address-book'} aria-hidden />}
          sx={{
            position: 'relative',
            flexShrink: 0,
            bgcolor: '#FFFFFF',
            color: '#104A47',
            '&:hover': { bgcolor: '#D9FBF0' },
            '&.Mui-focusVisible': { outlineColor: '#fff' }
          }}
        >
          {canWrite ? 'Nuevo cliente' : 'Ver clientes'}
        </Button>
      </Stack>
      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' }
        }}
      >
        {metrics.map(metric => (
          <Link key={metric.label} href={metric.href} style={{ minWidth: 0, borderRadius: 10 }}>
            <Card
              sx={{
                height: '100%',
                '&:hover': { borderColor: 'primary.main' },
                'a:focus-visible > &': {
                  borderColor: 'primary.main',
                  boxShadow: 'inset 0 0 0 2px var(--mui-palette-primary-main)'
                }
              }}
            >
              <CardContent sx={{ p: { xs: 3, md: 4 } }}>
                <Stack spacing={1.5}>
                  <Stack direction='row' alignItems='center' justifyContent='space-between' spacing={1}>
                    <Typography
                      variant='body2'
                      sx={{ fontWeight: 600, color: 'text.primary', fontSize: { xs: '0.81rem', sm: '0.875rem' } }}
                    >
                      {metric.label}
                    </Typography>
                    <Box sx={{ color: 'primary.main', display: { xs: 'none', sm: 'block' } }}>
                      <i className={metric.icon} aria-hidden='true' />
                    </Box>
                  </Stack>
                  <Typography variant='h3' component='p' sx={{ fontWeight: 700 }}>
                    {metric.value.toLocaleString('es-419')}
                  </Typography>
                  <Typography
                    variant='caption'
                    component='span'
                    sx={{
                      color: 'primary.main',
                      fontWeight: 600,
                      display: 'flex',
                      gap: 1,
                      alignItems: 'center',
                      fontSize: { xs: '0.78rem', sm: '0.84rem' }
                    }}
                  >
                    {metric.description}{' '}
                    <i className='tabler-arrow-right' aria-hidden style={{ fontSize: 15, flexShrink: 0 }} />
                  </Typography>
                </Stack>
              </CardContent>
            </Card>
          </Link>
        ))}
      </Box>
      <CrmShortcuts canWrite={canWrite} canMarket={canMarket} />
      <Box
        sx={{
          display: 'grid',
          gap: 4,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.85fr) minmax(260px, 1fr)' },
          alignItems: 'start'
        }}
      >
        <Card sx={{ minWidth: 0 }}>
          <Stack direction='row' alignItems='center' justifyContent='space-between' spacing={2} sx={{ p: 4 }}>
            <Stack spacing={0.75}>
              <Typography variant='h6' component='h2'>
                Oportunidades recientes
              </Typography>
              <Typography variant='body2' color='text.secondary'>
                Los últimos movimientos de tu equipo.
              </Typography>
            </Stack>
            <Button href='/opportunities' size='small' sx={{ flexShrink: 0 }}>
              Ver todas
            </Button>
          </Stack>
          <Divider />
          <LeadsTable leads={summary?.recentLeads ?? []} />
        </Card>
        <Stack spacing={4}>
          <Card>
            <CardContent sx={{ p: 4 }}>
              <Stack spacing={4}>
                <Stack spacing={0.75}>
                  <Typography variant='h6' component='h2'>
                    Estado comercial
                  </Typography>
                  <Typography variant='body2' color='text.secondary'>
                    {totalLeads === 1 ? '1 oportunidad en total' : totalLeads + ' oportunidades en total'}
                  </Typography>
                </Stack>
                <Box sx={{ display: 'flex', height: 8, overflow: 'hidden', borderRadius: 1, bgcolor: 'action.hover' }}>
                  {summary?.leadStatuses.map(group => (
                    <Box
                      key={group.status}
                      sx={{
                        width: `${totalLeads ? (group._count._all / totalLeads) * 100 : 0}%`,
                        bgcolor: statusColors[group.status]
                      }}
                    />
                  ))}
                </Box>
                <Stack spacing={2}>
                  {Object.entries(leadStatusLabels).map(([status, label]) => (
                    <Stack key={status} direction='row' alignItems='center' spacing={2}>
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: statusColors[status] }} />
                      <Typography variant='body2' sx={{ flex: 1 }} color='text.secondary'>
                        {label}
                      </Typography>
                      <Typography variant='body2' sx={{ fontWeight: 600 }}>
                        {summary?.leadStatuses.find(group => group.status === status)?._count._all ?? 0}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              </Stack>
            </CardContent>
          </Card>
          {canMarket && (
            <Card sx={{ bgcolor: 'primary.lighterOpacity', borderColor: 'transparent' }}>
              <CardContent sx={{ p: 4 }}>
                <Stack spacing={2.5}>
                  <i className='tabler-plug-connected text-primary' aria-hidden='true' />
                  <Typography variant='h6' component='h2'>
                    WhatsApp Business
                  </Typography>
                  <Typography variant='body2' color='text.secondary'>
                    Revisa tu número y administra las plantillas que usa tu equipo.
                  </Typography>
                  <Button
                    href='/settings/integrations/whatsapp'
                    size='small'
                    endIcon={<i className='tabler-arrow-right' aria-hidden='true' />}
                    sx={{ alignSelf: 'flex-start' }}
                  >
                    Gestionar WhatsApp
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          )}
        </Stack>
      </Box>
    </Stack>
  )
}
