# TyreTrack — MongoDB Database Architecture (Mongoose)

All collections live under `backend/src/models/` and are exported centrally from `backend/src/models/index.js`.

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ VEHICLES : "owns (1:N)"
    USERS ||--o{ NOTIFICATIONS : "receives (1:N)"
    USERS ||--o{ REFRESH_TOKENS : "sessions (1:N)"
    VEHICLES ||--|{ TYRES : "mounts 4+ incl. spares (1:N)"
    VEHICLES ||--o{ MAINTENANCE_LOGS : "services (1:N)"
    VEHICLES ||--o{ TRIP_CHECKS : "evaluates (1:N)"
    TYRES ||--o{ PRESSURE_LOGS : "pressure history (1:N)"
    TYRES ||--o{ TREAD_RECORDS : "tread history (1:N)"
    TYRES ||--o{ AI_ANALYSES : "AI scans (1:N)"
    TREAD_RECORDS |o--o| AI_ANALYSES : "linked scan (0..1)"
    MAINTENANCE_LOGS }o--o{ TYRES : "affects (M:N via tyreIds)"
```

---

## 2. Relationship Summary

| Relationship | Cardinality | Implementation & Rationale |
| :--- | :--- | :--- |
| **Users → Vehicles** | `1 : N` | `vehicles.userId` (`ObjectId` ref `User`). Supports multiple vehicles per user with fast `{ userId, isArchived }` index. |
| **Vehicles → Tyres** | `1 : N` (4+) | `tyres.vehicleId` (`ObjectId` ref `Vehicle`) + denormalized `userId` for single-query ownership checks. Enum supports `FL`, `FR`, `ML`, `MR`, `RL`, `RR`, `RL_OUTER`, `RR_OUTER`, `SPARE`, `SPARE_2`. Partial unique index guarantees at most **one active tyre per position** while allowing unlimited **retired historical tyres**. |
| **Tyres → Pressure Records** | `1 : N` | `pressurelogs.tyreId` (`ObjectId` ref `Tyre`). Historical time-series indexed by `{ tyreId: 1, recordedAt: -1 }`. Stores both original `pressureValue`/`measurementUnit` and canonical `pressurePsi`. |
| **Tyres → Tread Records** | `1 : N` | `treadrecords.tyreId` (`ObjectId` ref `Tyre`). Preserves gauge and AI-calibrated depth history (`treadDepthMm`, `wearPercentage`, `inspectionDate`). |
| **Tyres → AI Analysis** | `1 : N` | `aianalyses.tyreId` (`ObjectId` ref `Tyre`), optionally cross-linked to `treadrecords._id`. Keeps ML outputs (`detectedDamage`, `confidenceScore`, `modelVersion`, `qualityMetrics`) decoupled from user-verified tread history so models can be re-evaluated without overwriting ground truth. |
| **Vehicles / Tyres → Maintenance** | `1 : N` / `M : N` | `maintenancelogs.vehicleId` + `tyreIds: [ObjectId]`. Stores `positionMap` for rotation swaps; each tyre also logs `positionHistory` entries so historical positions are never lost. |
| **Users → Notifications** | `1 : N` | `notifications.userId` (`ObjectId` ref `User`). Optional `vehicleId`/`tyreId` refs for deep linking; TTL index auto-prunes notifications after 90 days. |

---

## 3. Access Control & Historical Record Strategy

- **Authorization at Query Level:** Every user-owned document carries `userId`. Helpers in `src/utils/accessGuard.js` (`scopedFilter` and `assertOwnership`) enforce `{ userId: req.user.id }` on reads, updates, and deletes — blocking IDOR/BOLA cross-user access even if an attacker guesses another user's `ObjectId`.
- **Sensitive Field Protection:** `users.passwordHash` uses `select: false` and is stripped in `toJSON`.
- **Historical Preservation:**
  - Replaced tyres are transitioned to `status: "retired"` and `position: null` (never hard-deleted), preserving every pressure log, tread record, AI analysis, and maintenance entry linked to them.
  - Vehicles use soft-archival (`isArchived: true`) so historical spend and maintenance timelines stay intact.
  - Tyre rotations append entries to `positionHistory` instead of overwriting history.

---

## 4. Query Optimization & Indexing

- **No-COLLSCAN Dashboard Queries:** `{ vehicleId: 1, status: 1, position: 1 }` and `{ userId: 1, isArchived: 1 }` serve the garage and 4-wheel diagram directly from compound indexes.
- **Time-Series Sorting:** `{ tyreId: 1, recordedAt: -1 }`, `{ tyreId: 1, inspectionDate: -1 }`, and `{ tyreId: 1, analysisDate: -1 }` satisfy `sort({ date: -1 }).limit(N)` in index order.
- **Unread Inbox Counter:** `{ userId: 1, isRead: 1, timestamp: -1 }` powers unread badge count and sorted notification feed in one index scan.
- **Automatic Cleanup:** TTL indexes on `refresh_tokens.expiresAt` and `notifications.expiresAt` remove stale records in the background.
- **Unique Active Constraints:** Partial unique indexes enforce one active tyre per `(vehicleId, position)` and one active vehicle registration plate per user, while allowing retired records to share past plates/positions.

---

## 5. Sample Documents

### 1. User (`users`)
```json
{
  "_id": "676980000000000000000001",
  "name": "Gokul Kumar",
  "email": "gokul@example.com",
  "passwordHash": "$2a$12$e8xQ9k...hashedBcryptValue",
  "phoneNumber": "+919876543210",
  "profileImage": {
    "publicId": "tyretrack/profiles/u1",
    "url": "https://res.cloudinary.com/demo/image/upload/v1/tyretrack/profiles/u1.webp"
  },
  "role": "user",
  "isVerified": true,
  "isActive": true,
  "preferences": {
    "pressureUnit": "PSI",
    "distanceUnit": "km",
    "pushEnabled": true,
    "quietHoursStart": "22:00",
    "quietHoursEnd": "07:00",
    "pressureCheckIntervalDays": 14
  },
  "accountSettings": {
    "twoFactorEnabled": false,
    "timezone": "Asia/Kolkata",
    "language": "en",
    "emailAlertsEnabled": true
  },
  "createdAt": "2026-12-01T08:00:00.000Z",
  "updatedAt": "2026-12-23T14:20:00.000Z"
}
```

### 2. Vehicle (`vehicles`)
```json
{
  "_id": "676980000000000000000101",
  "userId": "676980000000000000000001",
  "name": "Daily Highway Sedan",
  "plate": "TN37AB1234",
  "make": "Honda",
  "model": "Civic",
  "year": 2023,
  "vehicleType": "sedan",
  "odometerKm": 24850,
  "recommendedFrontPsi": 33,
  "recommendedRearPsi": 32,
  "recommendedSparePsi": 60,
  "rotationIntervalKm": 10000,
  "alignmentIntervalKm": 20000,
  "healthScore": 88,
  "isArchived": false,
  "createdAt": "2026-12-01T08:15:00.000Z",
  "updatedAt": "2026-12-23T14:30:00.000Z"
}
```

### 3. Tyre (`tyres`)
```json
{
  "_id": "676980000000000000000201",
  "userId": "676980000000000000000001",
  "vehicleId": "676980000000000000000101",
  "position": "FL",
  "status": "active",
  "brand": "Michelin",
  "model": "Primacy 4 ST",
  "sizeSpec": "205/55 R16",
  "serialNumber": "MICH-2024-88412",
  "dotCode": "DOT 4B7R 2324",
  "manufacturedAt": "2024-06-05T00:00:00.000Z",
  "installedAt": "2025-01-10T00:00:00.000Z",
  "installedOdometerKm": 10000,
  "currentKm": 14850,
  "initialTreadMm": 8.0,
  "currentTreadMm": 5.8,
  "wearRateMmPer1000Km": 0.148,
  "estimatedRemainingKm": 28378,
  "lastPressurePsi": 29.5,
  "targetPressurePsi": 33,
  "positionHistory": [
    {
      "fromPosition": null,
      "toPosition": "RL",
      "odometerKm": 10000,
      "reason": "install",
      "changedAt": "2025-01-10T00:00:00.000Z"
    },
    {
      "fromPosition": "RL",
      "toPosition": "FL",
      "odometerKm": 20000,
      "reason": "rotation",
      "changedAt": "2026-08-14T10:30:00.000Z"
    }
  ],
  "purchaseCost": 9500,
  "createdAt": "2025-01-10T09:00:00.000Z",
  "updatedAt": "2026-12-23T14:30:00.000Z"
}
```

### 4. Pressure Record (`pressurelogs`)
```json
{
  "_id": "676980000000000000000301",
  "userId": "676980000000000000000001",
  "vehicleId": "676980000000000000000101",
  "tyreId": "676980000000000000000201",
  "pressurePsi": 29.5,
  "pressureValue": 29.5,
  "measurementUnit": "PSI",
  "targetPsiSnapshot": 33,
  "deviationPct": -10.6,
  "odometerKm": 24850,
  "temperatureState": "cold",
  "status": "caution",
  "note": "Checked before morning commute",
  "recordedAt": "2026-12-23T06:45:00.000Z",
  "createdAt": "2026-12-23T06:45:05.000Z",
  "updatedAt": "2026-12-23T06:45:05.000Z"
}
```

### 5. Tread Record (`treadrecords`)
```json
{
  "_id": "676980000000000000000401",
  "userId": "676980000000000000000001",
  "vehicleId": "676980000000000000000101",
  "tyreId": "676980000000000000000201",
  "treadDepthMm": 5.8,
  "imageUrl": "https://res.cloudinary.com/demo/image/upload/v1/tyretrack/u1/t201/scan1.webp",
  "wearPercentage": 34.4,
  "inspectionDate": "2026-12-20T09:15:00.000Z",
  "measurementMethod": "ai_image",
  "aiAnalysisId": "676980000000000000000501",
  "odometerKm": 24700,
  "notes": "Verified with coin guide overlay"
}
```

### 6. AI Analysis (`aianalyses`)
```json
{
  "_id": "676980000000000000000501",
  "userId": "676980000000000000000001",
  "vehicleId": "676980000000000000000101",
  "tyreId": "676980000000000000000201",
  "treadRecordId": "676980000000000000000401",
  "imageUrl": "https://res.cloudinary.com/demo/image/upload/v1/tyretrack/u1/t201/scan1.webp",
  "publicId": "tyretrack/u1/t201/scan1",
  "overlayUrl": "https://res.cloudinary.com/demo/image/upload/v1/tyretrack/u1/t201/scan1_overlay.webp",
  "detectedDamage": [
    {
      "type": "uneven_wear",
      "severity": "low",
      "confidence": 0.76,
      "bbox": [48, 112, 180, 96]
    }
  ],
  "treadCondition": "good",
  "estimatedTreadMm": 5.8,
  "wearPattern": "edge_wear",
  "confidenceScore": 0.87,
  "modelVersion": "tf-tyre-v1.2",
  "qualityMetrics": {
    "blurScore": 148.4,
    "brightnessScore": 129.0,
    "glareRatio": 0.04,
    "passed": true
  },
  "status": "completed",
  "analysisDate": "2026-12-20T09:15:02.000Z"
}
```

### 7. Maintenance Record (`maintenancelogs`)
```json
{
  "_id": "676980000000000000000601",
  "userId": "676980000000000000000001",
  "vehicleId": "676980000000000000000101",
  "type": "rotation",
  "tyreIds": ["676980000000000000000201", "676980000000000000000202"],
  "positionMap": { "FL": "RL", "FR": "RR", "RL": "FL", "RR": "FR" },
  "odometerKm": 20000,
  "performedAt": "2026-08-14T10:30:00.000Z",
  "cost": 1200,
  "currency": "INR",
  "serviceCenter": "Apex Tyre Care",
  "notes": "Cross-rotated and checked wheel balance"
}
```

### 8. Notification (`notifications`)
```json
{
  "_id": "676980000000000000000701",
  "userId": "676980000000000000000001",
  "vehicleId": "676980000000000000000101",
  "tyreId": "676980000000000000000201",
  "type": "pressure_alert",
  "title": "FL Tyre Under-Inflated",
  "description": "Measured 29.5 PSI vs recommended 33 PSI (-10.6%). Top up before highway driving.",
  "severity": "warning",
  "isRead": false,
  "readAt": null,
  "timestamp": "2026-12-23T06:45:06.000Z",
  "deliveryChannel": "both",
  "actionRoute": "/tyres/676980000000000000000201"
}
```
