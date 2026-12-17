import type { FormEvent } from 'react'
import { useState } from 'react'

import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import Drawer from '@mui/material/Drawer'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'

import {
  billingLabels,
  companyLabels,
  formatDay,
  phoneLabels,
  roleLabels,
  subscriptionLabels
} from '@/lib/admin/contracts'
import type { AdminRow } from '@/lib/admin/query'

type Props = { row: AdminRow | 'new'; onClose: () => void; onSaved: () => void }
type Change = Record<string, string | boolean>

const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => (
    <MenuItem key={value} value={value}>
      {label}
    </MenuItem>
  ))

function Detail({ label, value }: { label: string; value?: string | null }) {
  return (
    <Box>
      <Typography variant='caption' color='text.secondary'>
        {label}
      </Typography>
      <Typography variant='body2' fontWeight={550}>
        {value || '—'}
      </Typography>
    </Box>
  )
}

export default function AdminEditor({ row, onClose, onSaved }: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [change, setChange] = useState<Change | null>(null)
  const [member, setMember] = useState('')
  const [adding, setAdding] = useState(false)

  const [status, setStatus] = useState(
    row !== 'new' && row.kind === 'suscripciones'
      ? row.subscriptionStatus || (row.planCode ? 'ACTIVE' : 'NONE')
      : 'NONE'
  )

  const readOnly =
    row !== 'new' &&
    ((row.kind === 'usuarios' && row.role === 'SUPER_ADMIN') || (row.kind === 'suscripciones' && row.managed))

  const title =
    row === 'new'
      ? 'Nueva empresa'
      : adding
        ? 'Añadir usuario'
        : member
          ? 'Editar acceso'
          : row.kind === 'usuarios'
            ? 'Cuenta de usuario'
            : row.kind === 'whatsapp'
              ? 'Conexión de WhatsApp'
              : row.kind === 'suscripciones'
                ? 'Suscripción'
                : 'Empresa'

  const selection =
    row !== 'new' && row.kind === 'usuarios' ? row.memberships.find(item => item.id === member) : undefined

  const subject =
    row === 'new' ? '' : row.kind === 'whatsapp' ? row.tenant.name : row.kind === 'usuarios' ? row.email : row.name

  async function save(payload: Change) {
    if (busy) return
    setError('')
    setBusy(true)

    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      const json = await res.json()

      if (!res.ok || !json.result?.ok) throw new Error(json.error || 'No se guardaron los cambios.')
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.')
    } finally {
      setBusy(false)
      setChange(null)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || readOnly) return

    const form = new FormData(event.currentTarget)
    const get = (name: string) => String(form.get(name) ?? '').trim()
    let payload: Change

    if (row === 'new') payload = { action: 'createCompany', name: get('name'), email: get('email') }
    else if (adding) payload = { action: 'addMember', id: row.id, email: get('email'), role: get('role') }
    else if (selection) payload = { action: 'membership', id: selection.id, role: get('role') }
    else if (row.kind === 'empresas')
      payload = { action: 'company', id: row.id, name: get('name'), status: get('status') }
    else if (row.kind === 'usuarios')
      payload = { action: 'user', id: row.id, name: get('name'), disabled: get('access') === 'DISABLED' }
    else if (row.kind === 'suscripciones')
      payload = {
        action: 'subscription',
        id: row.id,
        planCode: get('plan'),
        status,
        billingMode: get('billing'),
        endsOn: get('date')
      }
    else if (row.kind === 'whatsapp') payload = { action: 'whatsapp', id: row.id, paused: !row.pausedAt }
    else return

    if (
      adding ||
      selection ||
      payload.action === 'whatsapp' ||
      payload.disabled ||
      ['SUSPENDED', 'ARCHIVED', 'CANCELLED', 'NONE'].includes(String(payload.status))
    )
      setChange(payload)
    else void save(payload)
  }

  const back = () => {
    setError('')
    if (member || adding) {
      setMember('')
      setAdding(false)
    } else onClose()
  }

  return (
    <Drawer
      anchor='right'
      open
      onClose={() => {
        if (!busy) onClose()
      }}
      slotProps={{
        paper: {
          role: 'dialog',
          'aria-labelledby': 'admin-editor-title',
          sx: { width: '100%', maxWidth: 460, overflowWrap: 'anywhere' }
        }
      }}
    >
      <Stack spacing={1} sx={{ p: 5 }}>
        <Stack direction='row' alignItems='center' justifyContent='space-between'>
          <Typography variant='h5' id='admin-editor-title'>
            {title}
          </Typography>
          <IconButton onClick={onClose} disabled={busy} aria-label='Cerrar'>
            <i className='tabler-x' />
          </IconButton>
        </Stack>
        {subject && (
          <Typography variant='body2' color='text.secondary'>
            {subject}
          </Typography>
        )}
      </Stack>
      <Divider />
      <Stack component='form' onSubmit={submit} key={title} sx={{ flex: 1, minHeight: 0 }}>
        <Stack spacing={5} sx={{ p: 5, flex: 1, overflowY: 'auto' }}>
          {error && <Alert severity='error'>{error}</Alert>}
          {row === 'new' && (
            <>
              <TextField required name='name' label='Nombre de empresa' slotProps={{ htmlInput: { maxLength: 120 } }} />
              <TextField
                required
                type='email'
                name='email'
                label='Correo del propietario'
                helperText='Debe tener una cuenta activa en Magnus CRM.'
              />
            </>
          )}
          {row !== 'new' &&
            row.kind === 'empresas' &&
            (adding ? (
              <>
                <TextField required type='email' name='email' label='Correo de una cuenta existente' />
                <TextField select name='role' label='Rol en la empresa' defaultValue='VIEWER'>
                  {options(roleLabels)}
                </TextField>
              </>
            ) : (
              <>
                <Detail label='Propietario' value={row.owner?.email} />
                <TextField
                  required
                  name='name'
                  label='Nombre de empresa'
                  defaultValue={row.name}
                  slotProps={{ htmlInput: { maxLength: 120 } }}
                />
                <TextField
                  select
                  name='status'
                  label='Acceso de la empresa'
                  defaultValue={row.status}
                  helperText={
                    row.owner?.role === 'SUPER_ADMIN'
                      ? 'Empresa del superadministrador.'
                      : 'Suspender o archivar impide el acceso al CRM sin borrar los datos.'
                  }
                >
                  {options(row.owner?.role === 'SUPER_ADMIN' ? { ACTIVE: 'Activa' } : companyLabels)}
                </TextField>
                <Detail label='Creación' value={formatDay(row.createdAt)} />
                <Detail label='Números de WhatsApp' value={String(row._count.whatsappPhoneNumbers)} />
                <Button
                  variant='outlined'
                  startIcon={<i className='tabler-user-plus' />}
                  onClick={() => {
                    setError('')
                    setAdding(true)
                  }}
                >
                  Añadir usuario existente
                </Button>
              </>
            ))}
          {row !== 'new' &&
            row.kind === 'usuarios' &&
            (selection ? (
              <>
                <Detail label='Empresa' value={selection.tenant.name} />
                <TextField select name='role' label='Rol en la empresa' defaultValue={selection.role}>
                  {options(roleLabels)}
                  <MenuItem value='REMOVE' sx={{ color: 'error.main' }}>
                    Quitar acceso a esta empresa
                  </MenuItem>
                </TextField>
              </>
            ) : (
              <>
                {readOnly ? (
                  <Alert severity='info'>Esta cuenta tiene acceso de superadministrador y está protegida.</Alert>
                ) : (
                  <>
                    <TextField
                      name='name'
                      label='Nombre'
                      defaultValue={row.name || ''}
                      slotProps={{ htmlInput: { maxLength: 120 } }}
                    />
                    <TextField
                      select
                      name='access'
                      label='Acceso a Magnus'
                      defaultValue={row.disabledAt ? 'DISABLED' : 'ACTIVE'}
                    >
                      <MenuItem value='ACTIVE'>Activo</MenuItem>
                      <MenuItem value='DISABLED'>Suspendido</MenuItem>
                    </TextField>
                  </>
                )}
                <Detail label='Fecha de registro' value={formatDay(row.createdAt)} />
                <Divider />
                <Typography variant='subtitle1' fontWeight={600}>
                  Acceso por empresa
                </Typography>
                {!row.memberships.length && <Typography variant='body2'>Sin empresas asignadas</Typography>}
                {row.memberships.map(item => (
                  <Stack direction='row' justifyContent='space-between' alignItems='center' key={item.id}>
                    <Detail
                      label={item.role === 'OWNER' ? 'Propietario' : roleLabels[item.role]}
                      value={item.tenant.name}
                    />
                    {!readOnly && !item.isOwner && item.role !== 'OWNER' && (
                      <Button
                        onClick={() => {
                          setError('')
                          setMember(item.id)
                        }}
                      >
                        Editar rol
                      </Button>
                    )}
                  </Stack>
                ))}
              </>
            ))}
          {row !== 'new' && row.kind === 'suscripciones' && (
            <Button variant='outlined' href={'/admin/consumo/' + row.id}>
              Consumo y facturación
            </Button>
          )}
          {row !== 'new' && row.kind === 'suscripciones' && row.managed && (
            <Alert severity='info'>
              Stripe gestiona esta suscripción. Estado · {row.stripeStatus ?? 'Pendiente de contratación'}
              {row.stripeCancelAtEnd ? ' · Cancelación programada' : ''}
            </Alert>
          )}
          {row !== 'new' && row.kind === 'suscripciones' && !row.managed && (
            <>
              <TextField
                select
                name='status'
                label='Estado de la suscripción'
                value={status}
                onChange={e => setStatus(e.target.value)}
              >
                <MenuItem value='NONE'>Sin suscripción</MenuItem>
                {options(subscriptionLabels)}
              </TextField>
              {status !== 'NONE' && (
                <>
                  <TextField required name='plan' select label='Plan mensual' defaultValue={row.planCode || 'STARTER'}>
                    {row.planCode && !['STARTER', 'BUSINESS', 'PRO'].includes(row.planCode) && (
                      <MenuItem value={row.planCode}>{row.planCode}</MenuItem>
                    )}
                    <MenuItem value='STARTER'>Starter · 29 USD</MenuItem>
                    <MenuItem value='BUSINESS'>Business · 59 USD</MenuItem>
                    <MenuItem value='PRO'>Pro · 99 USD</MenuItem>
                  </TextField>
                  <TextField
                    name='date'
                    label='Fin del período'
                    type='date'
                    defaultValue={row.subscriptionEndsOn?.slice(0, 10) || ''}
                    slotProps={{ inputLabel: { shrink: true } }}
                  />
                </>
              )}
              <TextField select name='billing' label='Facturación' defaultValue={row.billingMode}>
                {options(billingLabels)}
              </TextField>
              <Alert severity='info'>
                Registro manual sin cargos en Stripe. La empresa paga los mensajes directamente a Meta. El plan
                determina la capacidad y el acceso de escritura.
              </Alert>
            </>
          )}
          {row !== 'new' && row.kind === 'whatsapp' && (
            <>
              <Detail label='Número' value={row.displayPhoneNumber} />
              <Detail label='Estado' value={phoneLabels[row.state]} />
              <Detail label='Cuenta de WhatsApp Business (WABA)' value={row.wabaId} />
              <Detail label='ID del teléfono' value={row.phoneNumberId} />
              <Detail label='Conexión' value={row.connectionSource === 'MANUAL' ? 'Manual' : 'Registro con Meta'} />
              <Detail label='Fecha de conexión' value={formatDay(row.connectedAt)} />
              {row.accessTokenExpiresAt && (
                <Detail label='Vencimiento de autorización' value={formatDay(row.accessTokenExpiresAt)} />
              )}
              {row.tenant.status !== 'ACTIVE' && <Alert severity='warning'>La empresa está inactiva.</Alert>}
              <Alert severity='info'>
                La pausa afecta al envío y recepción en Magnus. La cuenta sigue vinculada en Meta. Los mensajes
                recibidos durante la pausa no se importan.
              </Alert>
            </>
          )}
        </Stack>
        <Divider />
        <Stack direction='row' justifyContent='flex-end' spacing={2} sx={{ p: 4 }}>
          <Button onClick={back} disabled={busy}>
            {member || adding ? 'Volver' : readOnly ? 'Cerrar' : 'Cancelar'}
          </Button>
          {!readOnly && (
            <Button variant='contained' type='submit' disabled={busy}>
              {busy
                ? 'Guardando…'
                : row === 'new'
                  ? 'Crear empresa'
                  : adding
                    ? 'Añadir usuario'
                    : row.kind === 'whatsapp'
                      ? row.pausedAt
                        ? 'Reactivar conexión'
                        : 'Pausar conexión'
                      : 'Guardar cambios'}
            </Button>
          )}
        </Stack>
      </Stack>
      <Dialog
        open={!!change}
        onClose={() => {
          if (!busy) setChange(null)
        }}
      >
        <DialogTitle>Confirmar cambio</DialogTitle>
        <DialogContent sx={{ overflowWrap: 'anywhere' }}>
          {adding
            ? 'Se dará acceso a ' + change?.email + ' en ' + subject + '.'
            : selection
              ? 'Se modificará el acceso de ' + subject + ' a ' + selection.tenant.name + '.'
              : change?.action === 'whatsapp'
                ? (change.paused ? 'Se pausarán los mensajes de ' : 'Se reactivarán los mensajes de ') +
                  subject +
                  ' en Magnus.'
                : change?.action === 'subscription'
                  ? (change.status === 'NONE'
                      ? 'Se quitará el plan y su fecha de '
                      : 'Se marcará como cancelada la suscripción de ') +
                    subject +
                    '.'
                  : 'Se bloqueará el acceso de ' + subject + ' al CRM hasta que lo reactives.'}
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setChange(null)}>
            Cancelar
          </Button>
          <Button variant='contained' disabled={busy} onClick={() => change && void save(change)}>
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>
    </Drawer>
  )
}
