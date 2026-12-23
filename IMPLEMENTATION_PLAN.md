# TyreTrack — Implementation Plan

## 1. Goal

**App Name:** TyreTrack  
**Package ID:** `com.example.tyretrack`  
**Working Folder:** `Source-Code/` (inside `Common-Template/`)  
**Target Platforms:** Android & Web (Chrome for development screenshots)

- **Statement:** A tyre health monitoring app that records tyre pressure checks, rotation dates, tread depth photos, and kilometres driven per tyre. It uses on-device image analysis to estimate remaining tread life, reminds drivers when to rotate, align, or replace tyres, and warns about unsafe pressure before long trips.
- **Outcome:** Drivers stay safer and extend the life of their tyres through timely pressure, rotation, and replacement alerts. Image-based tread analysis spots wear early, preventing breakdowns and unsafe long trips.
- **Authentication:** None (offline-first, no login required).

---

## 2. Screens & Bottom Navigation

### Bottom Navigation Bar (Material 3 `NavigationBar`)
1. **Dashboard** — Home overview with an interactive 4-wheel (+ spare) vehicle diagram, live status chips, active alerts, and quick actions.
2. **Check** — Record tyre pressure (PSI/bar), update kilometres driven, and upload/capture a tread depth photo for on-device image analysis and remaining life estimation.
3. **Maintenance** — Log rotation, alignment, balancing, and replacement events, with overdue/upcoming reminder cards and full service timeline.
4. **Trip Check** — Pre-trip safety inspector for long journeys (planned distance, load condition) that checks unsafe pressure, low tread, and overdue service before departure.

### Secondary / Detail Screens (pushed via navigation)
- **Tyre Detail** — Per-tyre profile with pressure history sparkline, tread depth photo gallery/metrics, km driven, brand/DOT code, wear rate, and manual tread override.
- **Settings & Vehicle Profile** — Vehicle name, recommended front/rear/spare pressure targets, pressure unit (`PSI`/`bar`), distance unit (`km`/`mi`), rotation & alignment intervals, theme mode (`System`/`Light`/`Dark`), and demo data reset.

---

## 3. Data Model & Offline-First Persistence

### Core Entities (`lib/data/models/`)
- **`VehicleProfile`**: `id`, `name`, `plate`, `odometerKm`, `recommendedFrontPsi`, `recommendedRearPsi`, `recommendedSparePsi`, `rotationIntervalKm`, `rotationIntervalDays`, `alignmentIntervalKm`, `alignmentIntervalDays`.
- **`Tyre`** (`position`: `FL`, `FR`, `RL`, `RR`, `SPARE`): `id`, `position`, `brand`, `model`, `sizeSpec`, `dotCode`, `installedAt`, `installedOdometerKm`, `currentKm`, `initialTreadMm`, `currentTreadMm`, `lastPressurePsi`, `lastCheckedAt`, `lastRotatedAt`, `lastRotatedKm`, `lastAlignedAt`, `lastAlignedKm`.
- **`PressureLog`**: `id`, `tyreId`, `pressurePsi`, `odometerKm`, `temperatureState` (`cold`/`warm`), `recordedAt`, `note`.
- **`TreadReading`**: `id`, `tyreId`, `estimatedDepthMm`, `remainingLifePercent`, `estimatedRemainingKm`, `wearZone` (`healthy`/`caution`/`replaceSoon`/`critical`), `imageRef` (local file path or web data/byte cache key), `contrastScore`, `edgeDensity`, `shadowRatio`, `confidenceLabel`, `isManualOverride`, `recordedAt`.
- **`MaintenanceLog`**: `id`, `type` (`rotation`/`alignment`/`balance`/`replacement`), `tyreIds`, `odometerKm`, `performedAt`, `cost`, `notes`.
- **`PreTripCheck`**: `id`, `plannedDistanceKm`, `loadMode` (`normal`/`heavy`), `verdict` (`safe`/`caution`/`unsafe`), `warnings`, `checkedAt`.
- **`AppSettings`**: `themeMode`, `pressureUnit`, `distanceUnit`, `hasSeededDemoData`.

### Local Persistence Approach
- **Storage layer:** `TyreRepository` interface backed by `LocalJsonStore` using `shared_preferences` (JSON-encoded collections). This works identically offline on **both Android and Chrome web** with zero SQLite web compatibility issues.
- **Image storage:** Store tread photo thumbnails as compressed base64 strings (or local file paths via `path_provider` on Android with byte fallback on web) inside a capped local store so photos persist offline across sessions.
- **State management:** `ChangeNotifier` / `ValueNotifier` controller (`TyreTrackController`) with lightweight `InheritedNotifier` (no heavy external dependencies required).
- **Seed data:** Preload a realistic 4-tyre + spare sample dataset on first launch (with one slightly under-inflated tyre and one approaching rotation interval) so alerts, charts, and trip warnings are immediately testable and visible.

### On-Device Image Analysis (`lib/domain/tread_analyzer.dart`)
- 100% offline pure-Dart pixel analysis (using the `image` package for JPEG/PNG decoding):
  1. Crops a central region-of-interest (ROI) where tread grooves sit.
  2. Converts to grayscale and computes **groove-to-rib luminance contrast**, **Sobel edge density**, and **dark-valley shadow ratio**.
  3. Maps those metrics into an estimated tread depth (`1.6 mm` – `8.0 mm`), `remainingLifePercent`, `estimatedRemainingKm` (based on `mm` lost per km driven, with a sensible fallback wear rate), and a confidence rating.
  4. Displays a clear disclaimer that image-based estimates are heuristic guidance and supports **manual tread depth override (mm)** for calibration against a physical gauge.

### Alert & Reminder Engine (`lib/domain/alert_engine.dart`)
- **Pressure alerts:** Warn if under-inflated (`>10%` below target), critically low (`>20%` below target), over-inflated (`>15%` above target), or axle imbalance (`>4 PSI` between left/right).
- **Tread alerts:** `<= 3.0 mm` = caution, `<= 2.0 mm` = replace soon, `<= 1.6 mm` = critical legal minimum.
- **Rotation reminder:** Overdue when `>= rotationIntervalKm` (default `10,000 km`) or `>= 180 days` since last rotation.
- **Alignment reminder:** Overdue when `>= alignmentIntervalKm` (default `20,000 km`) or `>= 365 days` since last alignment.
- **Pre-trip verdict:** Evaluates all active tyres against planned trip distance and load mode (`heavy` adds `+2 PSI` guidance) and returns `SAFE`, `CAUTION`, or `UNSAFE` with actionable items.

---

## 4. Theme & File Structure

### Material 3 Theme (`lib/core/theme/`)
- `useMaterial3: true` with both **Light** and **Dark** `ColorScheme`s generated from a deep automotive teal seed (`#0F766E` light, `#5EEAD4` dark accent).
- Semantic status tokens:
  - Safe / Healthy: `#15803D` (light) / `#4ADE80` (dark)
  - Caution / Due Soon: `#B45309` (light) / `#FBBF24` (dark)
  - Critical / Unsafe: `#B91C1C` (light) / `#F87171` (dark)
- Rounded `16 px` card surfaces, clear visual hierarchy, and `FontFeature.tabularFigures()` for PSI, mm, and km metrics.

### Planned `lib/` Folder Structure
```text
Source-Code/lib/
├── main.dart
├── app.dart
├── core/
│   ├── constants/
│   │   └── tyre_constants.dart
│   ├── theme/
│   │   ├── app_theme.dart
│   │   └── status_colors.dart
│   └── utils/
│       └── unit_formatter.dart
├── data/
│   ├── models/
│   │   ├── app_settings.dart
│   │   ├── maintenance_log.dart
│   │   ├── pre_trip_check.dart
│   │   ├── pressure_log.dart
│   │   ├── tread_reading.dart
│   │   ├── tyre.dart
│   │   └── vehicle_profile.dart
│   ├── repositories/
│   │   ├── local_tyre_repository.dart
│   │   └── tyre_repository.dart
│   └── seed/
│       └── sample_data.dart
├── domain/
│   ├── alert_engine.dart
│   ├── tread_analyzer.dart
│   └── tyre_track_controller.dart
├── shared/
│   └── widgets/
│       ├── app_shell.dart
│       ├── pressure_sparkline.dart
│       ├── status_badge.dart
│       └── tyre_wheel_diagram.dart
└── features/
    ├── dashboard/
    │   └── dashboard_screen.dart
    ├── check/
    │   ├── check_screen.dart
    │   └── tread_analysis_card.dart
    ├── maintenance/
    │   ├── maintenance_screen.dart
    │   └── maintenance_form_sheet.dart
    ├── trip_check/
    │   └── trip_check_screen.dart
    ├── tyre_detail/
    │   └── tyre_detail_screen.dart
    └── settings/
        └── settings_screen.dart
```

Planned tests (`Source-Code/test/`):
- `alert_engine_test.dart` — pressure, axle imbalance, tread thresholds, rotation/alignment overdue logic, and pre-trip verdicts.
- `tread_analyzer_test.dart` — synthetic high-contrast (deep groove) vs flat (worn) image inputs produce expected tread depth ordering and bounds.
- `repository_test.dart` — JSON serialization round-trip for all models.
- `widget_test.dart` — smoke test launching `TyreTrackApp`, switching bottom navigation tabs, and recording a pressure check.

---

## 5. Milestones (M1 – M6)

Each milestone is a working, analyzed, tested, commit-ready increment. Every commit checkpoint creates **2 commits** (primary change + `docs(changelog): record progression for <hash>`). Larger milestones can be split cleanly into 2 checkpoints to keep diffs small and reach ~20+ genuine commits by Step 5 without padding.

| Milestone | Scope / Deliverables | Checkpoints | Screenshot |
| :--- | :--- | :--- | :--- |
| **M1 — Foundation & Dashboard** | Material 3 light/dark theme, models, `LocalTyreRepository` with sample data, `TyreTrackController`, 4-tab `NavigationBar` shell, interactive 4-wheel Dashboard with status chips & quick actions. | 2 checkpoints (theme/models/repo + dashboard UI) | `assets/screenshots/01-dashboard.png` |
| **M2 — Pressure & Km Logging** | Check screen pressure & odometer form, unit conversion (PSI/bar, km/mi), cold/warm toggle, live validation against target PSI, persistence & dashboard refresh. | 1–2 checkpoints | `assets/screenshots/02-pressure-check.png` |
| **M3 — Tread Photo Analysis** | Photo capture/file picker (Android & Chrome), pure-Dart `tread_analyzer.dart` ROI contrast/edge/shadow estimator, visual result card (mm, % life, est. km left, confidence), manual mm calibration override, photo history save. | 2 checkpoints (analyzer + unit tests, then UI integration) | `assets/screenshots/03-tread-analysis.png` |
| **M4 — Maintenance & Reminders** | Rotation, alignment, balance, and replacement logging sheet; automatic tyre-position swap helper for rotations; overdue/upcoming reminder banners & filterable service timeline. | 1–2 checkpoints | `assets/screenshots/04-maintenance-reminders.png` |
| **M5 — Pre-Trip Safety Check** | Trip distance & load selector, real-time evaluation of pressure safety, axle imbalance, tread depth, and overdue service, `SAFE`/`CAUTION`/`UNSAFE` verdict banner, saved trip check log. | 1 checkpoint | `assets/screenshots/05-trip-check.png` |
| **M6 — Tyre Detail, Dark Mode & Polish** | Tyre Detail screen with custom pressure sparkline, tread timeline, brand/DOT metadata; Settings screen (targets, units, intervals, dark mode toggle, demo reset); accessibility/overflow polish & full test pass. | 2 checkpoints (tyre detail + settings/dark mode polish) | `assets/screenshots/06-tyre-detail-dark.png` |

---

## 6. Verification at Every Milestone

For each milestone M1 – M6:
1. Run `flutter analyze` inside `Source-Code/` → **0 errors** (fix any warnings introduced).
2. Run `flutter test` inside `Source-Code/` → **all tests passing** (paste real command output).
3. Run `flutter run -d chrome --web-port=8080`, keep Chrome focused & maximized, and capture the milestone screenshot to `assets/screenshots/NN-short-name.png`. If capture fails, record `"screenshot not captured"`.
4. List changed files and wait for user approval before staging/committing via `commit-progression-changelog-builder` (2 commits + push to `origin`).

---

## 7. Risks & Open Questions

1. **Flutter SDK missing (Step 1 finding):** `flutter` is not currently on `PATH` or in standard install directories (`C:\flutter`, `C:\src\flutter`, `~\flutter`). It must be installed and added to `PATH` before Step 3 (`flutter create`), Step 4 (`analyze`/`test`/`run`), and Step 5 (APK/AAB builds).
2. **Python missing (Step 1 finding):** `python` only resolves to the WindowsApps stub and fails to run. The helper script `setup/.agents/skills/commit-progression-changelog-builder/scripts/update_changelog.py` requires Python 3. Until Python is installed, `CHANGELOG.md` can either be updated directly in the exact template format or after installing Python.
3. **`adb` not on `PATH` & no device connected:** `adb.exe` exists at `C:\Users\GOKUL G\AppData\Local\Android\Sdk\platform-tools\adb.exe` with 0 attached devices. Chrome web (`-d chrome --web-port=8080`) will be used for screenshots; Android release builds (`apk` / `appbundle`) still require Flutter + Android SDK toolchain.
4. **OpenCode CLI missing:** `Common-Template/opencode.json` is valid and present, though the `opencode` CLI is not installed on this machine.
5. **Nested Git repository & branch name:** The workspace root `mobile application/` has an empty `.git` repo on `master`, while `Common-Template/` is the real template repo on branch **`main`** tracking `origin/main` (`https://github.com/SOCS-Elite-WR-2027/Common-Template.git`). Please confirm we should keep working and committing inside `Common-Template/` on `main` (rather than `master`).
6. **Heuristic vs. ML tread depth analysis:** Without a bundled ML dataset/model, `tread_analyzer.dart` uses deterministic on-device image contrast, edge density, and groove-shadow heuristics with manual gauge override. Confirm if this meets your requirement for Step 4.
7. **Keylogger check (Step 5):** `setup/keylogger/Windows/check.ps1` will be run in Step 5. If `klog_main.exe` is not built, Visual Studio "Desktop development with C++" is required to compile `klog_main.cpp`.
8. **Web camera limitation:** In Chrome, image capture opens a file picker instead of a live mobile camera; sample/uploaded tread photos can still be analyzed offline.
