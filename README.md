# Home-Made Food & Grocery — Medical Report Prototype

A full-stack prototype for the customer medical-report, consent, and simulated dietary-insight portion of the proposed Home-Made Food & Grocery Marketplace.

## What works

- Account registration, login, logout, and JWT session handling
- Private, owner-scoped medical-report storage
- PDF, JPEG, and PNG uploads up to 10 MB with server-side signature validation
- Report list, detail, protected download, and deletion
- Explicit per-report AI consent and revocation
- Persisted, clearly labeled **simulated** educational insights
- Responsive UI based on the proposal PDF's cream, sage, and terracotta design system

> The AI insight is a deterministic prototype. It does not read the uploaded document, extract biomarkers, diagnose conditions, or provide medical advice.

## Project layout

```text
frontend/                 Next.js App Router frontend
Backend/                  Django REST API
  health_reports/         Auth, reports, files, consent, and insights
  marketplace_backend/    Django settings and URL routing
docs/
  API_CONTRACT.md         Frontend/backend API agreement
  UI_UX_SPEC.md           PDF-derived design guidance
```

## Prerequisites

- Python 3.12+ and Node.js 20+
- PostgreSQL is optional; SQLite is the zero-configuration local default

## Backend setup

```powershell
cd Backend
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py runserver 127.0.0.1:8000
```

The backend runs at `http://127.0.0.1:8000`.

Uploaded files are stored under `Backend/media/` and are never publicly served. Use the authenticated download endpoint to retrieve them. To use PostgreSQL, update the database variables in `Backend/.env` as shown in `.env.example`.

## Frontend setup

In a second terminal:

```powershell
cd frontend
npm install
Copy-Item .env.local.example .env.local
npm run dev
```

The frontend runs at `http://localhost:3000`.

`NEXT_PUBLIC_API_URL` defaults to `http://127.0.0.1:8000` when not set.

## Checks

```powershell
# Backend
cd Backend
.\venv\Scripts\python.exe manage.py test
.\venv\Scripts\python.exe manage.py check
.\venv\Scripts\python.exe manage.py makemigrations --check --dry-run

# Frontend
cd frontend
npm run lint
npx tsc --noEmit
npm run build
```

## Security notes

- All report APIs require authentication and enforce ownership.
- Uploaded medical files are private and use randomized storage names.
- Consent is explicit, policy-versioned, timestamped, and revocable.
- Local JWT tokens are stored by the frontend for prototype purposes.
- Before production: use a strong secret, disable debug, configure HTTPS and exact hosts/origins, move files to hardened object storage, add malware scanning/retention policies, and consider HttpOnly cookie-based sessions.
