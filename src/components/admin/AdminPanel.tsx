'use client'

import { useState, useTransition } from 'react'

import { useRouter } from 'next/navigation'
import Link from 'next/link'

import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import LinearProgress from '@mui/material/LinearProgress'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Snackbar from '@mui/material/Snackbar'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'

import Logo from '@core/svg/Logo'
import { adminUrl, filters, pageSize, sectionLabels, sections } from '@/lib/admin/contracts'
import type { AdminPageData, AdminRow } from '@/lib/admin/query'
import AdminEditor from './AdminEditor'
import AdminList from './AdminList'
import PlatformSwitch from './PlatformSwitch'

const metrics = {
  empresas: ['tabler-building', 'Empresas', 'Empresa, correo o plan'],
  usuarios: ['tabler-users', 'Usuarios', 'Nombre, correo o empresa'],
  suscripciones: ['tabler-credit-card', 'Activas o en prueba', 'Empresa o plan'],
  whatsapp: ['tabler-brand-whatsapp', 'Números vinculados', 'Empresa, teléfono o ID']
}

export default function AdminPanel({ data }: { data: AdminPageData }) {
  const { section, q, status, page, total, rows, counts } = data
  const router = useRouter()
  const [editing, setEditing] = useState<AdminRow | 'new' | null>(null)
  const [saved, setSaved] = useState(false)
  const [pending, start] = useTransition()
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const navigate = (href: string) => start(() => router.push(href, { scroll: false }))
  const close = () => setEditing(null)

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default', pb: 12 }}>
      <Box component='header' sx={{ bgcolor: 'background.paper', borderBottom: 1, borderColor: 'divider' }}>
        <Stack
          direction='row'
          alignItems='center'
          justifyContent='space-between'
          sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 4, md: 7 }, height: { xs: 62, sm: 72 } }}
        >
          <Stack direction='row' alignItems='center' spacing={2.5} sx={{ color: 'primary.main' }}>
            <Logo width={34} height={30} aria-hidden />
            <Typography variant='h5' sx={{ fontWeight: 750 }}>
              Magnus
              <Box component='span' sx={{ display: { xs: 'none', sm: 'inline' } }}>
                {' '}
                CRM
              </Box>
            </Typography>
            <Typography
              variant='body2'
              sx={{ display: { xs: 'none', sm: 'block' }, borderLeft: 1, borderColor: 'divider', pl: 3 }}
            >
              Superadministrador
            </Typography>
          </Stack>
          <PlatformSwitch adminView />
        </Stack>
      </Box>
      <Box component='main' sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 4, md: 7 }, pt: { xs: 5, md: 8 } }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={3}
          justifyContent='space-between'
          alignItems={{ sm: 'center' }}
          sx={{ mb: 5 }}
        >
          <Typography variant='h3' component='h1' sx={{ fontWeight: 700, letterSpacing: '-.025em' }}>
            Administración
          </Typography>
          <Button variant='contained' href='/admin/consumo' startIcon={<i className='tabler-brand-whatsapp' />}>
            Consumo de WhatsApp
          </Button>
        </Stack>
        <Box
          component='nav'
          aria-label='Administración de la plataforma'
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
            gap: { xs: 2, sm: 4 },
            mb: 5
          }}
        >
          {sections.map(key => {
            const active = key === section
            const [icon, label] = metrics[key]

            return (
              <Box
                key={key}
                component={Link}
                href={adminUrl(key)}
                aria-current={active ? 'page' : undefined}
                sx={{
                  bgcolor: active ? 'primary.main' : 'background.paper',
                  color: active ? 'primary.contrastText' : 'text.primary',
                  p: { xs: 3, sm: 4.5 },
                  border: 1,
                  borderColor: active ? 'primary.main' : 'divider',
                  borderRadius: 1.5,
                  '&:hover': { borderColor: 'primary.main' },
                  '&:focus-visible': { outline: '3px solid', outlineOffset: 2, outlineColor: 'primary.light' }
                }}
              >
                <Stack direction='row' alignItems='center' justifyContent='space-between' spacing={1}>
                  <Box component='span' sx={{ fontSize: { xs: 14, sm: 16 }, fontWeight: 600 }}>
                    {sectionLabels[key]}
                  </Box>
                  <Box
                    component='i'
                    className={icon}
                    sx={{
                      fontSize: 22,
                      color: active ? 'inherit' : 'primary.main',
                      display: { xs: 'none', sm: 'block' }
                    }}
                    aria-hidden
                  />
                </Stack>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={{ xs: 0, sm: 2 }}
                  alignItems={{ sm: 'baseline' }}
                  sx={{ mt: 2 }}
                >
                  <Box component='strong' sx={{ fontSize: 27, lineHeight: 1.22 }}>
                    {counts[key]}
                  </Box>
                  <Box component='span' sx={{ fontSize: 12, color: active ? 'inherit' : 'text.secondary' }}>
                    {key === 'empresas' || key === 'usuarios' ? 'en total' : label}
                  </Box>
                </Stack>
              </Box>
            )
          })}
        </Box>
        <Paper
          variant='outlined'
          sx={{ borderRadius: 1.5, overflow: 'hidden', position: 'relative' }}
          aria-busy={pending}
        >
          {pending && <LinearProgress sx={{ position: 'absolute', insetInline: 0, top: 0 }} />}
          <Stack spacing={4} sx={{ p: { xs: 4, sm: 5 } }}>
            <Stack direction='row' justifyContent='space-between' alignItems='center' gap={2} flexWrap='wrap'>
              <Typography component='h2' variant='h5' sx={{ fontWeight: 650 }}>
                {sectionLabels[section]}
              </Typography>
              {section === 'empresas' && (
                <Button
                  variant='contained'
                  size='small'
                  startIcon={<i className='tabler-plus' />}
                  onClick={() => setEditing('new')}
                >
                  Nueva empresa
                </Button>
              )}
            </Stack>
            <Box
              component='form'
              key={adminUrl(section, q, status)}
              role='search'
              onSubmit={event => {
                event.preventDefault()
                navigate(adminUrl(section, String(new FormData(event.currentTarget).get('q') ?? '').trim(), status))
              }}
              sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'minmax(180px, 1fr) 220px' }, gap: 3 }}
            >
              <TextField
                size='small'
                name='q'
                defaultValue={q}
                placeholder={metrics[section][2]}
                slotProps={{
                  htmlInput: { maxLength: 100, 'aria-label': 'Buscar' },
                  input: {
                    endAdornment: (
                      <InputAdornment position='end'>
                        {q && (
                          <IconButton
                            size='small'
                            aria-label='Limpiar búsqueda'
                            onClick={() => navigate(adminUrl(section, '', status))}
                          >
                            <i className='tabler-x' />
                          </IconButton>
                        )}
                        <IconButton type='submit' size='small' aria-label='Buscar'>
                          <i className='tabler-search' />
                        </IconButton>
                      </InputAdornment>
                    )
                  }
                }}
              />
              <TextField
                select
                size='small'
                label='Estado'
                value={status || 'ALL'}
                onChange={event =>
                  navigate(adminUrl(section, q, event.target.value === 'ALL' ? '' : event.target.value))
                }
              >
                <MenuItem value='ALL'>Todos los estados</MenuItem>
                {Object.entries(filters[section]).map(([value, label]) => (
                  <MenuItem key={value} value={value}>
                    {label}
                  </MenuItem>
                ))}
              </TextField>
            </Box>
          </Stack>
          {rows.length ? (
            <AdminList rows={rows} section={section} onEdit={setEditing} />
          ) : (
            <Stack
              alignItems='center'
              spacing={2}
              sx={{ px: 5, py: 12, textAlign: 'center', borderTop: 1, borderColor: 'divider' }}
            >
              <Box component='i' className={metrics[section][0]} sx={{ color: 'primary.main', fontSize: 34 }} />
              <Typography variant='h6'>
                {q || status || page > 1
                  ? 'Sin resultados'
                  : section === 'whatsapp'
                    ? 'Aún no hay números vinculados'
                    : 'Todavía no hay registros'}
              </Typography>
              {q || status || page > 1 ? (
                <Button onClick={() => navigate(adminUrl(section))}>Mostrar todos</Button>
              ) : (
                section === 'whatsapp' && (
                  <>
                    <Typography variant='body2' color='text.secondary'>
                      Cada empresa autoriza su número desde la configuración de su cuenta.
                    </Typography>
                    <Button component={Link} href='/settings/integrations/whatsapp' variant='outlined'>
                      Conectar mi número
                    </Button>
                  </>
                )
              )}
            </Stack>
          )}
          <Stack
            direction='row'
            alignItems='center'
            justifyContent='space-between'
            sx={{ borderTop: 1, borderColor: 'divider', px: 4, py: 2 }}
          >
            <Typography variant='body2' color='text.secondary' aria-live='polite'>
              {total} {total === 1 ? 'resultado' : 'resultados'}
            </Typography>
            <Stack direction='row' alignItems='center' spacing={2}>
              <IconButton
                aria-label='Página anterior'
                disabled={page <= 1 || pending}
                onClick={() => navigate(adminUrl(section, q, status, page - 1))}
              >
                <i className='tabler-chevron-left' />
              </IconButton>
              <Typography variant='body2'>
                {page} / {pages}
              </Typography>
              <IconButton
                aria-label='Página siguiente'
                disabled={page >= pages || pending}
                onClick={() => navigate(adminUrl(section, q, status, page + 1))}
              >
                <i className='tabler-chevron-right' />
              </IconButton>
            </Stack>
          </Stack>
        </Paper>
      </Box>
      {editing && (
        <AdminEditor
          row={editing}
          onClose={close}
          onSaved={() => {
            close()
            setSaved(true)
            start(() => router.refresh())
          }}
        />
      )}
      <Snackbar open={saved} autoHideDuration={3500} onClose={() => setSaved(false)}>
        <Alert severity='success' onClose={() => setSaved(false)}>
          Cambios guardados
        </Alert>
      </Snackbar>
    </Box>
  )
}
