# TyreTrack Backend API

Modular **Node.js + Express.js + MongoDB (Mongoose)** REST API serving the TyreTrack Flutter app under `/api/v1`.

## Installation & Setup

```bash
cd backend
npm install
cp .env.example .env   # On PowerShell: Copy-Item .env.example .env
```

Update `.env` with your MongoDB URI and a strong random `JWT_ACCESS_SECRET` (≥ 32 chars). Cloudinary, Firebase Admin, and the Python AI service are optional in local development (uploads return `503` until Cloudinary keys are set; push notifications run in log-only mode until Firebase keys are set).

### Run

```bash
npm run dev      # watch mode (Node 20+)
npm start        # production start
npm test         # unit & middleware tests (node:test)
```

## Security Features

- **JWT Auth + Refresh Rotation:** 15-minute access tokens + SHA-256 hashed 30-day refresh tokens with reuse detection (revokes all sessions if a revoked token is replayed).
- **RBAC & Ownership:** `authorize('admin')` guards `/api/v1/admin/*`; all user resources filter strictly by `userId`.
- **Validation & Sanitization:** Zod schema validation for body/params/query + recursive MongoDB operator (`$` / `.`) stripping.
- **CORS, Headers & Limits:** Strict `CORS_ORIGINS` allowlist, `helmet`, global/auth/upload rate limiters.
- **Secure File Uploads:** Multer memory storage (5 MB max), MIME allowlist, **magic-byte signature verification**, and direct signed Cloudinary upload support.
- **Structured Logging:** Pino JSON logs with `X-Request-Id` correlation and redacted `authorization` / `password` / token fields.

## API Overview (`/api/v1`)

| Module | Endpoints |
| :--- | :--- |
| Health | `GET /health` |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/logout-all` |
| Users & FCM | `GET /users/me`, `PATCH /users/me`, `POST /users/me/devices`, `DELETE /users/me/devices/:deviceId` |
| Vehicles | `GET /vehicles`, `POST /vehicles`, `GET /vehicles/:vehicleId`, `PATCH /vehicles/:vehicleId`, `DELETE /vehicles/:vehicleId` |
| Tyres | `GET /vehicles/:vehicleId/tyres`, `POST /vehicles/:vehicleId/tyres`, `GET /tyres/:tyreId`, `PATCH /tyres/:tyreId`, `POST /tyres/:tyreId/retire` |
| Pressure | `POST /tyres/:tyreId/pressure-logs`, `POST /vehicles/:vehicleId/pressure-logs/bulk`, `GET /tyres/:tyreId/pressure-logs`, `DELETE /pressure-logs/:id` |
| Inspections | `POST /inspections/upload-signature`, `POST /inspections/upload`, `POST /inspections/analyze`, `GET /tyres/:tyreId/inspections`, `GET /inspections/:id`, `PATCH /inspections/:id/override`, `DELETE /inspections/:id` |
| Maintenance | `GET /vehicles/:vehicleId/maintenance`, `POST /vehicles/:vehicleId/maintenance`, `PATCH /maintenance/:id`, `DELETE /maintenance/:id` |
| Trip Checks | `POST /vehicles/:vehicleId/trip-checks`, `GET /vehicles/:vehicleId/trip-checks` |
| Alerts | `GET /alerts`, `PATCH /alerts/:id/read`, `PATCH /alerts/:id/dismiss` |
| Reminders | `GET /reminders`, `PATCH /reminders/:id/snooze` |
| Analytics | `GET /vehicles/:vehicleId/analytics` |
| Admin | `GET /admin/stats` *(role: `admin`)* |

## Example API Calls (`curl`)

### 1. Register
```bash
curl -X POST http://localhost:5000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Alex Driver","email":"alex@example.com","password":"Password123!"}'
```

### 2. Create Vehicle
```bash
curl -X POST http://localhost:5000/api/v1/vehicles \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Daily Sedan","make":"Honda","model":"Civic","year":2023,"odometerKm":24500,"recommendedFrontPsi":33,"recommendedRearPsi":32}'
```

### 3. Register Front-Left Tyre
```bash
curl -X POST http://localhost:5000/api/v1/vehicles/<VEHICLE_ID>/tyres \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"position":"FL","brand":"Michelin","model":"Primacy 4","sizeSpec":"205/55 R16","installedOdometerKm":10000,"initialTreadMm":8.0}'
```

### 4. Log Pressure Check
```bash
curl -X POST http://localhost:5000/api/v1/tyres/<TYRE_ID>/pressure-logs \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"pressurePsi":28.5,"odometerKm":24650,"temperatureState":"cold"}'
```

### 5. Upload Tread Photo (Multipart)
```bash
curl -X POST http://localhost:5000/api/v1/inspections/upload \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -F "tyreId=<TYRE_ID>" \
  -F "inspectionType=tread" \
  -F "image=@tread.jpg"
```

### 6. Run Pre-Trip Check
```bash
curl -X POST http://localhost:5000/api/v1/vehicles/<VEHICLE_ID>/trip-checks \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"plannedDistanceKm":450,"loadMode":"heavy"}'
```
