import { useState } from 'react'

import {
  Button,
  Card,
  CardContent,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography
} from '@mui/material'

import type { Report } from '@/lib/billing/report'
import { dollars } from '@/lib/billing/plans'

const labels: Record<string, string> = {
  SERVICE: 'Servicio',
  MARKETING: 'Marketing',
  UTILITY: 'Utilidad',
  AUTHENTICATION: 'Autenticación',
  AUTHENTICATION_INTERNATIONAL: 'Autenticación internacional',
  UNKNOWN: 'Sin clasificar',
  PAID: 'De pago',
  FREE_ENTRY: 'Entrada gratuita',
  FREE: 'Gratis',
  PENDING: 'Pendiente'
}

const markets = new Intl.DisplayNames(['es'], { type: 'region' })

const market = (code: string) =>
  code === 'NA'
    ? 'EE. UU. y Canadá'
    : code === 'OTH'
      ? 'Otros'
      : /^[A-Z]{2}$/.test(code)
        ? (markets.of(code) ?? code)
        : 'Sin identificar'

function exportRows(data: Report) {
  const header = ['Mes UTC', 'Número', 'Destino', 'Categoría', 'Tarifa', 'Mensajes', 'Estimación USD', 'Sin precio']

  const rows = data.details.map(r => [
    data.month,
    r.phone,
    market(r.market),
    labels[r.category] ?? r.category,
    labels[r.pricing],
    r.total,
    r.units === null ? '' : r.units / 10000,
    r.unpriced
  ])

  const cell = (v: unknown) =>
    '"' +
    String(v)
      .replace(/^[\s]*[+=@-]/, "'$&")
      .replaceAll('"', '""') +
    '"'

  const csv = [header, ...rows].map(row => row.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')

  link.href = url
  link.download = 'whatsapp-' + data.month + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function UsageDetails({ data }: { data: Report }) {
  const [detail, setDetail] = useState(false)

  if (!data.categories.length) return null
  const full = data.detailed && detail

  const headers = full
    ? ['Número', 'Destino', 'Categoría', 'Tarifa', 'Mensajes', 'Estimación']
    : ['Categoría', 'Entregados', 'Gratis', 'De pago', 'Estimación']

  const rows = full
    ? data.details.map(r => [
        r.phone,
        market(r.market),
        labels[r.category] ?? r.category,
        labels[r.pricing],
        r.total,
        r.units === null ? 'Sin precio' : dollars(r.units)
      ])
    : data.categories.map(c => [labels[c.category] ?? c.category, c.delivered, c.free, c.paid, dollars(c.units)])

  return (
    <Card>
      <CardContent>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          alignItems={{ sm: 'center' }}
          justifyContent='space-between'
        >
          <Typography variant='h6'>Desglose mensual</Typography>
          {data.detailed && (
            <Stack direction='row' spacing={2}>
              <Button onClick={() => setDetail(!detail)}>{detail ? 'Ver resumen' : 'Ver destinos'}</Button>
              <Button variant='outlined' onClick={() => exportRows(data)}>
                Exportar CSV
              </Button>
            </Stack>
          )}
        </Stack>
        <TableContainer sx={{ mt: 2 }}>
          <Table
            size='small'
            aria-label='Consumo mensual por tipo de mensaje'
            sx={{
              '& th': { whiteSpace: 'nowrap' },
              '@media(max-width:899px)': {
                '&, tbody, tr': { display: 'block' },
                thead: { display: 'none' },
                tr: { borderTop: 1, borderColor: 'divider', py: 1 },
                td: {
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: 2,
                  px: 0,
                  py: 1,
                  border: 0,
                  whiteSpace: 'normal',
                  fontSize: 14
                },
                'td::before': { content: 'attr(data-label)', color: 'text.secondary', flexShrink: 0 }
              }
            }}
          >
            <TableHead>
              <TableRow>
                {headers.map(h => (
                  <TableCell key={h}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r, i) => (
                <TableRow key={i}>
                  {r.map((v, j) => (
                    <TableCell
                      key={j}
                      data-label={headers[j]}
                      sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
                    >
                      {v}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </CardContent>
    </Card>
  )
}
