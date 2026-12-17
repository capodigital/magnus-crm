'use client'

import { useEffect, useState } from 'react'

import { useRouter } from 'next/navigation'
import Link from 'next/link'

import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import Chip from '@mui/material/Chip'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'

import InboxComposer from '@/components/crm/InboxComposer'
import InboxMessageList from '@/components/crm/InboxMessageList'
import type { InboxConversation } from '@/lib/crm/inbox-query'
import { formatReplyWindowRemaining, getWhatsappReplyWindowFromIso } from '@/lib/whatsapp/reply-window'
import type { WhatsappTemplateView } from '@/lib/whatsapp/template-contract'

type InboxWorkspaceProps = {
  initialSelectedId?: string
  workspaceName: string | null
  conversations: InboxConversation[]
  templates: WhatsappTemplateView[]
}

type StatusFilter = 'ALL' | 'OPEN' | 'PENDING' | 'CLOSED'

const statusLabels: Record<string, string> = {
  OPEN: 'Abierta',
  PENDING: 'Pendiente',
  CLOSED: 'Cerrada',
  SPAM: 'Spam'
}

const statusColors: Record<string, 'default' | 'success' | 'warning' | 'info'> = {
  OPEN: 'success',
  PENDING: 'warning',
  CLOSED: 'default'
}

const filterLabels: Record<StatusFilter, string> = {
  ALL: 'Todas',
  OPEN: 'Abiertas',
  PENDING: 'Pendientes',
  CLOSED: 'Cerradas'
}

const getReplyWindowLabel = (conversation: InboxConversation, now: number) => {
  const replyWindow = getWhatsappReplyWindowFromIso(conversation.lastInboundAt, now)

  return replyWindow.isOpen ? `Quedan ${formatReplyWindowRemaining(replyWindow.remainingMs)}` : 'Plantilla necesaria'
}

const getDisplayName = (conversation: InboxConversation) =>
  conversation.contact.fullName ??
  conversation.contact.firstName ??
  conversation.contact.phoneE164 ??
  conversation.contact.whatsappWaId ??
  'Contacto sin nombre'

const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase()

const formatTime = (value: string | null, includeDate = false) => {
  if (!value) return 'Sin mensajes'

  return new Intl.DateTimeFormat('es-419', {
    ...(includeDate ? { day: '2-digit', month: 'short' } : {}),
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(value))
}

const getMessagePreview = (conversation: InboxConversation) => {
  const lastMessage = conversation.messages[conversation.messages.length - 1]

  if (!lastMessage) return 'Todavía no hay mensajes'

  return lastMessage.bodyText ?? (lastMessage.mediaMimeType ? 'Mensaje multimedia' : 'Mensaje sin texto')
}

const InboxWorkspace = ({ workspaceName, conversations, templates, initialSelectedId }: InboxWorkspaceProps) => {
  const router = useRouter()
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedId ?? conversations[0]?.id ?? null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
  const [search, setSearch] = useState('')
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!selectedId || !conversations.some(conversation => conversation.id === selectedId)) {
      setSelectedId(conversations[0]?.id ?? null)
    }
  }, [conversations, selectedId])

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30000)

    return () => window.clearInterval(interval)
  }, [])

  const normalizedSearch = search.trim().toLowerCase()

  const filteredConversations = conversations.filter(conversation => {
    const matchesStatus = statusFilter === 'ALL' || conversation.status === statusFilter

    const searchableText =
      `${getDisplayName(conversation)} ${conversation.contact.phoneE164 ?? ''} ${getMessagePreview(conversation)}`.toLowerCase()

    return matchesStatus && (!normalizedSearch || searchableText.includes(normalizedSearch))
  })

  const selectedConversation = conversations.find(conversation => conversation.id === selectedId) ?? null

  const selectedReplyWindow = selectedConversation
    ? getWhatsappReplyWindowFromIso(selectedConversation.lastInboundAt, now)
    : null

  const handleRefresh = () => {
    setIsRefreshing(true)
    router.refresh()
    window.setTimeout(() => setIsRefreshing(false), 700)
  }

  return (
    <Stack spacing={3} sx={{ minWidth: 0 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent='space-between' spacing={2}>
        <Stack spacing={0.75}>
          <Typography variant='overline' color='primary.main' sx={{ letterSpacing: 1.4, fontWeight: 700 }}>
            CRM / Conversaciones
          </Typography>
          <Typography variant='h4' component='h1' sx={{ fontWeight: 800 }}>
            Conversaciones
          </Typography>
          <Typography color='text.secondary'>
            {workspaceName
              ? `La comunicación con tus clientes en ${workspaceName}.`
              : 'La comunicación con tus clientes en un mismo lugar.'}
          </Typography>
        </Stack>
        <Button
          variant='outlined'
          startIcon={<i className='tabler-refresh' />}
          onClick={handleRefresh}
          disabled={isRefreshing}
          sx={{ alignSelf: { xs: 'stretch', sm: 'flex-start' } }}
        >
          {isRefreshing ? 'Actualizando...' : 'Actualizar'}
        </Button>
      </Stack>

      <Card variant='outlined' sx={{ overflow: 'hidden' }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'minmax(0,1fr)',
              lg: conversations.length ? 'minmax(320px, 0.8fr) minmax(0, 1.5fr)' : 'minmax(0,1fr)'
            },
            minHeight: { xs: 'auto', lg: conversations.length ? 650 : 'auto' }
          }}
        >
          <Box sx={{ borderInlineEnd: { lg: '1px solid' }, borderColor: 'divider', minWidth: 0 }}>
            <Stack spacing={2} sx={{ p: { xs: 3, md: 4 } }}>
              <Stack direction='row' alignItems='center' justifyContent='space-between' spacing={2}>
                <Stack spacing={0.5}>
                  <Typography variant='h6' sx={{ fontWeight: 800 }}>
                    Bandeja de entrada
                  </Typography>
                  <Typography variant='body2' color='text.secondary'>
                    {conversations.length === 1 ? '1 conversación' : conversations.length + ' conversaciones'}
                  </Typography>
                </Stack>
                <Chip label='WhatsApp' color='success' size='small' variant='outlined' />
              </Stack>
              {!!conversations.length && (
                <>
                  <TextField
                    fullWidth
                    size='small'
                    label='Buscar contacto'
                    value={search}
                    onChange={event => setSearch(event.target.value)}
                    InputProps={{
                      startAdornment: (
                        <InputAdornment position='start'>
                          <i className='tabler-search' aria-hidden='true' />
                        </InputAdornment>
                      )
                    }}
                  />
                  <Stack direction='row' spacing={1} useFlexGap flexWrap='wrap'>
                    {(Object.keys(filterLabels) as StatusFilter[]).map(filter => (
                      <Button
                        key={filter}
                        sx={{ px: 1, minWidth: 0 }}
                        aria-pressed={statusFilter === filter}
                        size='small'
                        variant={statusFilter === filter ? 'contained' : 'text'}
                        onClick={() => setStatusFilter(filter)}
                      >
                        {filterLabels[filter]}
                      </Button>
                    ))}
                  </Stack>
                </>
              )}
            </Stack>
            <Divider />
            {filteredConversations.length ? (
              <List disablePadding aria-label='Conversaciones de WhatsApp'>
                {filteredConversations.map(conversation => {
                  const displayName = getDisplayName(conversation)

                  return (
                    <ListItemButton
                      key={conversation.id}
                      selected={conversation.id === selectedId}
                      onClick={() => setSelectedId(conversation.id)}
                      sx={{
                        alignItems: 'flex-start',
                        gap: 1.5,
                        px: { xs: 3, md: 4 },
                        py: 2,
                        borderBlockEnd: '1px solid',
                        borderColor: 'divider'
                      }}
                    >
                      <Avatar sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', width: 40, height: 40 }}>
                        {getInitials(displayName)}
                      </Avatar>
                      <Stack spacing={0.5} sx={{ minWidth: 0, flex: 1 }}>
                        <Stack direction='row' justifyContent='space-between' spacing={1}>
                          <Typography variant='subtitle2' noWrap sx={{ fontWeight: 700 }}>
                            {displayName}
                          </Typography>
                          <Typography variant='caption' color='text.secondary' noWrap>
                            {formatTime(conversation.lastMessageAt)}
                          </Typography>
                        </Stack>
                        <Typography variant='body2' color='text.secondary' noWrap>
                          {getMessagePreview(conversation)}
                        </Typography>
                        <Stack direction='row' spacing={1} alignItems='center' useFlexGap flexWrap='wrap'>
                          <Chip
                            label={statusLabels[conversation.status] ?? conversation.status}
                            color={statusColors[conversation.status] ?? 'default'}
                            size='small'
                            variant='outlined'
                          />
                          <Typography variant='caption' color='text.secondary'>
                            {conversation.messageCount} {conversation.messageCount === 1 ? 'mensaje' : 'mensajes'}
                          </Typography>
                          <Chip
                            label={getReplyWindowLabel(conversation, now)}
                            color={
                              getWhatsappReplyWindowFromIso(conversation.lastInboundAt, now).isOpen
                                ? 'success'
                                : 'default'
                            }
                            size='small'
                            variant='outlined'
                          />
                        </Stack>
                      </Stack>
                    </ListItemButton>
                  )
                })}
              </List>
            ) : (
              <Stack spacing={1} alignItems='center' sx={{ px: 3, py: 8, textAlign: 'center' }}>
                <i
                  className={`${conversations.length ? 'tabler-search-off' : 'tabler-messages'} text-[2rem]`}
                  aria-hidden='true'
                />
                <Typography variant='subtitle1' sx={{ fontWeight: 700 }}>
                  {conversations.length ? 'No encontramos conversaciones' : 'Todavía no hay conversaciones'}
                </Typography>
                <Typography variant='body2' color='text.secondary'>
                  {conversations.length
                    ? 'Prueba otra búsqueda o cambia el filtro de estado.'
                    : 'Cuando un cliente te escriba al número de WhatsApp vinculado, verás su mensaje aquí.'}
                </Typography>
                {!conversations.length ? (
                  <Button href='/settings/integrations/whatsapp' size='small'>
                    Revisar WhatsApp
                  </Button>
                ) : null}
              </Stack>
            )}
          </Box>

          <Box sx={{ minWidth: 0, bgcolor: 'background.default', display: conversations.length ? 'block' : 'none' }}>
            {selectedConversation ? (
              <Stack sx={{ height: '100%' }}>
                <Stack
                  direction='row'
                  alignItems='center'
                  spacing={1.5}
                  useFlexGap
                  flexWrap='wrap'
                  sx={{ p: { xs: 3, md: 4 } }}
                >
                  <Avatar sx={{ bgcolor: 'primary.main', color: 'primary.contrastText' }}>
                    {getInitials(getDisplayName(selectedConversation))}
                  </Avatar>
                  <Stack spacing={0.35} sx={{ minWidth: 140, flex: 1 }}>
                    <Typography
                      component={Link}
                      href={`/contacts/${selectedConversation.contact.id}`}
                      variant='h6'
                      noWrap
                      sx={{ fontWeight: 800 }}
                    >
                      {getDisplayName(selectedConversation)}
                    </Typography>
                    <Typography variant='body2' color='text.secondary' noWrap>
                      {selectedConversation.contact.phoneE164 ??
                        selectedConversation.contact.whatsappWaId ??
                        'WhatsApp'}
                    </Typography>
                  </Stack>
                  <Chip
                    label={statusLabels[selectedConversation.status] ?? selectedConversation.status}
                    color={statusColors[selectedConversation.status] ?? 'default'}
                    size='small'
                  />
                  <Button component={Link} href={`/contacts/${selectedConversation.contact.id}`} size='small'>
                    Ver ficha
                  </Button>
                  {selectedReplyWindow ? (
                    <Chip
                      label={
                        selectedReplyWindow.isOpen
                          ? `Ventana abierta · ${formatReplyWindowRemaining(selectedReplyWindow.remainingMs)}`
                          : 'Ventana cerrada · plantilla'
                      }
                      color={selectedReplyWindow.isOpen ? 'success' : 'default'}
                      size='small'
                      variant='outlined'
                    />
                  ) : null}
                  <IconButton aria-label='Actualizar conversación' onClick={handleRefresh} disabled={isRefreshing}>
                    <i className='tabler-refresh' aria-hidden='true' />
                  </IconButton>
                </Stack>
                <Divider />
                <Stack spacing={2} sx={{ flex: 1, p: { xs: 3, md: 4 }, overflowY: 'auto' }}>
                  <Stack spacing={0.5} alignItems='center' sx={{ pb: 1 }}>
                    <Chip label='Historial recibido desde Meta' size='small' variant='outlined' />
                    <Typography variant='caption' color='text.secondary'>
                      Los estados de entrega se actualizan cuando Meta notifica el resultado.
                    </Typography>
                  </Stack>
                  <InboxMessageList messages={selectedConversation.messages} />
                </Stack>
                <Divider />
                <InboxComposer conversation={selectedConversation} templates={templates} now={now} />
              </Stack>
            ) : (
              <Stack
                alignItems='center'
                justifyContent='center'
                spacing={1.5}
                sx={{ minHeight: { xs: 260, lg: 500 }, p: 4, textAlign: 'center' }}
              >
                <i className='tabler-messages text-[3rem]' aria-hidden='true' />
                <Typography variant='h6' sx={{ fontWeight: 800 }}>
                  Selecciona una conversación
                </Typography>
                <Typography variant='body2' color='text.secondary' sx={{ maxWidth: 360 }}>
                  Abre un hilo para consultar su historial y continuar la conversación con tu cliente.
                </Typography>
              </Stack>
            )}
          </Box>
        </Box>
      </Card>
    </Stack>
  )
}

export default InboxWorkspace
