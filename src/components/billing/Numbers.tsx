import { Alert, Box, Button, Card, CardContent, Chip, LinearProgress, Stack, Typography } from '@mui/material'

import { formatDay, phoneLabels } from '@/lib/admin/contracts'
import { dollars, metaPayments, metaVerification } from '@/lib/billing/plans'
import type { Report } from '@/lib/billing/report'
import type { Run } from './Subscription'

export default function Numbers({ data, run, busy, admin }: { data: Report; run: Run; busy: boolean; admin: boolean }) {
  return (
    <Card>
      <CardContent>
        <Stack spacing={4} sx={{ overflowWrap: 'anywhere' }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent='space-between' spacing={2}>
            <Box>
              <Typography variant='h6'>Números y pagos de Meta</Typography>
              <Typography variant='body2'>
                La empresa titular paga a Meta. El estado de la conexión corresponde a la última consulta.
              </Typography>
            </Box>
            {!admin && (
              <Button
                href={metaPayments}
                target='_blank'
                rel='noopener noreferrer'
                variant='outlined'
                sx={{ flexShrink: 0 }}
              >
                Abrir pagos de Meta
              </Button>
            )}
          </Stack>
          {!data.phones.length && (
            <Alert severity='info' action={!admin && <Button href='/settings/integrations/whatsapp'>Conectar</Button>}>
              Aún no hay números vinculados.
            </Alert>
          )}
          {data.phones.map(p => (
            <Stack key={p.id} spacing={2} sx={{ borderTop: 1, borderColor: 'divider', pt: 4 }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent='space-between' spacing={2}>
                <Box>
                  <Typography variant='h6'>{p.label}</Typography>
                  <Typography variant='body2'>
                    {p.delivered} entregados · {dollars(p.units)} estimados
                  </Typography>
                </Box>
                <Button
                  disabled={busy || !!p.pausedAt}
                  onClick={() => run('health', { phoneId: p.id })}
                  startIcon={<i className='tabler-refresh' />}
                >
                  Consultar Meta
                </Button>
              </Stack>
              <Stack spacing={1}>
                <Typography variant='body2'>
                  Servicio · {Math.max(0, 1000 - p.serviceUsed)} de 1.000 respuestas gratuitas disponibles según Magnus
                </Typography>
                <LinearProgress
                  variant='determinate'
                  value={Math.min(100, p.serviceUsed / 10)}
                  aria-label='Cupo mensual de servicio utilizado'
                />
              </Stack>
              <Stack direction='row' flexWrap='wrap' useFlexGap spacing={2}>
                <Chip size='small' label={p.pausedAt ? 'Pausada' : phoneLabels[p.registrationStatus]} />
                <Chip
                  size='small'
                  label={
                    p.paymentIssue
                      ? 'Revisar pago'
                      : p.paymentIssue === false
                        ? 'Sin alertas de pago'
                        : 'Pago sin confirmar'
                  }
                  color={p.paymentIssue ? 'error' : 'default'}
                />
                <Chip
                  size='small'
                  label={
                    p.businessVerification === 'verified'
                      ? 'Empresa verificada'
                      : p.businessVerification
                        ? 'Verificación pendiente'
                        : 'Verificación sin consultar'
                  }
                  color={p.businessVerification === 'verified' ? 'success' : 'default'}
                />
                {p.healthCheckedAt && (
                  <Typography variant='caption'>Consulta · {formatDay(p.healthCheckedAt)}</Typography>
                )}
              </Stack>
              {p.paymentIssue ? (
                <Alert severity='error'>
                  Meta informa de un problema con el método de pago. La empresa debe revisarlo en la cuenta de WhatsApp
                  Business para iniciar conversaciones.
                </Alert>
              ) : p.metaSendState && p.metaSendState !== 'AVAILABLE' ? (
                <Alert severity='warning'>
                  Meta informa de restricciones de envío. Revisa la cuenta de WhatsApp Business.
                </Alert>
              ) : null}
              {p.businessVerification && p.businessVerification !== 'verified' && (
                <Alert
                  severity='warning'
                  action={
                    !admin && (
                      <Button
                        sx={{ whiteSpace: 'nowrap' }}
                        href={metaVerification}
                        rel='noopener noreferrer'
                        target='_blank'
                      >
                        Verificar
                      </Button>
                    )
                  }
                >
                  La empresa aún no ha completado la verificación de Meta.
                </Alert>
              )}
            </Stack>
          ))}
        </Stack>
      </CardContent>
    </Card>
  )
}
