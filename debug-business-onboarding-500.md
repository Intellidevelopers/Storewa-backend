# debug-business-onboarding-500

- **Status**: [OPEN]
- **Session ID**: business-onboarding-500
- **Reported at**: 2026-08-25
- **Symptom summary**: Merchant onboarding submission fails with multiple runtime errors reported in browser/network:
  - `POST http://localhost:5000/api/v1/business 500 (Internal Server Error)` (original reporter error from `client.ts:89`)
  - `POST http://localhost:5000/api/v1/uploads 401 (Unauthorized)` followed by `POST /api/v1/uploads 500` (user supplied trace)
- **Expected behavior**: Onboarding uploads logo first, then `createBusiness` returns HTTP 201 with the created business document, then `completeOnboarding` PATCH returns 200 with onboarding state persisted.
- **Reproduction steps (user provided)**:
  1. Register + verify email → reach `/onboarding`.
  2. Complete wizard steps, including logo upload and custom `username` (slug).
  3. Click "Finish" in the onboarding wizard.
  4. Observe console errors: `/uploads` 401 then 500, then `/business` 500.
- **Environment**:
  - Backend: `c:\dev\Storewa-backend`, Node.js on Windows, pino-http logs.
  - Frontend: `c:\dev\Storewa`, Vite + React + TS, VITE_API_URL=http://localhost:5000.
  - Request shape inferred from prior audit: `{ name, slug, category, whatsappNumber, city, state }` for createBusiness; logo uploads hit `/api/v1/uploads` with bearer token + FormData.
- **Hypotheses (falsifiable)**:
  1. `createBusiness()` throws a Mongoose validation/index error *after* KYC upsert in the service chain (e.g., Storefront, seeders, or Business document schema-level defaults that require currency/required fields).
  2. `/uploads` route is mounted as a protected route *and* also requires a tenant business context via `resolveTenant`, which doesn't exist during onboarding (no business yet) → first request cleanly 401/403, a retry path then crashes into a 500 (e.g., req.business access on undefined, missing storage env, missing multipart handler).
  3. Application error handler (`errorHandler`) does not print the original application-level err.stack in the same pino log line, so the underlying validation/MongoDB/Paystack stack trace is missing from terminal output and thus not visible in the user's supplied log line.
  4. Frontend onboarding runs uploads *before* createBusiness (confirmed in stack trace `OnboardingPage.tsx:112` uploads first), so even if `/business` were fixed the `/uploads` auth/gating crash will still block wizard completion.
  5. `validate(createBusinessSchema)` passes, but downstream a required field on the `Business` model schema (e.g., `currency`) has no default and/or is not in the frontend request, so Mongoose `Business.create` throws `ValidationError: currency: Path 'currency' is required.` which bubbles to a generic 500.
- **Debug plan**:
  - Step 1 (this doc): Session + hypotheses.
  - Step 2: Add minimal instrumentation to backend (error handler, business controller, uploads controller, resolveTenant middleware) that prints/reports the exact err.message + err.stack + runtime request context *before* any logic changes.
  - Step 3: Start Debug Server, restart backend, re-run onboarding once, capture logs.
  - Step 4: Confirm/reject each hypothesis.
  - Step 5: Apply minimal evidence-based fix.
  - Step 6: Re-run, compare pre/post fix evidence.
  - Step 7: User verification, then cleanup.
- **Instrumentation points (planned, to be applied)**:
  - `src/middleware/error.ts` (errorHandler): ensure `logger.error({ err })` prints actual application err.stack before response.
  - `src/modules/businesses/business.controller.ts` (createBusinessHandler): try/catch wrap around service to log pre-throw context.
  - Uploads module routes + controller: print request auth context, middleware chain order, and caught errors.
  - `src/middleware/tenant.ts` (`resolveTenant`): log exempt vs blocked paths and the reason when 403/500.
- **Evidence captured so far**:
  - User supplied pino log line for `POST /api/v1/business` 500 where `err.stack` is the pino-http synthetic wrapper "failed with status code 500" only — real application error NOT present in that line.
  - User supplied browser console stack traces showing `OnboardingPage.tsx` triggers uploads at line 112 and line 128, then the failing `/business` call.
  - Prior static analysis confirmed:
    - `createBusinessSchema` now includes `slug` plus optional extras (patched earlier this session).
    - `upsertBusinessKycRecord` now strips undefined via `stripUndefined()` helper.
- **Root cause (TBD)**: Pending instrumentation logs.
- **Fix applied (TBD)**: Pending evidence.
- **Cleanup notes**: Pending user confirmation.
