'use client'

import Button from '@components/crm/LinkButton'
import { useWorkspaceIdentity } from '@components/crm/WorkspaceIdentity'

export default function PlatformSwitch({ adminView = false }: { adminView?: boolean }) {
  const { canAdministerPlatform } = useWorkspaceIdentity()

  if (!adminView && !canAdministerPlatform) return null

  return (
    <Button
      href={adminView ? '/home' : '/admin'}
      prefetch={false}
      variant='outlined'
      size='small'
      startIcon={<i className={adminView ? 'tabler-layout-dashboard' : 'tabler-shield-cog'} aria-hidden />}
      aria-label={adminView ? 'Vista de cliente' : 'Administración'}
      sx={{
        whiteSpace: 'nowrap',
        mr: adminView ? 0 : { xs: 0, sm: 2 },
        '& .MuiButton-startIcon': { display: { xs: 'none', sm: 'inline-flex' } }
      }}
    >
      {adminView ? 'Vista de cliente' : 'Administración'}
    </Button>
  )
}
