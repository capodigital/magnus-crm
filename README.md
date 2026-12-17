This is a [Next.js](https://nextjs.org/) project bootstrapped with [`create-next-app`](https://github.com/vercel/next.js/tree/canary/packages/create-next-app).

[Configuración de Stripe, planes y control de WhatsApp](docs/facturacion.md)

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
```


Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/basic-features/font-optimization) to automatically optimize and load Inter, a custom Google Font.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js/) - your feedback and contributions are welcome!

## WhatsApp operations

### Connecting a workspace

The published app uses WhatsApp Embedded Signup v4 with `whatsapp_business_management` and `whatsapp_business_messaging`. The CRM checks the authorized account and its phone list directly with the customer's token. It does not require portfolio management or a provider System User assignment.

1. Use the same Meta app for `META_APP_ID`, `NEXT_PUBLIC_META_APP_ID`, `META_APP_SECRET` and the WhatsApp configuration in `NEXT_PUBLIC_META_EMBEDDED_SIGNUP_CONFIG_ID`. Keep the existing server-side `META_ENCRYPTION_KEY` and `META_VERIFY_TOKEN`.
2. In Facebook Login for Business, enable embedded browser OAuth and the JavaScript SDK. Allow the production origin in SDK domains and add both the HTTPS origin and the exact integration page to valid OAuth redirects. Subscribe the app webhook at `/api/webhooks/whatsapp` to `messages` and `account_update`.
3. After deployment, sign in as a workspace owner or admin. Go to **Configuración → Integraciones → WhatsApp Business → Conectar número desde Meta**. Select the account that contains your phone. Complete registration if prompted. An existing WhatsApp Business app number can connect through coexistence.
4. From a separate authorized test phone, send an inbound message, confirm it reaches the correct workspace, reply from the CRM and verify delivery. A configured callback alone does not confirm the workspace connection.

Run `npm run test:whatsapp-embedded-signup` and `npm run test:whatsapp-token-vault` for offline regression checks. This change requires no schema migration.

See Meta's [Embedded Signup setup](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/implementation) and [Tech Provider onboarding guide](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-customers-as-a-tech-provider).

### Messaging and templates

The CRM follows WhatsApp's customer-care window:

- A customer message opens a 24-hour window for free-form replies.
- Each new customer message refreshes the window.
- When the window is closed, the inbox blocks free-form text and only approved, active templates can be sent.
- Templates belong to the connected customer's WhatsApp Business Account. They are not global assets of Magnus CRM.

For a new environment, deploy the tracked Prisma migration with the production `DATABASE_URL`:

```bash
npm run db:migrate:deploy
```

If the schema was already applied with `prisma db push`, backfill existing conversation timestamps through Prisma instead of running SQL manually:

```bash
npm run db:backfill:whatsapp-reply-windows
```

Keep `META_ACCESS_TOKEN` server-only. The app creates text templates in the tenant's connected WABA, sends them to Meta for review, and shows the resulting status in Settings. Existing templates created in Meta Business Manager can be imported from **Settings > WhatsApp > Sincronizar con Meta**.

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/deployment) for more details.
