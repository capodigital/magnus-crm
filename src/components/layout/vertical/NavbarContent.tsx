'use client'

// Third-party Imports
import classnames from 'classnames'

// Component Imports
import NavToggle from './NavToggle'
import ModeDropdown from '@components/layout/shared/ModeDropdown'
import UserDropdown from '@components/layout/shared/UserDropdown'
import WorkspaceHeader from '@components/layout/shared/WorkspaceHeader'
import PlatformSwitch from '@components/admin/PlatformSwitch'

// Util Imports
import { verticalLayoutClasses } from '@layouts/utils/layoutClasses'

const NavbarContent = () => {
  return (
    <div
      className={classnames(
        verticalLayoutClasses.navbarContent,
        'flex items-center justify-between gap-1 sm:gap-4 is-full'
      )}
    >
      <div className='flex items-center gap-1 sm:gap-4 min-is-0 overflow-hidden'>
        <NavToggle />
        <WorkspaceHeader />
      </div>
      <div className='flex items-center shrink-0'>
        <PlatformSwitch />
        <ModeDropdown />
        <UserDropdown />
      </div>
    </div>
  )
}

export default NavbarContent
