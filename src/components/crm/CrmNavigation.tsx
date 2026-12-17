'use client'

import { useEffect, useRef } from 'react'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import Box from '@mui/material/Box'
import Button from '@mui/material/Button'

const sections = [
  ['/contacts', 'Clientes', 'tabler-address-book'],
  ['/leads', 'Leads', 'tabler-user-search'],
  ['/opportunities', 'Oportunidades', 'tabler-target-arrow'],
  ['/pipeline', 'Etapas', 'tabler-layout-kanban'],
  ['/activities', 'Interacciones', 'tabler-timeline'],
  ['/inbox', 'Chats', 'tabler-messages'],
  ['/campaigns', 'Campañas', 'tabler-speakerphone'],
  ['/automations', 'Automatizaciones', 'tabler-bolt']
]

export default function CrmNavigation() {
  const pathname = usePathname()

  const bar = useRef<HTMLElement>(null)

  useEffect(() => {
    const nav = bar.current
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]')

    if (nav && active) nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2
  }, [pathname])

  if (!sections.some(([href]) => pathname.startsWith(href))) return null

  return (
    <Box
      ref={bar}
      component='nav'
      aria-label='Secciones del CRM'
      sx={{
        display: { xs: 'none', sm: 'flex', lg: 'none' },
        position: 'relative',
        overflowX: 'auto',
        gap: 1,
        mb: 3,
        p: 1,
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' }
      }}
    >
      {sections.map(([href, label, icon]) => {
        const active = pathname.startsWith(href)

        return (
          <Button
            key={href}
            component={Link}
            href={href}
            size='small'
            variant={active ? 'contained' : 'text'}
            sx={{ flexShrink: 0, whiteSpace: 'nowrap', px: 2.5 }}
            color={active ? 'primary' : 'secondary'}
            aria-current={active ? 'page' : undefined}
            startIcon={<i className={icon} aria-hidden='true' />}
          >
            {label}
          </Button>
        )
      })}
    </Box>
  )
}
