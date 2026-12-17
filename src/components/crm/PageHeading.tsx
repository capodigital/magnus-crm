import type { ReactNode } from 'react'

import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'

type Props = { eyebrow?: string; title: string; description: string; action?: ReactNode }

export default function PageHeading({ eyebrow, title, description, action }: Props) {
  return (
    <Stack direction={{ xs: 'column', md: 'row' }} justifyContent='space-between' spacing={3}>
      <Stack spacing={1} sx={{ minWidth: 0 }}>
        {eyebrow ? (
          <Typography
            variant='overline'
            color='primary.main'
            sx={{ fontWeight: 700, lineHeight: 1.4, overflowWrap: 'anywhere' }}
          >
            {eyebrow}
          </Typography>
        ) : null}
        <Typography
          component='h1'
          variant='h4'
          sx={{
            fontWeight: 700,
            letterSpacing: '-0.6px',
            fontSize: { xs: '1.45rem', sm: '1.75rem' },
            overflowWrap: 'anywhere'
          }}
        >
          {title}
        </Typography>
        <Typography color='text.secondary' sx={{ maxWidth: 630, overflowWrap: 'anywhere' }}>
          {description}
        </Typography>
      </Stack>
      {action ? <Stack sx={{ alignSelf: { xs: 'stretch', md: 'center' }, flexShrink: 0 }}>{action}</Stack> : null}
    </Stack>
  )
}
