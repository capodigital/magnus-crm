# Plans

## Production OAuth readiness — 2026-12-03

- [x] Record user-reported Google verification and production approval.
- [x] Check live public routes, provider availability, anonymous session and private redirect.
- [x] Start real Google sign-in; confirmed blocking Error 401: deleted_client.
- [ ] User updates Vercel Production credentials to the active client in the verified project and redeploys.
- [ ] Retest real Google registration, workspace creation, returning login/logout and explicit account linking.

## Google brand verification — 2026-11-16

- [x] Verify Google requirements, real data usage and public contact information.
- [x] Correct public homepage, brand identity, privacy and deletion disclosures.
- [x] Document exact Google Console fields and resubmission steps.
- [x] Verify public/private routing, responsive rendering, lint, typecheck and production build.
- [x] User published; live public routes, policy and access checks pass.
- [x] Reconcile the projects and confirm corrected crm-magnus Branding values in Google Cloud.
- [x] Identify the additional-review option and prepare supporting evidence and explanation.
- [x] User reports approval, verified branding and production status on 2026-12-03.

## Authentication artwork — 2026-11-16

- [x] Generate two original Magnus brand illustrations and save optimized assets inside the repo.
- [x] Replace template artwork and unify responsive authentication presentation.
- [x] Verify desktop/mobile layouts, asset selection, typecheck and lint.
- [x] Complete final production build and hand off local changes.

## Google authentication — 2026-11-16

- [x] Integrate Google login/register buttons and localized errors.
- [x] Add transactional workspace onboarding and explicit account linking.
- [x] Validate OAuth profile, redirects, tenant identity and concurrent registration.
- [x] Document exact .env and Google Console fields without exposing secrets.
- [x] Finish browser QA with local identity fixtures and production build.
- [x] User reports configuring Google credentials and publishing the implementation.
- [ ] Verify real Google consent/login if requested; previous automated checks used local identity fixtures.

## CRM navigation and AI by action — 2026-11-16

- [x] Diagnose production UI mismatch: domain serves October 12 build.
- [x] Add clear client/lead creation and inline contact creation.
- [x] Expose detail tabs, individual timeline actions and marketing navigation.
- [x] Add configurable action-based model selection and email drafting.
- [x] Keep models, key status and provider configuration internal, per user clarification; remove public model choices and technical setup instructions.
- [x] Verify configured database schema matches Prisma without mutations.
- [x] Run typecheck, lint, build, mocked AI/service tests and HTTP security tests.
- [x] Finish desktop/mobile QA and final build after UI fixes; final cosmetic edits passed typecheck and lint.
- [x] Hand off the reviewed local version and activation instructions. User will publish and configure production; no remote changes are authorized.


## CRM expansion and Resend — 2026-11-13

- [x] Add editable clients, prospects, separate leads/opportunities and stages.
- [x] Add contact detail, WhatsApp context, activity timeline, tasks/reminders and proposal drafts/AI integration.
- [x] Add segmented campaigns, scheduled outbox, consent/baja handling and automation rules.
- [x] Add tenant/role checks, protected email cron, idempotency and retry safeguards.
- [x] Prepare additive migration and validate it on isolated local PostgreSQL.
- [x] Pass typecheck, lint, production build, CRM service/HTTP tests and WhatsApp regressions.
- [x] Verify desktop/mobile UI with isolated fixtures and document activation.
- [x] Recheck Neon connectivity and schema: reachable and full Prisma diff empty on November 16. No remote schema mutation was needed.
- [ ] User activation: verify whether the CRM data backfill has already run; configure Resend, verified sender, external scheduler and OpenAI.
- [ ] User publication: deploy and verify an authorized internal real email and unsubscribe.

## Light general CRM redesign — 2026-10-12

- [x] Define a light visual direction and make it the appearance default.
- [x] Restore complete CRM navigation and add a contacts view.
- [x] Replace development copy and fictitious dashboard metrics with tenant-scoped data.
- [x] Move WhatsApp onboarding, phone registration, manual connection and templates into Configuration → Integrations → WhatsApp Business.
- [x] Add a catalog ready for future integrations and shared settings navigation.
- [x] Run TypeScript, ESLint, WhatsApp regression checks, read-only database query checks and responsive fixture QA.
- [x] Complete the final production build.
- [ ] Review a real authenticated Meta connection after the required external approval.


## WhatsApp onboarding with the approved permissions

- [x] Confirm the app is published, the business is verified and the two WhatsApp permissions are approved.
- [x] Enable embedded browser OAuth and validate the production WhatsApp integration redirect in Meta.
- [x] Verify the WABA and phone using the exchanged token and require a successful webhook subscription.
- [ ] Owner deploys the updated CRM and verifies inbound and outbound messages with a connected number.

## Meta reviewer account (historical)

- [x] Inspect the authentication and multi-tenant bootstrap flow.
- [x] Select an isolated reviewer email, workspace, and owner role.
- [x] Create the reviewer account through Prisma-backed application code.
- [x] Verify the password hash, tenant membership, and public login endpoint.
- [x] Prepare reviewer instructions without exposing secrets.
- [ ] Restore the disabled WhatsApp Business Account before live messaging evidence.
- [ ] Reconnect a review-safe WhatsApp asset if Meta requires interactive testing.

## Meta `business_management` resubmission (superseded)

- [x] Goal 1: Confirm that the permission belongs to the planned multi-tenant Embedded Signup flow.
- [x] Goal 2: Add tenant-scoped WhatsApp connection fields and a server-side encrypted token vault.
- [x] Goal 3: Implement the authenticated nonce, Meta code exchange, resource verification, and connection persistence.
- [x] Goal 4: Add the production Settings UI and Facebook SDK launch path for Embedded Signup v4.
- [x] Goal 5: Route messaging and template calls through the connected tenant credential, with manual-token fallback.
- [x] Goal 6: Subscribe each connected WABA to the app webhook and add the phone registration step with a non-persisted PIN.
- [x] Goal 7: Track tenant token expiry and add optional provider System User attachment support.
- [x] Goal 8: Run typecheck, lint, utility checks, diff validation, Prisma generation, and synchronize the updated schema with the configured database.
- [x] Goal 9: Audit the production configuration gate and add a regression check for encrypted tenant credentials.
- [x] Goal 10: Validate the selected WABA against the Meta Business Portfolio when Embedded Signup provides `business_id`.
- [x] Goal 11: Add a production smoke gate that detects the old landing fallback instead of the protected API route.
- [x] Goal 12: Align the browser launch payload with Meta Embedded Signup v4 and cover the v4 WABA session-event variants.
- [x] Goal 13: Diagnose the first real production failure and confirm that Meta's rejected `business_management` access is the blocking condition.
- [x] Goal 14: Make the missing-permission failure actionable in the CRM and add a regression check without bypassing Business Portfolio ownership validation.
- [x] Goal 15: Surface the App Review permission prerequisite directly in the Embedded Signup Settings panel and revalidate the production build.
- [x] Goal 16: Make Business Portfolio WABA verification safe for paginated multi-tenant portfolios and add cursor regression coverage.
- [x] Goal 17: Fail clearly on incomplete provider System User configuration and document the required environment-variable pair.
- [x] Goal 18: Add pure regression coverage for provider System User environment validation.
- [x] Goal 19: Consume the Embedded Signup state cookie after accepted callback attempts, including controlled failures.
- [x] Goal 20: Prepare a secret-free English App Review guide covering the complete Embedded Signup use case and server-side permission rationale.
- [x] Goal 21: Run a release-readiness audit covering tests, build, production protection, secret tracking, documentation, and remaining external blockers.
- [ ] Goal: Record an English end-to-end screencast showing Meta login, consent, business/WABA selection, connection, and the resulting CRM state.
- [ ] Goal: Resubmit only after the video matches the actual production flow and the server-to-server token model is explicitly documented.

## Original production activation checklist (historical)

- [ ] Goal: Rotate the credential embedded in the local Git remote before pushing changes.
- [x] Goal: Commit/deploy the current Embedded Signup implementation to the Vercel project; production smoke check passes.
- [x] Goal: Configure the Meta App ID, Embedded Signup Config ID, Meta App Secret, and encryption key in Vercel (reported by the user; secret values were not inspected).
- [ ] Goal: Configure the provider System User ID and token when the `business_management` access is approved.
- [x] Goal: Apply the Prisma schema with `npm run db:push` against the configured Neon database.
- [ ] Goal: Complete one real production Embedded Signup connection with a review-safe WABA and phone number.
- [x] Goal: Run release-readiness validation against the published Embedded Signup implementation.
