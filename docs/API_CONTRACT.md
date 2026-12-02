# Medical Report Prototype API Contract

All `/api/medical-reports/` endpoints require `Authorization: Bearer <access>`.
Reports are always scoped to the authenticated user.

## Authentication

### `POST /api/auth/register/`

Request:

```json
{
  "username": "alex",
  "email": "alex@example.com",
  "password": "strong-password",
  "first_name": "Alex",
  "last_name": "Morgan"
}
```

Response `201`:

```json
{
  "user": { "id": 1, "username": "alex", "email": "alex@example.com", "first_name": "Alex", "last_name": "Morgan" },
  "access": "jwt-access-token",
  "refresh": "jwt-refresh-token"
}
```

### `POST /api/auth/login/`

Request: `{ "username": "alex", "password": "strong-password" }`

Response `200`: same shape as registration.

### `POST /api/auth/refresh/`

Request: `{ "refresh": "jwt-refresh-token" }`

Response `200`: `{ "access": "jwt-access-token" }`

### `GET /api/auth/me/`

Response `200`: `{ "user": { ... } }`

## Reports

### `GET /api/medical-reports/`

Response `200`: an array of report objects belonging to the current user, newest first.

### `POST /api/medical-reports/`

Content type: `multipart/form-data`.

Required fields:

- `title`: string, 2–255 characters
- `report_type`: one of `Blood Test`, `Lipid Panel`, `Diabetes Screening`, `Thyroid Panel`, `Other`
- `file`: PDF, JPEG, or PNG; maximum 10 MB

Optional fields:

- `report_date`: `YYYY-MM-DD`
- `private_notes`: string, maximum 5000 characters

Response `201`: report object.

### `GET /api/medical-reports/{id}/`

Response `200`: report object. Returns `404` for missing or non-owned reports.

### `PUT/PATCH /api/medical-reports/{id}/`

Accepts the same metadata fields. File replacement is optional.
Response `200`: report object.

### `DELETE /api/medical-reports/{id}/`

Deletes the report, consent, insight, and stored file.
Response `204`.

### `GET /api/medical-reports/{id}/file/`

Returns the protected file as an attachment. Requires bearer authentication and ownership.

### `POST /api/medical-reports/{id}/consent-ai/`

Request:

```json
{ "explicitly_consented": true, "policy_version": "v1.0-2026" }
```

`explicitly_consented` must be the JSON boolean `true`, not a truthy string.
Response `200`: updated report object with active consent and a clearly labeled simulated insight.

### `POST /api/medical-reports/{id}/revoke-ai-consent/`

Response `200`: updated report object with inactive consent and `revoked_at` set.

## Report object

```json
{
  "id": "uuid",
  "title": "Annual blood test",
  "report_type": "Blood Test",
  "report_date": "2026-11-02",
  "private_notes": "",
  "original_filename": "blood-test.pdf",
  "file_size": 123456,
  "content_type": "application/pdf",
  "file_url": "/api/medical-reports/uuid/file/",
  "created_at": "2026-11-02T10:00:00Z",
  "consent": {
    "exists": true,
    "explicitly_consented": true,
    "active": true,
    "policy_version": "v1.0-2026",
    "consented_at": "2026-11-02T10:05:00Z",
    "revoked_at": null
  },
  "ai_insights": {
    "educational_summary": "Simulated educational insight; no document analysis was performed.",
    "biomarkers": [],
    "suggested_dietary_tags": ["Whole foods", "Lower sodium"],
    "generated_at": "2026-11-02T10:05:00Z",
    "simulated": true
  }
}
```

When consent does not exist, `consent` contains null policy/timestamps and false flags; `ai_insights` is `null`.
When consent is revoked, `consent.active` is false and `ai_insights` is hidden from the API response.

## Error format

Use standard DRF errors:

```json
{ "field_name": ["Validation message."] }
```

or:

```json
{ "detail": "Authentication credentials were not provided." }
```
