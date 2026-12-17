import type Stripe from 'stripe'

import { getStripe, stripeConfig } from '@/lib/billing/stripe'
import { handleStripeEvent } from '@/lib/billing/sync'

export const runtime = 'nodejs'
export const maxDuration = 60

export async function POST(request: Request) {
  const config = stripeConfig()

  if (!config) return new Response(null, { status: 503 })
  const signature = request.headers.get('stripe-signature')

  if (!signature || Number(request.headers.get('content-length')) > 2_000_000)
    return new Response(null, { status: 400 })
  let event: Stripe.Event

  try {
    const body = await request.text()

    if (body.length > 2_000_000) return new Response(null, { status: 413 })
    event = getStripe().webhooks.constructEvent(body, signature, config.secret)
  } catch {
    return new Response(null, { status: 400 })
  }

  try {
    await handleStripeEvent(event)

    return Response.json({ received: true })
  } catch (error) {
    console.error('Stripe webhook failed', event.id, error instanceof Error ? error.name : 'unknown')

    return new Response(null, { status: 500 })
  }
}
