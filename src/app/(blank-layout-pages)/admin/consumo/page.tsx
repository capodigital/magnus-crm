import { Box, Button, Card, CardContent, Chip, Stack, TextField, Typography } from '@mui/material'

import PageHeading from '@components/crm/PageHeading'
import { requirePlatformAdmin } from '@/lib/admin/access'
import { dollars } from '@/lib/billing/plans'
import { overview, validMonth } from '@/lib/billing/report'
import { currentMonth } from '@/lib/billing/usage'

export default async function UsageAdmin({
  searchParams
}: {
  searchParams: Promise<{ month?: string; q?: string; page?: string }>
}) {
  await requirePlatformAdmin()
  const params = await searchParams
  const month = validMonth(params.month)
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : ''
  const page = Math.max(1, Math.min(100000, Math.trunc(Number(params.page)) || 1))
  const { items, total } = await overview(month, q, page)
  const link = (p: number) => '/admin/consumo?' + new URLSearchParams({ month, q, page: String(p) })

  return (
    <Stack component='main' spacing={5} sx={{ maxWidth: 1200, mx: 'auto', p: { xs: 4, md: 8 } }}>
      <PageHeading
        eyebrow='Superadministración'
        title='Consumo de WhatsApp'
        description='Cada empresa paga directamente a Meta. Los importes son estimaciones en USD de las entregas registradas por Magnus.'
        action={
          <Button variant='outlined' href='/admin'>
            Administración
          </Button>
        }
      />
      <Stack component='form' method='get' direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField name='q' label='Buscar empresa' size='small' sx={{ flex: 1 }} defaultValue={q} />
        <TextField
          name='month'
          label='Mes en UTC'
          type='month'
          size='small'
          defaultValue={month}
          slotProps={{ htmlInput: { max: currentMonth(), min: '2026-01' } }}
        />
        <Button type='submit' variant='contained'>
          Consultar
        </Button>
      </Stack>
      <Typography variant='h6'>
        {total} {total === 1 ? 'empresa' : 'empresas'}
      </Typography>
      {items.map(t => (
        <Card key={t.id}>
          <CardContent
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1.6fr 1fr 1.2fr auto' },
              alignItems: 'center',
              gap: 3
            }}
          >
            <Box sx={{ overflowWrap: 'anywhere' }}>
              <Typography variant='h6'>{t.name}</Typography>
              <Typography variant='body2'>
                {t.plan ?? 'Sin plan'} · {t.delivered} entregados · {t.free} gratis · {t.paid} de pago
              </Typography>
            </Box>
            <Box>
              <Typography fontWeight={700}>{dollars(t.units)}</Typography>
              <Typography variant='body2'>
                {t.unpriced ? 'Importe parcial' : t.pending ? t.pending + ' pendientes' : 'Estimación mensual'}
              </Typography>
            </Box>
            <Stack spacing={1} alignItems='flex-start'>
              <Chip
                size='small'
                label={t.health}
                color={t.health === 'Disponible' ? 'success' : t.health.startsWith('Revisar') ? 'warning' : 'default'}
              />
              {month === currentMonth() && (
                <Typography variant='body2' color={t.level === 100 ? 'error.main' : 'text.secondary'}>
                  {t.limit === null ? 'Sin límite' : 'Límite · ' + dollars(t.limit * 100)}
                  {t.level ? ' · ' + t.level + ' % alcanzado' : ''}
                </Typography>
              )}
            </Stack>
            <Button variant='outlined' href={'/admin/consumo/' + t.id + '?month=' + month}>
              Ver consumo
            </Button>
          </CardContent>
        </Card>
      ))}
      {!items.length && <Typography>No hay empresas en esta página.</Typography>}
      <Stack direction='row' spacing={2}>
        {page > 1 && <Button href={link(page - 1)}>Anterior</Button>}
        {page * 20 < total && <Button href={link(page + 1)}>Siguiente</Button>}
      </Stack>
    </Stack>
  )
}
