'use client'

import Link from 'next/link'

import Box from '@mui/material/Box'
import Button from '@mui/material/Button'

export default function CrmShortcuts({ canWrite, canMarket }: { canWrite: boolean; canMarket: boolean }) {
  const shortcuts = [
    canWrite ? ['/leads?create=1', 'Nuevo lead', 'tabler-user-plus'] : ['/leads', 'Ver leads', 'tabler-user-search'],
    ['/pipeline', 'Ver pipeline', 'tabler-layout-kanban'],
    ['/activities', 'Interacciones', 'tabler-timeline'],
    canMarket ? ['/campaigns', 'Campañas', 'tabler-speakerphone'] : ['/inbox', 'Conversaciones', 'tabler-messages']
  ]

  return (
    <Box
      component='nav'
      aria-label='Acciones rápidas'
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', sm: 'repeat(4,minmax(0,1fr))' }
      }}
    >
      {shortcuts.map(([href, label, icon]) => (
        <Button
          key={href}
          component={Link}
          href={href}
          variant='outlined'
          startIcon={<i className={icon} aria-hidden />}
          sx={{
            px: 1,
            fontSize: { xs: '0.82rem', md: '0.9rem' },
            '& .MuiButton-startIcon': { display: { xs: 'none', sm: 'inline-flex' } }
          }}
        >
          {label}
        </Button>
      ))}
    </Box>
  )
}
