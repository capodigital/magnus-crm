import Button from '@mui/material/Button'

import BillingNotice from '@components/billing/BillingNotice'

// Type Imports
import type { ChildrenType } from '@core/types'

// Layout Imports
import LayoutWrapper from '@layouts/LayoutWrapper'
import VerticalLayout from '@layouts/VerticalLayout'
import HorizontalLayout from '@layouts/HorizontalLayout'

// Component Imports
import Providers from '@components/Providers'
import WorkspaceIdentity from '@components/crm/WorkspaceIdentity'
import CrmNavigation from '@components/crm/CrmNavigation'
import Navigation from '@components/layout/vertical/Navigation'
import Header from '@components/layout/horizontal/Header'
import Navbar from '@components/layout/vertical/Navbar'
import VerticalFooter from '@components/layout/vertical/Footer'
import HorizontalFooter from '@components/layout/horizontal/Footer'
import ScrollToTop from '@core/components/scroll-to-top'

// App Context Imports
import { requireTenantAccess } from '@/lib/app-context'

// Util Imports
import { getMode, getSystemMode } from '@core/utils/serverHelpers'

const Layout = async (props: ChildrenType) => {
  const { children } = props

  // Type guard to ensure lang is a valid Locale

  // Vars
  const direction = 'ltr'
  const mode = await getMode()
  const systemMode = await getSystemMode()

  const context = await requireTenantAccess()
  const workspace = context.tenant ?? context.memberships[0]?.tenant
  const membership = context.membership ?? context.memberships[0]

  const notice =
    membership && ['OWNER', 'ADMIN'].includes(membership.role) ? <BillingNotice tenantId={membership.tenantId} /> : null

  return (
    <Providers direction={direction}>
      <WorkspaceIdentity
        value={{
          canAdministerPlatform: context.requestTenant.isPlatformHost && context.session.user.role === 'SUPER_ADMIN',
          workspaces: context.memberships.map(({ id, tenant }) => ({ id, name: tenant.name })),
          workspaceName: workspace?.name ?? null,
          userName: context.session.user.name ?? null,
          userEmail: context.session.user.email ?? null,
          userImage: context.session.user.image ?? null
        }}
      >
        <LayoutWrapper
          systemMode={systemMode}
          verticalLayout={
            <VerticalLayout navigation={<Navigation mode={mode} />} navbar={<Navbar />} footer={<VerticalFooter />}>
              <CrmNavigation />
              {notice}
              {children}
            </VerticalLayout>
          }
          horizontalLayout={
            <HorizontalLayout header={<Header />} footer={<HorizontalFooter />}>
              <CrmNavigation />
              {notice}
              {children}
            </HorizontalLayout>
          }
        />
        <ScrollToTop className='mui-fixed'>
          <Button
            variant='contained'
            className='is-10 bs-10 rounded-full p-0 min-is-0 flex items-center justify-center'
          >
            <i className='tabler-arrow-up' />
          </Button>
        </ScrollToTop>
      </WorkspaceIdentity>
    </Providers>
  )
}

export default Layout
