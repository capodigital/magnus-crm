import Accordion from '@mui/material/Accordion'
import Alert from '@mui/material/Alert'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Box from '@mui/material/Box'

import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

import Button from '@components/crm/LinkButton'

import PageHeading from '@components/crm/PageHeading'
import WhatsappEmbeddedSignupPanel from '@components/crm/WhatsappEmbeddedSignupPanel'
import WhatsappPhoneNumberPanel from '@components/crm/WhatsappPhoneNumberPanel'
import WhatsappTemplatesPanel from '@components/crm/WhatsappTemplatesPanel'

import { requireTenantAccess } from '@/lib/app-context'
import { getWorkspaceWhatsappConnection } from '@/lib/crm/workspace-query'
import { getTenantWhatsappTemplates } from '@/lib/whatsapp/template-service'
import { hasValidMetaEncryptionKey } from '@/lib/whatsapp/token-vault'

export default async function WhatsappIntegrationPage() {
  const context = await requireTenantAccess()
  const workspace = context.tenant ?? context.memberships[0]?.tenant ?? null

  const role = (context.membership ?? context.memberships[0])?.role
  const canManage = role === 'OWNER' || role === 'ADMIN'

  const [phoneNumber, templates] = await Promise.all([
    workspace ? getWorkspaceWhatsappConnection(workspace.id) : null,
    workspace && canManage ? getTenantWhatsappTemplates(workspace.id) : []
  ])

  const configured = Boolean(
    process.env.META_APP_ID?.trim() &&
      process.env.NEXT_PUBLIC_META_APP_ID?.trim() &&
      process.env.NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID?.trim() &&
      process.env.META_APP_SECRET?.trim() &&
      hasValidMetaEncryptionKey()
  )

  const step = !phoneNumber
    ? 0
    : phoneNumber.connectionSource === 'EMBEDDED_SIGNUP' && phoneNumber.registrationStatus !== 'REGISTERED'
      ? 1
      : 2

  return (
    <Stack spacing={5}>
      <PageHeading
        title='WhatsApp Business'
        description={
          phoneNumber?.pausedAt
            ? 'El envío y la recepción de mensajes están en pausa.'
            : step === 2
              ? 'Atiende a tus clientes desde la bandeja de conversaciones.'
              : 'Vincula el número de tu empresa para atender mensajes desde Magnus.'
        }
        action={
          step === 2 && !phoneNumber?.pausedAt ? (
            <Button href='/inbox' variant='contained' startIcon={<i className='tabler-messages' aria-hidden />}>
              Abrir conversaciones
            </Button>
          ) : undefined
        }
      />
      {canManage && (
        <Alert severity='info' action={<Button href='/billing'>Ver consumo</Button>}>
          Meta cobra los mensajes directamente a tu empresa. Vincula tu propio método de pago en WhatsApp Business.
        </Alert>
      )}
      {phoneNumber?.pausedAt ? (
        <Alert severity='warning'>
          Contacta con el administrador de Magnus para reactivar WhatsApp. Los mensajes que lleguen durante la pausa no
          se importarán.
        </Alert>
      ) : !canManage ? (
        <Alert severity='info'>
          Solo el propietario o un administrador de tu empresa puede gestionar el número y las plantillas.
        </Alert>
      ) : (
        <>
          {step !== 2 && (
            <Box
              component='ol'
              aria-label='Pasos de conexión'
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3,minmax(0,1fr))',
                gap: 3,
                listStyle: 'none',
                m: 0,
                p: 0
              }}
            >
              {['Conectar', 'Registrar', 'Plantillas'].map((label, index) => (
                <Stack
                  key={label}
                  component='li'
                  direction={{ xs: 'column', sm: 'row' }}
                  spacing={2}
                  alignItems='center'
                  aria-current={index === step ? 'step' : undefined}
                  sx={{
                    p: { xs: 1.5, sm: 3 },
                    border: '1px solid',
                    borderColor: index === step ? 'primary.main' : 'divider',
                    borderRadius: 2,
                    bgcolor: 'background.paper'
                  }}
                >
                  <Box
                    sx={{
                      display: 'grid',
                      placeItems: 'center',
                      width: 30,
                      height: 30,
                      flexShrink: 0,
                      borderRadius: '50%',
                      bgcolor: index <= step ? 'primary.lighterOpacity' : 'action.hover',
                      color: index <= step ? 'primary.main' : 'text.secondary',
                      fontWeight: 600
                    }}
                  >
                    {index < step ? <i className='tabler-check' aria-hidden='true' /> : index + 1}
                  </Box>
                  <Typography variant='body2' sx={{ fontWeight: 600, fontSize: { xs: '0.79rem', sm: '0.875rem' } }}>
                    {label}
                  </Typography>
                </Stack>
              ))}
            </Box>
          )}
          <WhatsappEmbeddedSignupPanel
            workspaceName={workspace?.name ?? null}
            isConfigured={configured}
            initialPhoneNumber={phoneNumber}
          />
          {step === 2 && (
            <WhatsappTemplatesPanel workspaceName={workspace?.name ?? null} initialTemplates={templates} />
          )}
          <Accordion
            disableGutters
            sx={{ border: '1px solid', borderColor: 'divider', boxShadow: 'none', '&:before': { display: 'none' } }}
          >
            <AccordionSummary
              expandIcon={<i className='tabler-chevron-down' />}
              id='manual-whatsapp-header'
              aria-controls='manual-whatsapp-content'
            >
              <Stack spacing={0.5}>
                <Typography sx={{ fontWeight: 600 }}>Configuración manual avanzada</Typography>
                <Typography variant='body2' color='text.secondary'>
                  Vincular una cuenta existente mediante sus identificadores de Meta.
                </Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails id='manual-whatsapp-content'>
              <WhatsappPhoneNumberPanel workspaceName={workspace?.name ?? null} initialPhoneNumber={phoneNumber} />
            </AccordionDetails>
          </Accordion>
        </>
      )}
    </Stack>
  )
}
