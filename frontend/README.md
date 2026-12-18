# SunShare Frontend — Community Renewable Energy Exchange

Production React + TypeScript + Vite frontend for the SunShare Spring Boot (`3.3.5`) & Firebase Auth backend.

## Setup Commands

```bash
cd frontend
npm install
npm run dev       # Vite dev server on http://localhost:5173 (proxies /api to :8080)
npm run build     # Strict TypeScript check (tsc -b) + Vite production bundle
```

## Environment Variables (`.env`)

Copy `.env.example` to `.env`:

| Variable | Description | Default |
|---|---|---|
| `VITE_API_BASE_URL` | Spring Boot backend base URL (leave empty to use Vite dev proxy to `http://localhost:8080`) | `""` |
| `VITE_FIREBASE_API_KEY` | Firebase Web SDK API Key (leave empty to enable Development Mock Mode) | `""` |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain | `""` |
| `VITE_FIREBASE_PROJECT_ID` | Firebase Project ID matching `sunshare.firebase.project-id` | `sunshare-1b003` |
| `VITE_FIREBASE_APP_ID` | Firebase Web App ID | `""` |

## Completed Backend Integrations

- **Public**: `GET /api/public/stats`, `GET /api/public/communities`, `POST /api/platform/communities`
- **Authentication & Onboarding**: Firebase ID token Bearer header (`Authorization: Bearer <idToken>`), `GET /api/auth/me`, `POST /api/auth/forgot-password`, `POST /api/auth/mark-password-changed`, `POST /api/auth/complete-profile`, `POST /api/auth/reset-password`
- **Installations**: `POST /api/installations`, `GET /api/installations` (paginated), `GET /api/installations/my-installations`, `GET /api/installations/{id}`, `PATCH /api/installations/{id}/review`
- **Energy Readings & Anomalies**: `POST /api/readings/production` & `/consumption` (`multipart/form-data`), `GET /api/readings/my-readings`, `GET /api/readings/pending`, `GET /api/readings`, `GET /api/readings/{id}`, `PATCH /api/readings/{id}/review`, `GET /api/readings/{id}/history`, `GET /api/readings/anomalies`, `PATCH /api/readings/anomalies/{id}/status`
- **Insights, Opportunity Board, Reports & Notifications**: `GET /api/insights/personal`, `GET /api/insights/community`, `GET /api/insights/monthly`, `GET /api/insights/installations`, `GET/POST /api/community-posts`, `PATCH /api/community-posts/{id}/moderate`, `GET /api/reports/energy`, `GET /api/reports/energy/export?format=csv|pdf`, `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/{id}/read`
- **Community & Platform Admin**: `GET/PUT /api/community/profile`, `GET/POST /api/community/residences`, `GET/POST /api/community/members`, `POST /api/community/members/import?commit=false|true`, `PATCH /api/community/members/{id}/reset-password`, `PATCH /api/community/members/{id}/status`, `GET /api/platform/communities`, `PATCH /api/platform/communities/{id}/approve`, `PATCH /api/platform/communities/{id}/status`, `POST /api/platform/communities/{id}/manager`

## Backend Architecture Notes

- **Authentication**: The `main` branch backend (`8d3abe0`, PR #1) migrated from custom JWT (`JwtTokenProvider` on earlier branches) to **Firebase Admin SDK** ID token verification (`FirebaseAuthenticationFilter`). The frontend uses the Firebase Web SDK + Axios Bearer token interceptor, with a clearly labeled **Development Mock Mode** when `VITE_FIREBASE_API_KEY` is unset.
- **Roles**: Backend `Role` values are `MEMBER` (`PROSUMER` / `CONSUMER` via `MemberType`), `COMMUNITY_MANAGER` (presented as Cooperative Coordinator), and `PLATFORM_ADMIN`.
- **Evidence URLs**: Uploaded reading files return `/uploads/<uuid>.<ext>`, while Spring Boot currently has no static `/uploads/**` resource handler configured; filenames and metadata are rendered cleanly in the UI.
