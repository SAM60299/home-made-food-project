# Nourish medical-report frontend

A responsive Next.js 16 App Router prototype for private medical reports, per-report AI consent, and clearly labeled simulated educational insights. The frontend implements `../docs/API_CONTRACT.md`; it does not seed reports or fabricate API success states.

## Requirements

- Node.js 20.9 or newer
- npm
- The Django/DRF backend described in `../docs/API_CONTRACT.md`

## Setup

From this `frontend` directory:

```bash
npm install
cp .env.local.example .env.local
```

Set `NEXT_PUBLIC_API_URL` to the backend origin. It defaults to `http://127.0.0.1:8000`; do not include `/api` in the value. Restart the Next.js process after changing it.

Start the backend separately, then run:

```bash
npm run dev
```

Open `http://localhost:3000`. For a production check:

```bash
npm run lint
npx tsc --noEmit
npm run build
npm run start
```

The backend must allow CORS requests from the frontend origin (normally `http://localhost:3000`) and expose `Authorization` and `Content-Type` headers.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Public overview; signed-in users are sent to `/reports` |
| `/register` | Account registration with persisted JWT session |
| `/login` | Login with persisted JWT session |
| `/reports` | Authenticated report list, count, search, loading/error/empty states |
| `/reports/upload` | Multipart PDF/JPG/PNG upload, 10 MB client validation, no AI request |
| `/reports/[id]` | Metadata, authenticated blob download, consent gate, simulated insight, confirmed revoke/delete |
| `/insights` | Backend-provided simulated insights with educational-only disclaimers |
| `/privacy` | Storage/access explanation and per-report consent controls |

The authenticated routes use a fixed desktop account sidebar and an accessible mobile drawer.

## Authentication and API behavior

- JWT access/refresh tokens and the current user are stored in `localStorage` under `nourish.auth.session.v1`.
- The shared API client adds the bearer token, refreshes an expired access token once, retries the request, and clears the session for graceful re-login when refresh fails.
- DRF field errors are mapped to form fields; `detail` and non-field errors are shown as form-level messages. Network failures are distinguished from validation and HTTP errors.
- Protected files are fetched with the bearer token and downloaded through a temporary blob URL. The unprotected `file_url` is never used directly.
- Signing out removes the prototype session from the current browser. The API contract has no server-side logout/token-revocation endpoint.

## Consent and safety

- Uploading a report only calls `POST /api/medical-reports/`; it never requests AI analysis.
- Consent is a separate, explicit action for one report. The checkbox is required, the action is disabled until checked, and the request sends the JSON boolean `true` with policy `v1.0-2026`.
- The consent panel explains **Purpose**, **Data shared**, **Limits**, and **Your choice** before its actions.
- Revocation is confirmed in the UI and calls `POST /api/medical-reports/{id}/revoke-ai-consent/`. Revoked insights are hidden by the API response.
- All insight content comes from the API and is labeled **Simulated analysis**. It is educational only, performs no document analysis, and is not a diagnosis or treatment recommendation.

## Prototype limitations

- `localStorage` is used because it is required for this prototype. It is not appropriate storage for production medical credentials or records.
- The backend contract has no report-edit or bulk-delete endpoint, so this UI provides upload, individual delete, download, consent, and revocation only.
- Storage encryption, retention, infrastructure, and external AI-provider details are not asserted by the frontend. The privacy page describes only behavior defined by the contract and this prototype.
