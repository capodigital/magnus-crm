import Link from 'next/link'

import Chip from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'

import EmptyState from './EmptyState'

import type { WorkspaceLead } from '@/lib/crm/workspace-query'

export const leadStatusLabels: Record<string, string> = {
  OPEN: 'Abiertas',
  WON: 'Ganadas',
  LOST: 'Perdidas',
  ARCHIVED: 'Archivadas'
}
const statusColors = { OPEN: 'info', WON: 'success', LOST: 'error', ARCHIVED: 'default' } as const
const statusLabels = { OPEN: 'Abierta', WON: 'Ganada', LOST: 'Perdida', ARCHIVED: 'Archivada' }

const sourceLabels: Record<string, string> = {
  WHATSAPP: 'WhatsApp',
  MANUAL: 'Manual',
  IMPORT: 'Importación',
  API: 'API'
}

export default function LeadsTable({ leads }: { leads: WorkspaceLead[] }) {
  if (!leads.length)
    return (
      <EmptyState
        icon='tabler-target-arrow'
        title='Aún no hay oportunidades'
        description='Las oportunidades de tu equipo aparecerán aquí con su contacto, responsable y etapa comercial.'
      />
    )

  return (
    <TableContainer sx={{ containerType: 'inline-size' }}>
      <Table
        aria-label='Oportunidades comerciales'
        sx={{
          '& .MuiTableCell-root': { px: 3, overflowWrap: 'anywhere' },
          '@container (max-width: 650px)': {
            '&, & tbody': { display: 'block' },
            '& thead': { display: 'none' },
            '& tbody tr': {
              display: 'grid',
              gridTemplateColumns: 'minmax(0,1fr) auto',
              gap: 1,
              p: 4,
              borderBottom: '1px solid',
              borderColor: 'divider'
            },
            '& tbody tr:last-child': { borderBottom: 0 },
            '& tbody td.MuiTableCell-root': {
              display: 'block',
              p: 0,
              border: 0,
              gridColumn: '1/-1',
              fontSize: '0.84rem'
            },
            '& tbody td.MuiTableCell-root:first-child': { gridColumn: 1, mb: 1 },
            '& tbody td.MuiTableCell-root:last-child': { gridColumn: 2, gridRow: 1 },
            '& td[data-label]::before': { content: 'attr(data-label)', fontWeight: 600, marginInlineEnd: 1.5 }
          }
        }}
      >
        <TableHead>
          <TableRow>
            {['Oportunidad / Contacto', 'Etapa', 'Responsable', 'Origen', 'Estado'].map(label => (
              <TableCell key={label}>{label}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {leads.map(lead => (
            <TableRow key={lead.id} hover>
              <TableCell>
                <Stack spacing={0.5}>
                  <Typography variant='body2' sx={{ fontWeight: 600 }}>
                    {lead.title ?? lead.contact.fullName ?? lead.contact.firstName ?? 'Sin título'}
                  </Typography>
                  <Link href={`/contacts/${lead.contactId}`}>
                    <Typography variant='caption' color='primary'>
                      {lead.contact.fullName ?? lead.contact.email ?? lead.contact.phoneE164 ?? 'Contacto sin nombre'}
                    </Typography>
                  </Link>
                </Stack>
              </TableCell>
              <TableCell data-label='Etapa'>{lead.stage?.name ?? 'Sin etapa'}</TableCell>
              <TableCell data-label='Responsable'>{lead.ownerUser?.name ?? 'Sin asignar'}</TableCell>
              <TableCell data-label='Origen'>{sourceLabels[lead.sourceChannel] ?? lead.sourceChannel}</TableCell>
              <TableCell>
                <Chip
                  size='small'
                  variant='outlined'
                  color={statusColors[lead.status]}
                  label={statusLabels[lead.status]}
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}
