# API changes needed for the Athar mobile app

This document lists what has to change in this Laravel project so the Athar mobile app (Expo / React Native, teacher role) can stop running on mock data.

- **Based on:** branch `dev` at `bde0632`, read on 2026-11-14. Nothing in this repo was changed.
- **Mobile scope covered:** sign-in, account switching, sessions home, attendance, student detail, memorization (حفظ), repetition (تكرار), settings/profile. The students list and statistics tabs are designed but not built yet; they are in [section 8](#8-later-students-list-and-statistics).
- **Method:** code reading only. Nothing here was run against a database. Where a finding is a judgement rather than a fact from the code, it says so.

## 1. Summary

The project has **no JSON API today**. Every route lives in `routes/web.php` or `routes/auth.php`, uses session auth, and returns Inertia pages or redirects. The business logic the app needs already exists (attendance, credits, repetitions, access scoping), so most of the work is exposing it, not writing it.

What is needed, in order of dependency:

1. **API foundation**: token auth with Sanctum, `routes/api.php`, JSON resources.
2. **About 20 endpoints** for the built screens ([section 4](#4-endpoints)).
3. **Refactors of existing code** so the web and API share logic, plus three behaviours that would be wrong if exposed as-is ([section 5](#5-changes-to-existing-code)).
4. **Push notifications**, which the settings screen assumes and the backend has explicitly deferred ([section 4.9](#49-notification-preferences-and-push)).

Eleven product decisions block or shape this work. They are collected in [section 6](#6-decisions-needed); the three that affect the most code are:

| Decision | Why it matters |
| --- | --- |
| Login by email or by username | The app's login field is labelled "إسم المستخدم". The backend only has `email`. |
| Rating scale | The app shows 4 ratings; the backend stores 5 with different meanings. No clean 1:1 mapping exists. |
| Can a recorded status be removed | The app lets a teacher un-tap a status. The backend can only change a status, never delete one. |

## 2. Current state

Facts taken from the code, with the files they come from.

### Stack

- Laravel **13.8**, Inertia **3.1**, Sanctum **4.3.2** (from `composer.lock`). Note that `CLAUDE.md` still says Laravel 11 and Inertia v2.
- Sanctum is required in `composer.json` but **not set up**: `User` does not use `HasApiTokens`, there is no `personal_access_tokens` migration, no `config/sanctum.php`, no `routes/api.php`, and `bootstrap/app.php` registers only `web`, `commands` and `health`.
- Tests are Pest on in-memory SQLite (`tests/Feature`).

### Auth

- Login is **email + password** (`app/Http/Requests/Auth/LoginRequest.php`), throttled to 5 attempts per `email|ip`.
- A user with `status = 'pending'` is logged straight back out (`AuthenticatedSessionController::store`).
- `must_change_password` is enforced by the `force-password` middleware, which **redirects** to a web page (`app/Http/Middleware/ForcePasswordChange.php`).
- Roles are `admin`, `moderator`, `staff`, `teacher` (`users.role`). `AdminMiddleware` allows only `admin`.
- Guardians (`guardians` table) have no login.

### Access scoping

`User::canAccess($clubId, $categoryId)` and `User::constrainQuery($query)` implement per-club and per-category access (`club_user` and `category_club_user` pivots; admins see everything). Every API endpoint below must go through these. They are already well covered by `CategoryAccessScopingTest` and `PersonnelCategoryAccessTest`.

### Sessions, attendance, repetitions

| Concept | Where | Notes |
| --- | --- | --- |
| Session | `program_sessions` | `session_date` (date), `start_time`/`end_time` (time, nullable), `status` in `scheduled, completed, canceled`, `is_optional`. No session number column. |
| Roster | `ProgramSessionController::attendance` | Not stored. Computed as active students in the program's club + category (+ group if the program has one), plus anyone who already has an attendance row. |
| Attendance | `attendances` | One row per session + student. `status` in `present, absent, excused, late_excused, kicked`. Also holds memorization: `hizb_id`, `thoman_id`, `memorization_rating`, `memorization_remark`, and the reason in `excusedReason`. |
| Credits | `RecordAttendanceAction` | Every status except `excused` deducts one session credit, unless the session is optional or the student has unlimited sessions. |
| Repetition | `repetitions` + `repetition_thumns` | One `repetitions` row per tested hizb, replaced wholesale per session + student by `RecordRepetitionsAction`. |
| Ratings | `convert_rating_columns_to_string` migration | Both rating columns are now strings accepting `good, great, mid, bad, not_memorized`. |

There is **no endpoint that lists sessions across programs**. Sessions are only reachable through one program's page (`ProgramController::show`).

### Notifications

`app/Notifications/Registry.php` defines four types. `notification_preferences` already has a `push` column, but `NotificationPreferenceController::update` hard-codes `'push' => false` with the comment "Push channel deferred until mobile app ships". There is no push channel class and no device-token storage.

## 3. Foundation

1. **Install the API scaffolding.** `php artisan install:api` should create `routes/api.php`, publish the `personal_access_tokens` migration and register the API routes in `bootstrap/app.php`. Then add `Laravel\Sanctum\HasApiTokens` to `User`.
2. **Version the routes** under `/api/v1`, per the project guideline to default to API versioning.
3. **Use Eloquent API Resources** for every response. Do not return models directly: `HandleInertiaRequests` currently shares the whole `User` model, which is fine for a first-party web page but not for an API.
4. **Put controllers under** `app/Http/Controllers/Api/V1/` and validation in Form Requests, following the existing `StoreRepetitionsRequest` style (array rules, Arabic messages).
5. **Password-change gate for the API.** `force-password` redirects, which is useless to a mobile client. Add an API middleware that returns `403` with a machine-readable code when `must_change_password` is true, exempting the change-password and logout endpoints.
6. **Error shape.** Keep Laravel's defaults: `422` with `errors` keyed by dotted path, `401`, `403`, `404`. The app will send `Accept: application/json`. The existing Arabic messages (for example `"sections.{$i}.hizb_id"`) can be shown to the user as they are.
7. **Dates and times.** Return `session_date` as `Y-m-d` and times as `H:i`. The web controllers currently mix `d/m/Y` (`ProgramController::show`) and `Y-m-d`; the API should use one.

## 4. Endpoints

All paths are under `/api/v1`. All except 4.1 and the login and forgot-password calls require `auth:sanctum`.

### 4.1 Server discovery

Each association runs its own deployment, and the app's first screen asks for the server link (typed or scanned as a QR code). The app needs a public endpoint to confirm the link points at an Athar server before showing the login form.

`GET /server` (public, throttled)

```json
{
  "name": "نادي القرآن الكريم – الرياض",
  "api_version": 1,
  "timezone": "Asia/Riyadh",
  "login_field": "email"
}
```

- `name` from `config('app.name')`.
- `timezone` from `config('app.timezone')`. The app needs it to decide whether a session is running now, because session dates and times are stored as local wall-clock values. Check that `APP_TIMEZONE` is set in production; the default in `config/app.php` is `UTC`.
- **QR code content:** the plain base URL of the deployment (`APP_URL`). A place in the admin UI to display that QR code is a web change, not an API one.

### 4.2 Auth

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/login` | Returns a token and the user. |
| POST | `/auth/logout` | Revokes the current token. |
| GET | `/me` | The signed-in user. |
| POST | `/auth/forgot-password` | Sends the existing reset email. |
| PUT | `/auth/password` | Changes the password; clears `must_change_password`. |

`POST /auth/login`

```json
{ "email": "teacher@example.com", "password": "…", "device_name": "Pixel 8" }
```

```json
{
  "token": "1|…",
  "user": {
    "id": 12,
    "name": "أبو بكر",
    "last_name": "الصديق",
    "email": "teacher@example.com",
    "role": "teacher",
    "must_change_password": false,
    "clubs": [{ "id": 1, "name": "نادي القرآن الكريم – الرياض" }]
  }
}
```

- Reuse the throttling in `LoginRequest` (extract `ensureIsNotRateLimited` and `throttleKey` so both logins share them).
- Reject pending users with `422` and the same Arabic message the web uses.
- `clubs` is `User::accessibleClubs()`. The profile screen design shows one club name; a user can have several, and an admin has all of them.
- **Multiple accounts** need nothing server-side. The app keeps one token per server.
- **Forgot password:** call `Password::sendResetLink` as `PasswordResetLinkController` does. The reset itself can stay on the web page the email links to. The app currently shows only a "contact your association" message.

### 4.3 Reference data

`GET /quran/ahzab` returns the 60 ahzab with their athman (`id`, `number`, `start`). The app needs the real ids: its pickers currently work with numbers 1–60 and 1–8, while every write endpoint validates `exists:ahzab,id` and `exists:athman,id`. The data never changes, so it can be cached hard on both sides.

### 4.4 Sessions list

`GET /sessions`

| Query | Meaning |
| --- | --- |
| `from`, `to` | Date range, `Y-m-d`. |
| `program_id` | Optional filter (the chips on the home screen). |
| `order` | `asc` or `desc` by date then start time. |
| `per_page`, `page` | Pagination. |

```json
{
  "data": [
    {
      "id": 157,
      "session_date": "2026-08-16",
      "start_time": "13:30",
      "end_time": "16:30",
      "status": "scheduled",
      "is_optional": false,
      "program": { "id": 3, "name": "البرنامج الصيفي الأول" },
      "club": { "id": 1, "name": "…" },
      "category": { "id": 2, "name": "…" },
      "group": null,
      "attendance_count": 5,
      "expected_count": 7
    }
  ],
  "meta": { "server_time": "2026-08-16T14:00:00", "total": 12 }
}
```

- Scope with `whereHas('program', fn ($q) => $user->constrainQuery($q))`.
- `attendance_count` via `withCount('attendances')`; `expected_count` the same way `ProgramController::show` computes it. Be aware that for past sessions this is the **current** roster size, not the size on the day.
- Exclude `canceled` sessions by default.
- The app works out "running now", "next", "upcoming" and "past" itself from `server_time` and the two times. `start_time` and `end_time` are nullable; the app needs to be told how to treat a session with no times (today's sessions with no times cannot be "running now").

`GET /programs` returns `id` and `name` for the filter chips, through `constrainQuery`.

### 4.5 Attendance sheet for one session

`GET /sessions/{session}`

```json
{
  "session": { "id": 157, "session_date": "2026-08-16", "start_time": "13:30", "end_time": "16:30", "status": "scheduled", "is_optional": false },
  "program": { "id": 3, "name": "…", "group": null },
  "students": [
    {
      "id": 1,
      "first_name": "نذير",
      "last_name": "مصطفاوي",
      "group": { "id": 4, "name": "أ" },
      "is_deleted": false,
      "attendance": {
        "status": "present",
        "reason": null,
        "hizb_id": 12,
        "thoman_id": 93,
        "memorization_rating": "great",
        "memorization_remark": null
      },
      "memorization": { "total_hizbs": 15, "percentage": 25.0, "direction": "descending", "last_hizb_ascending": null, "last_hizb_descending": 46 },
      "repetition": { "tested_hizbs": 8, "percentage": 13.3 },
      "repetitions": []
    }
  ]
}
```

- `attendance` is `null` for a student with no row yet.
- `memorization` is `Student::calculateDualDirectionProgress()`.
- `repetition.tested_hizbs` is the count of `Student::testedHizbs()`. The percentage out of 60 is a new definition; the backend does not compute one today.
- `repetitions` is this session's saved sections, in the shape of 4.7.
- The same list feeds the listener (المستظهر) picker, so no separate `attendees` array is needed.

### 4.6 Recording attendance

The app saves each tap immediately, one student at a time, so it needs a per-student call. The existing bulk route can stay for the web.

| Method | Path | Body |
| --- | --- | --- |
| PUT | `/sessions/{session}/attendances/{student}` | `{ "status": "late_excused", "reason": "ازدحام" }` |
| DELETE | `/sessions/{session}/attendances/{student}` | none (see decision 3) |
| PUT | `/sessions/{session}/attendances/{student}/memorization` | `{ "hizb_id": 12, "thoman_id": 93, "rating": "great", "remark": "…" }` |

- The status call must **not touch memorization fields**, and the memorization call must not touch status. `RecordAttendanceAction` cannot do that today; see 5.1.
- `reason` maps to the `excusedReason` column (max 255). The web already uses it for every status that needs a reason, under two different request keys (`excusedReason` in the single route, `reason` in the bulk route). The API should use `reason`.
- Each call returns the updated student object from 4.5, so the app can refresh progress and credits from one response.

### 4.7 Recording repetition

`PUT /sessions/{session}/students/{student}/repetitions`

```json
{
  "sections": [
    {
      "hizb_id": 1,
      "tester_user_id": 12,
      "tester_student_id": null,
      "overall_rating": "good",
      "remark": null,
      "thumns": [
        { "thoman_id": 1, "result": "good" },
        { "thoman_id": 2, "result": "bad", "mistakes_count": 1, "note": "نسيان آية 12" }
      ]
    }
  ]
}
```

This is `StoreRepetitionsRequest` with `student_id` moved into the URL, and `RecordRepetitionsAction` unchanged. The request's `different:student_id` rule on `tester_student_id` (a student cannot test themselves) has to be rewritten against the route parameter. The app's model already matches the payload:

| App | Backend |
| --- | --- |
| A "مقطع" (segment) | One `repetitions` row |
| Listener: supervisor or a classmate | `tester_user_id` or `tester_student_id` |
| Cell state صح / خطأ | `result` `good` / `bad` |
| Cell state تخطي or فارغ | No `repetition_thumns` row |
| Mistake counter and per-thumn note | `mistakes_count`, `note` (kept only for `bad`) |

Two existing rules the app does not respect yet, and needs data for:

- **Memorized envelope.** `guardEnvelope` rejects a hizb outside what the student has memorized. The app's hizb stepper offers 1–60. The `memorization` block in 4.5 gives the app what it needs to restrict the picker.
- **A student with no envelope** (both `last_hizb_*` null) can never pass that guard. The app should disable "تسجيل تكرار" for them rather than let every save fail.

### 4.8 Student detail

`GET /students/{student}`, authorised with `canAccess($student->club_id, $student->category_id)`.

The design's sheet shows the fields below. Only some exist.

| Shown in the app | Backend today |
| --- | --- |
| Memorization %, "15/60 حزب" | `calculateDualDirectionProgress()` |
| Repetition %, "8/60 حزب" | Count of `testedHizbs()`; percentage is a new definition |
| Recent activity list | `ProgramSessionController::recentActivitiesFor()` (private; move it, see 5.4) |
| Attendance days "18/20", 90% | Not computed. Needs a definition: which statuses count as attended, and out of what |
| Overall rating "جيد" | Not stored. Needs a rule or should be dropped |
| Weekly memorization "12 صفحة" | The backend tracks ahzab and athman, never pages |
| Weekly repetition "6 أجزاء" | Not computed |
| Trend arrow on the card (↑ ↓ —) | Not computed |

The recent-activity rows available are `type`, `date`, `hizb_number`, `thoman_number`, `rating`, `count`. The design's text ("الجزء 3 – الثمن 5 · 5 صفحات") will have to be reworded around hizb and thumn.

### 4.9 Notification preferences and push

The settings screen has two toggles:

| Toggle in the app | Backend |
| --- | --- |
| تنبيه قبل الحصص — 30 minutes before a session starts | No such notification type |
| تذكير تسجيل الحضور — when each session starts | No such type. The nearest, `session_attendance_pending`, fires 24 hours **after** a session with no attendance |

Both are only useful as push notifications. Delivering them needs all of:

1. Two new types in `Registry`.
2. A `device_push_tokens` table (`user_id`, `token`, `platform`, `last_used_at`) and `POST` / `DELETE /me/push-tokens`.
3. A push channel (Expo's push service is the simplest fit for this app) added to each notification's `via()`.
4. Removing the hard-coded `'push' => false`, and `GET` / `PUT /me/notification-preferences`.
5. A more frequent schedule: `notifications:scan` runs hourly in `routes/console.php`, which cannot hit "30 minutes before".

This is the largest single item and is independent of everything else. The app's toggles can stay local-only until it is done.

## 5. Changes to existing code

### 5.1 `RecordAttendanceAction` overwrites fields it was not given

`execute()` calls `updateOrCreate` with all of `hizb_id`, `thoman_id`, `excusedReason`, `memorization_rating` and `memorization_remark`, defaulting each to `null`. Any call that omits them clears them. That makes a status-only API call impossible without wiping the student's memorization for that session.

It also looks like an existing web bug, from reading the code (not reproduced): `saveAll` in `resources/js/Pages/Dashboard/Sessions/Attendance.tsx` posts `status`, `hizb_id`, `thoman_id` and `reason` to the bulk route but not the two memorization fields, so pressing save-all after rating a student would null the rating.

**Change:** only write the keys the caller passed. Split the action into "set status" and "set memorization", or accept a partial payload.

### 5.2 Opening the attendance page marks the session completed

`ProgramSessionController::attendance` runs `$session->update(['status' => 'completed'])` on every `GET`. An API `GET` must not do this: the app opens sessions to look at them, and `PendingAttendanceNotifier` relies on `status != 'completed'` to find sessions nobody recorded. Decide when a session really becomes completed (first attendance write, full roster recorded, or an explicit action) and do it there.

### 5.3 Writes do not check the student belongs to the session

`recordAttendance`, `recordAttendanceBulk` and `recordRepetitionsBulk` authorise the **session** and then load the student with `Student::findOrFail`. A user with access to one session can record attendance or repetitions for any student id, including students in clubs they cannot access. Add a roster check (or at least `canAccess` on the student) in the shared action before exposing these as an API. `tester_student_id` has the same gap.

### 5.4 Logic that lives in the controller

To share it between the Inertia page and the API, move out of `ProgramSessionController`:

- the roster query in `attendance()` (the `Student::withTrashed()…` block) into a query class or a `ProgramSession` method;
- the per-student mapping closure into an API Resource;
- `recentActivitiesFor()` onto `Student`, next to `testedThumns()` and `testedHizbs()`.

### 5.5 Query count on the attendance page

Per student, `attendance()` runs `testedThumns()`, `testedHizbs()`, two queries in `recentActivitiesFor()` and, sometimes, `Group::withTrashed()->find()`. That is at least four extra queries per student. It is tolerable on the web page; the API sheet in 4.5 deliberately leaves the history out and serves it from 4.8 instead.

### 5.6 `recordAttendance` hides validation errors

The single-student route wraps validation in `try { … } catch (\Throwable)` and returns a generic flash message, so a `ValidationException` never reaches the client. Do not copy this into the API controller; let `422` through as `recordRepetitionsBulk` already does.

### 5.7 Thumn is not checked against hizb for memorization

`RecordRepetitionsAction::guardThumnHizbMatch` ensures a thoman belongs to the chosen hizb. Attendance has no such check, so a memorization record can pair hizb 12 with a thoman from hizb 40. Add the same guard to the memorization write.

### 5.8 Memorization and status are inconsistent

The web shows the memorization control for `present` and `late_excused` (`Attendance.tsx`, around line 563), but `RecordAttendanceAction` only advances the student's `last_hizb_*` when the status is exactly `present`. Pick one rule and apply it in the action.

## 6. Decisions needed

| # | Question | Options | Recommendation |
| --- | --- | --- | --- |
| 1 | Login identifier | (a) Keep email and relabel the app field. (b) Add a unique `username` column and accept either. | (a). No schema change, and invitations already go by email. |
| 2 | Rating scale. App: ممتاز، جيد جداً، جيد، مقبول. Backend: `great` (جيد جدا), `good` (جيد), `mid` (متوسط), `bad` (ضعيف), `not_memorized` (لم يحفظ). | (a) App adopts the backend's five. (b) Backend adds `excellent`. (c) A lossy mapping. | (a). The web UI, statistics and the "all-or-amber" dot logic already depend on the five values. |
| 3 | Removing a recorded status | (a) Add the `DELETE` in 4.6, refunding the credit. (b) App stops allowing it. | (b) is less work. (a) needs a decision on what happens to that student's memorization and repetitions for the session. |
| 4 | Memorization before a status is set. The attendance row needs a status. | (a) Reject with `422`. (b) Create the row as `present`, as the web modal's default implies. | (a), with the app disabling the buttons until a status that allows memorization is chosen. |
| 5 | "الجلسة 157" in the app. There is no session number. | (a) Show the id. (b) Number sessions within their program. (c) Show the date instead. | Product call. The mock uses the id. |
| 6 | When a session becomes `completed` | See 5.2. | First attendance write, which matches how the notifier already reasons. |
| 7 | Sessions without times | How should the app place them (running, upcoming)? | Treat as all-day on their date. |
| 8 | Student detail numbers | Define or drop: attendance ratio, overall rating, weekly rates, trend. | Drop pages and weekly rates for the first version; define the attendance ratio. |
| 9 | "الجزء" field in the app's memorization form | The backend stores hizb + thumn. | Relabel the app field to الثمن. |
| 10 | Clubs on the profile | The design shows one; a user can have many. | Return the list; the app shows the first and a count. |
| 11 | Guardian (ولي أمر) accounts | One design frame shows a parent dashboard with a "switch to staff" button. Guardians cannot log in today. | Out of scope for now; it is a separate feature. |

## 7. Schema changes

| Change | Needed for | Notes |
| --- | --- | --- |
| `personal_access_tokens` | Token auth | Published by Sanctum. |
| `device_push_tokens` | Push (4.9) | New table. |
| `users.username` | Only if decision 1 is (b) | Unique, nullable while existing users are migrated. |

No other tables need to change for the built screens. Remember the project rule that migrations must run on SQLite: no `CHECK` constraints and no raw `ENUM` changes.

## 8. Later: students list and statistics

Designed, not yet built in the app. Listed so the API can be shaped with them in mind.

**Students tab.** A searchable list sortable by name, memorization and attendance; each row shows memorization %, repetition %, attendance % and a rating label. `StudentResourceController::index` already has the search and name sort, but returns none of the three percentages, and sorting by a computed percentage will need either stored columns or a subquery. Proposed: `GET /students?search=&sort=name|memorization|attendance&per_page=`.

**Statistics tab.** Average memorization, average repetition, attendance rate, per-program progress ("33/39 حصة" with date range and category), rating distribution, and a student ranking. `StatisticsController` computes related figures (`getAttendanceStats`, `getProgressStats`), but it is behind `AdminMiddleware` and its helpers are private. A teacher-scoped summary is needed: `GET /statistics/summary`, constrained by `constrainQuery`.

## 9. Tests to add

Following the existing Pest conventions, under `tests/Feature/Api/V1/`:

- Login: success, wrong password, pending user, throttling, `must_change_password` gate.
- Scoping: a user without access to a club gets `403` on its sessions and students, and its sessions are absent from the list. Mirror `CategoryAccessScopingTest`.
- Attendance: status write leaves memorization untouched (5.1); credit deduction and refund on status change; optional sessions do not deduct; student outside the roster is rejected (5.3).
- Memorization: thoman must belong to the hizb (5.7).
- Repetitions: the cases in `RepetitionTest` again through the API route.
- Sessions list: date filters, program filter, canceled sessions excluded.

## 10. Suggested order

1. Foundation (section 3) with login, logout and `/me`.
2. The 5.1 and 5.3 fixes, since the write endpoints depend on them.
3. Read endpoints: `/server`, `/quran/ahzab`, `/programs`, `/sessions`, `/sessions/{session}`.
4. Write endpoints: attendance status, memorization, repetitions.
5. Student detail.
6. Push notifications.
7. Students list and statistics.

Steps 1 to 4 are enough to replace the mock data behind the sessions and attendance screens.
