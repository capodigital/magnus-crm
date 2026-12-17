import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import { publicSite } from '@/configs/publicSite'
import PageHeading from '@components/crm/PageHeading'

import { formatDay, subscriptionLabels } from '@/lib/admin/contracts'
import { requireTenantAccess } from '@/lib/app-context'
import { getWorkspacePlan } from '@/lib/crm/workspace-query'

export default async function BillingPage() {
  const context = await requireTenantAccess()
  const workspace = context.tenant ?? context.memberships[0]?.tenant
  const plan = workspace ? await getWorkspacePlan(workspace.id) : null

  const status = plan?.subscriptionStatus

  const color =
    status === 'ACTIVE' ? 'success' : status === 'TRIAL' ? 'info' : status === 'PAUSED' ? 'warning' : 'default'

  return (
    <Stack spacing={5}>
      <PageHeading title='Facturación' description='Consulta el plan y el estado de la suscripción de tu empresa.' />
      <Card>
        <CardContent sx={{ p: 5 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={3}
            alignItems={{ sm: 'center' }}
            justifyContent='space-between'
          >
            <Stack spacing={2} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography variant='overline' color='primary.main' fontWeight={700}>
                {workspace?.name ?? 'Tu empresa'}
              </Typography>
              <Typography variant='h4' component='h2'>
                {plan?.planCode ? 'Plan ' + plan.planCode : 'Sin plan asignado'}
              </Typography>
              {status && (
                <Chip
                  label={subscriptionLabels[status]}
                  color={color}
                  variant='tonal'
                  sx={{ alignSelf: 'flex-start' }}
                />
              )}
              <Typography variant='body2' color='text.secondary'>
                {plan?.subscriptionEndsOn
                  ? 'Fin del período · ' + formatDay(plan.subscriptionEndsOn.toISOString())
                  : !plan?.planCode
                    ? 'Escríbenos para elegir el plan que mejor se adapte a tu equipo.'
                    : 'Para consultar tu fecha de renovación, contacta con nuestro equipo.'}
              </Typography>
            </Stack>
            <Button
              href={`mailto:${publicSite.contactEmail}?subject=Consulta%20sobre%20mi%20plan%20de%20Magnus%20CRM`}
              variant='contained'
              startIcon={<i className='tabler-mail' aria-hidden />}
              sx={{ flexShrink: 0 }}
            >
              Consultar mi plan
            </Button>
          </Stack>
        </CardContent>
      </Card>
      <Card>
        <CardContent sx={{ p: 5 }}>
          <Stack spacing={2}>
            <Typography variant='h6' component='h2'>
              Facturas y comprobantes
            </Typography>
            <Typography variant='body2' color='text.secondary'>
              Para solicitar una factura, indica el nombre de tu empresa y el período que necesitas.
            </Typography>
            <Button
              href={`mailto:${publicSite.contactEmail}?subject=Solicitud%20de%20factura%20de%20Magnus%20CRM`}
              variant='outlined'
              sx={{ alignSelf: { xs: 'stretch', sm: 'flex-start' } }}
            >
              Solicitar por correo
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  )
}
