import { Alert, Box, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material'

import { formatDay, subscriptionLabels } from '@/lib/admin/contracts'
import { codes, fits, plans } from '@/lib/billing/plans'
import type { Report } from '@/lib/billing/report'

export type Run = (action: string, payload?: Record<string, unknown>) => void

export default function Subscription({
  data,
  owner,
  admin,
  busy,
  run
}: {
  data: Report
  owner: boolean
  admin: boolean
  busy: boolean
  run: Run
}) {
  const { company: c, phones, code, ready, hasStripe } = data

  const manualActive =
    !c.stripeStatus &&
    c.subscriptionStatus === 'ACTIVE' &&
    (!c.subscriptionEndsOn || c.subscriptionEndsOn.slice(0, 10) >= new Date().toISOString().slice(0, 10))

  const active = manualActive || (c.stripeStatus && !['canceled', 'incomplete_expired'].includes(c.stripeStatus))
  const users = c._count.memberships
  const exempt = c.billingMode === 'META_ONLY'
  const plan = code ? plans[code] : null
  const end = c.stripeRenewsAt ?? c.subscriptionEndsOn

  return (
    <Card id='suscripcion' sx={{ scrollMarginTop: 96 }}>
      <CardContent>
        <Stack spacing={4}>
          <Stack
            spacing={3}
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent='space-between'
            alignItems={{ sm: 'center' }}
          >
            <Box>
              <Typography variant='overline' color='primary.main'>
                Suscripción de Magnus CRM
              </Typography>
              <Stack direction='row' spacing={2} alignItems='center' flexWrap='wrap' useFlexGap>
                <Typography variant='h5'>
                  {exempt ? 'Cuota exenta' : (plan?.name ?? c.planCode ?? 'Elige tu plan')}
                </Typography>
                {c.subscriptionStatus && (
                  <Chip
                    size='small'
                    color={c.subscriptionStatus === 'ACTIVE' ? 'success' : 'default'}
                    label={subscriptionLabels[c.subscriptionStatus]}
                  />
                )}
              </Stack>
              <Typography variant='body2'>
                {users}
                {plan ? ' de ' + plan.users : ''} usuarios · {phones.length}
                {plan ? ' de ' + plan.phones : ''} números
              </Typography>
              {end && (
                <Typography variant='body2'>
                  {c.stripeCancelAtEnd || !active || manualActive || c.subscriptionStatus !== 'ACTIVE'
                    ? 'Fin del período'
                    : 'Próxima renovación'}{' '}
                  · {formatDay(end)}
                </Typography>
              )}
            </Box>
            {hasStripe && (
              <Stack spacing={2}>
                {owner && data.portalReady && (
                  <Button variant='contained' disabled={busy} onClick={() => run('portal')}>
                    Gestionar plan, pagos y facturas
                  </Button>
                )}
                <Button variant='outlined' disabled={busy} onClick={() => run('sync')}>
                  Sincronizar con Stripe
                </Button>
                {admin && (
                  <Typography variant='caption'>
                    Stripe · {c.stripeStatus ?? 'Sin suscripción'} · {formatDay(c.stripeSyncedAt)}
                  </Typography>
                )}
              </Stack>
            )}
          </Stack>
          {manualActive && !exempt && (
            <Alert severity='info'>
              Tu empresa ya tiene un plan gestionado por Magnus. Contacta con soporte para cambiarlo.
            </Alert>
          )}
          {c.subscriptionStatus === 'PAUSED' && (
            <Alert severity='warning'>
              Suscripción en pausa. Revisa el estado del pago con el propietario de la empresa.
            </Alert>
          )}
          {code && !fits(code, users, phones.length) && (
            <Alert severity='warning'>
              La empresa supera los límites de su plan. Ajusta los accesos o amplía la suscripción para reanudar los
              envíos.
            </Alert>
          )}
          {!exempt && !admin && (
            <>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'repeat(3,minmax(0,1fr))' }, gap: 3 }}>
                {codes.map(key => {
                  const p = plans[key]
                  const allowed = fits(key, users, phones.length)
                  const selected = code === key && c.subscriptionStatus === 'ACTIVE'

                  return (
                    <Stack
                      key={key}
                      spacing={2}
                      sx={{ border: 1, borderColor: selected ? 'primary.main' : 'divider', borderRadius: 1.5, p: 4 }}
                    >
                      <Typography variant='h6'>{p.name}</Typography>
                      <Box>
                        <Typography variant='h4'>
                          {p.usd} USD{' '}
                          <Typography component='span' variant='body2'>
                            / mes
                          </Typography>
                        </Typography>
                        <Typography variant='body2' color='text.primary'>
                          Más impuestos aplicables
                        </Typography>
                      </Box>
                      <Typography variant='body2'>
                        {p.users} usuarios · {p.phones} {p.phones === 1 ? 'número' : 'números'} de WhatsApp
                      </Typography>
                      <Typography variant='body2'>
                        {p.advanced
                          ? 'Automatizaciones por etapa e informes detallados'
                          : 'Automatizaciones de bienvenida e informe básico'}
                      </Typography>
                      <Box sx={{ flex: 1 }} />
                      {owner && !active && ready && (
                        <Button
                          disabled={busy || !allowed}
                          variant={key === 'BUSINESS' ? 'contained' : 'outlined'}
                          onClick={() => run('checkout', { plan: key })}
                        >
                          {allowed ? 'Contratar ' + p.name : 'Capacidad insuficiente'}
                        </Button>
                      )}
                    </Stack>
                  )
                })}
              </Box>
              <Typography variant='body2'>
                Todos los planes incluyen la bandeja compartida y se renuevan cada mes. Stripe muestra el total antes de
                pagar. Meta factura los mensajes de WhatsApp directamente a tu empresa.
              </Typography>
              {!ready ? (
                <Alert severity='info'>
                  El pago online aún no está habilitado. Los planes se muestran como referencia.
                </Alert>
              ) : (
                !owner && (
                  <Alert severity='info'>El propietario de tu empresa gestiona el pago y las facturas en Stripe.</Alert>
                )
              )}
            </>
          )}
        </Stack>
      </CardContent>
    </Card>
  )
}
