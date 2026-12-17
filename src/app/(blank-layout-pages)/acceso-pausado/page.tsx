'use client'

import { signOut } from 'next-auth/react'

import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

export default function PausedAccessPage() {
  return (
    <Stack
      alignItems='center'
      justifyContent='center'
      spacing={4}
      sx={{ minHeight: '100dvh', p: 6, textAlign: 'center' }}
    >
      <Typography variant='h4'>Acceso no disponible</Typography>
      <Typography>Contacta con el administrador para revisar el estado de tu cuenta o empresa.</Typography>
      <Button variant='contained' onClick={() => void signOut({ callbackUrl: '/login' })}>
        Cerrar sesión
      </Button>
    </Stack>
  )
}
