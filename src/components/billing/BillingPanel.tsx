'use client'

import { useState, useTransition } from 'react'

import { useRouter } from 'next/navigation'

import { Alert, Box, Button, Card, CardContent, LinearProgress, Stack, TextField, Typography } from '@mui/material'

import PageHeading from '@components/crm/PageHeading'
import { budgetLevel, budgetLimit, dollars, metaRates } from '@/lib/billing/plans'
import type { Report } from '@/lib/billing/report'
import Numbers from './Numbers'
import Subscription from './Subscription'
import UsageDetails from './UsageDetails'

type Props = { data: Report; admin?: boolean; owner?: boolean; checkout?: string }

export default function BillingPanel({ data, admin = false, owner = false, checkout }: Props) {
  const router = useRouter()
  const { company: c, totals: t, month, currentMonth } = data
  const current = month === currentMonth
  const initial = admin ? c.whatsappCapCents : c.whatsappBudgetCents
  const [budget, setBudget] = useState(initial == null ? '' : String(initial / 100))
  const [busy, setBusy] = useState(false)
  const [refreshing, start] = useTransition()
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  const pending = busy || refreshing
  const limit = budgetLimit(c.whatsappBudgetCents, c.whatsappCapCents)
  const amount = t.units + t.reserved
  const level = budgetLevel(limit, amount)
  const back = '/admin/consumo?month=' + month

  async function run(action: string, payload: Record<string, unknown> = {}) {
    if (pending) return
    setBusy(true)
    setFeedback(null)

    try {
      const response = await fetch('/api/billing', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, admin, tenantId: c.id, ...payload })
      })

      const body = await response.json()

      if (!response.ok) {
        setFeedback({ error: true, text: body.error || 'Revisa los datos e inténtalo de nuevo.' })

        return
      }

      if (body.result.url) {
        window.location.assign(body.result.url)

        return
      }

      setFeedback({ error: false, text: action === 'budget' ? 'Presupuesto actualizado.' : 'Estado actualizado.' })
      start(() => router.refresh())
    } catch {
      setFeedback({ error: true, text: 'No se pudo completar la consulta. Vuelve a intentarlo.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack
      spacing={5}
      sx={{
        minWidth: 0,
        overflowWrap: 'anywhere',
        '& .MuiButton-root': { overflowWrap: 'normal', textTransform: 'none' },
        '& .MuiAlert-action': { flexShrink: 0 },
        '& .MuiAlert-root': { flexWrap: 'wrap' },
        '& .MuiAlert-message': { flex: '1 1 150px' },
        '& .MuiButton-outlined, & .MuiButton-text': { color: 'text.primary' }
      }}
    >
      <PageHeading
        eyebrow={admin ? 'Superadministración' : c.name}
        title={admin ? c.name : 'Facturación y consumo'}
        description='La cuota de Magnus y los mensajes de WhatsApp se pagan por separado.'
        action={
          admin ? (
            <Button href={back} variant='outlined'>
              Todas las empresas
            </Button>
          ) : (
            <Stack spacing={2} direction={{ xs: 'column', sm: 'row' }}>
              <Button href='/settings/integrations/whatsapp' variant='outlined'>
                Configurar WhatsApp
              </Button>
              <Button href='#suscripcion' variant='contained'>
                Ver suscripción
              </Button>
            </Stack>
          )
        }
      />
      {checkout === 'success' && (
        <Alert severity='info'>
          Has vuelto de Stripe. La suscripción se actualiza al recibir la confirmación del pago. Puedes sincronizar el
          estado aquí.
        </Alert>
      )}
      {checkout === 'cancel' && <Alert severity='info'>Has salido del proceso de pago.</Alert>}
      {feedback && (
        <Alert
          sx={{ position: 'sticky', top: 80, zIndex: 10, boxShadow: 2 }}
          onClose={() => setFeedback(null)}
          severity={feedback.error ? 'error' : 'success'}
        >
          {feedback.text}
        </Alert>
      )}
      {pending && <LinearProgress aria-label='Actualizando facturación' />}
      <Card>
        <CardContent>
          <Stack spacing={4}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={3}
              justifyContent='space-between'
              alignItems={{ sm: 'center' }}
            >
              <Box>
                <Typography variant='overline' color='primary.main'>
                  Pago directo a Meta
                </Typography>
                <Typography variant='h5'>Consumo de WhatsApp</Typography>
              </Box>
              <TextField
                size='small'
                label='Mes en UTC'
                type='month'
                value={month}
                slotProps={{ htmlInput: { max: currentMonth, min: '2026-01' } }}
                onChange={e => {
                  const v = e.target.value

                  if (v && v <= currentMonth && v >= '2026-01')
                    start(() =>
                      router.push((admin ? '/admin/consumo/' + c.id : '/billing') + '?month=' + v, { scroll: false })
                    )
                }}
              />
            </Stack>
            <Box
              sx={{
                display: 'grid',
                gap: 3,
                gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', md: '1.5fr 1fr 1fr 1fr' },
                fontVariantNumeric: 'tabular-nums'
              }}
            >
              {[
                ['Coste estimado', dollars(t.units)],
                ['Entregados', t.delivered],
                ['Gratuitos', t.free],
                ['De pago', t.paid]
              ].map(([label, value]) => (
                <Box key={label}>
                  <Typography variant='body2' color='text.secondary'>
                    {label}
                  </Typography>
                  <Typography variant='h5' fontWeight={700}>
                    {value}
                  </Typography>
                </Box>
              ))}
            </Box>
            {!t.delivered && !t.pending && (
              <Typography variant='body2'>No hay entregas registradas en este mes.</Typography>
            )}
            {!!t.pending && (
              <Typography variant='body2'>
                {t.pending} pendientes de entrega · {dollars(t.reserved)} reservados
              </Typography>
            )}
            {!!t.unpriced && (
              <Alert severity='warning'>
                Hay {t.unpriced} mensajes sin precio confirmado. La estimación es parcial.
              </Alert>
            )}
            {current && (
              <>
                {limit !== null && (
                  <Stack spacing={2}>
                    <Typography variant='subtitle2'>Presupuesto efectivo · {dollars(limit * 100)} al mes</Typography>
                    <LinearProgress
                      sx={{ height: 8, borderRadius: 3 }}
                      variant='determinate'
                      color={level >= 100 ? 'error' : level >= 80 ? 'warning' : 'primary'}
                      value={limit === 0 ? 100 : Math.min(100, amount / limit)}
                      aria-label='Presupuesto utilizado'
                    />
                    {level > 0 && (
                      <Alert severity={level >= 100 ? 'error' : level >= 80 ? 'warning' : 'info'}>
                        {level >= 100
                          ? 'Límite alcanzado. Magnus restringe los nuevos envíos con coste previsto.'
                          : 'Has alcanzado el ' + level + ' % del presupuesto, incluidas las reservas.'}
                      </Alert>
                    )}
                  </Stack>
                )}
                <Box
                  component='form'
                  onSubmit={e => {
                    e.preventDefault()
                    void run('budget', { cents: budget === '' ? null : Math.round(Number(budget) * 100) })
                  }}
                >
                  <Stack spacing={2.5} direction={{ xs: 'column', sm: 'row' }} alignItems={{ sm: 'center' }}>
                    <TextField
                      type='number'
                      size='small'
                      sx={{ minWidth: 0, flex: 1 }}
                      label={admin ? 'Máximo de plataforma en USD' : 'Presupuesto mensual en USD'}
                      placeholder='Sin límite'
                      value={budget}
                      onChange={e => setBudget(e.target.value)}
                      slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: '0.01', min: 0, max: 1000000 } }}
                    />
                    <Button variant='contained' disabled={pending} type='submit'>
                      Guardar límite
                    </Button>
                  </Stack>
                  <Typography variant='body2' sx={{ mt: 2 }}>
                    Deja el campo vacío para quitar tu límite. Cero permite solo respuestas con coste previsto cero. Se
                    aplica el menor límite entre la empresa y la plataforma.
                  </Typography>
                  {admin && (
                    <Typography variant='body2'>
                      Presupuesto del cliente ·{' '}
                      {c.whatsappBudgetCents == null ? 'Sin límite' : dollars(c.whatsappBudgetCents * 100)}
                    </Typography>
                  )}
                  {!admin && c.whatsappCapCents !== null && (
                    <Typography variant='body2'>Máximo de plataforma · {dollars(c.whatsappCapCents * 100)}</Typography>
                  )}
                </Box>
              </>
            )}
            <Typography variant='body2' color='text.secondary'>
              Estimación con entregas registradas por Magnus y{' '}
              <a
                style={{ color: 'inherit', textDecoration: 'underline' }}
                target='_blank'
                rel='noopener noreferrer'
                href={metaRates}
              >
                tarifas base en USD de octubre de 2026
              </a>
              . Pueden variar los descuentos, los impuestos, la zona horaria y el uso externo. El límite controla los
              envíos desde Magnus. Consulta el importe final en Meta.
            </Typography>
          </Stack>
        </CardContent>
      </Card>
      <UsageDetails data={data} />
      <Numbers data={data} run={run} busy={pending} admin={admin} />
      <Subscription data={data} run={run} busy={pending} admin={admin} owner={owner} />
    </Stack>
  )
}
