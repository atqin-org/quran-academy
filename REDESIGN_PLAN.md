# Athar redesign plan: web and mobile

Source of the design: `figma/` (Design System v2.2, boards 00 to 09). Boards 10 and 11 are archive and reference only and are not used.

**Ground rule:** the redesign changes the look and feel only. The business logic already in Laravel is correct and stays exactly as it is, with no exceptions. Where Figma shows a different rule, it is ignored; section 2 lists those places. No phase changes a business rule, an Action, a permission or a migration.

## 1. Repository

| Path | What it is |
| --- | --- |
| `/` | Laravel + Inertia web app, unchanged. `deploy.sh`, `nixpacks.toml` and CI all expect it at the root. |
| `mobile/` | The Expo app, copied from `C:\Users\NTIC\Code\athar app`, including its 3 uncommitted changes. Has its own `package.json` and lockfile. |

The two are **not** npm workspaces. The web uses its own React 19 version and `mobile/` pins the exact one React Native needs; sharing `node_modules` would mix them, and the production server would install all of Expo on each deploy.

Run mobile commands from `mobile/` (`npm ci`, `npx expo start`).

Set up in phase 0:

- `figma/` and `fonts/` (the owner's Thmanyah originals, not used by the apps) are in `.gitignore`.
- `.github/workflows/mobile.yml` typechecks and lints `mobile/`. The Laravel job skips changes that touch only `mobile/`.
- The website and the app are released separately, by the files a commit touches: files under `mobile/` release the app (`mobile-v…`, with the APK), other files release the website (`v…`). See `mobile/README.md`.

## 2. Where Figma and Laravel disagree

### 2.1 Same feature, different rule: keep Laravel's rule, use Figma's look

| # | Topic | Figma shows | Laravel does (what we build) | Effect on the UI |
| --- | --- | --- | --- | --- |
| 1 | **Pricing** | Price per session; quick picks of 4, 8, 12, 16 sessions | Monthly fee (`students.subscription`). Credits = months paid × the category's sessions per month | Keep the card layout. Label "الاشتراك الشهري". Quick picks are 1, 2, 3 months. Summary shows months, sessions added and balance after payment |
| 2 | **What uses a credit** | Only present and late | Every status except `excused`. Optional sessions and exempt students use none | Reword the helper text. Absent and expelled show −1 in the ledger |
| 3 | **Insurance end date** | 31 August | 31 October; renewable only in its last month or after it expires. Fixed at 200 د.ج | Show the server's date. Disable the tab with the reason when renewal is not open |
| 4 | **Memorization** | A range, from thumn to thumn | One hizb and one thumn per session | One picker instead of two, in the same stepper style |
| 5 | **Repetition on mobile** | A range inside a section | One hizb per section, with a result per thumn, limited to what the student has memorized | Use the web layout (W15): hizb, listener, 8 thumns, rating |
| 6 | **Thumn states** | Empty and skipped are different | Both mean "no row" | Cycle correct → error → skipped. A skipped thumn comes back as empty |
| 7 | **Rating when saving** | Required (M09-1) | Optional | No blocking error. Show server errors in that style |
| 8 | **Listener (المستظهر)** | Open question on the decisions board | The signed-in user or another student on the session's roster | Picker with those two groups |
| 9 | **Login** | Username | Email | Label "البريد الإلكتروني" |
| 10 | **Who can add students and take payments** | Not teachers | Anyone with access to the student's club and category | Web keeps these actions for teachers. No permission change |
| 11 | **Duplicate student** | Can continue with "إنه طالب آخر" | Always refused, archived students included | Show the M36 sheet without the "continue" button |
| 12 | **Undo after saving attendance** | Always offered | A recorded status can be changed but not removed | Offer undo only when there was an earlier value to go back to |
| 13 | **Role names** | مشرف عام, مشرف, معلم, مساعد | `admin`, `moderator`, `teacher`, `staff` | Use Figma's words as labels. One shared label map; today the code has several versions |
| 14 | **Confirm before deleting** | Program dialog suggests ending the program instead | Delete works today | Keep delete, use the new dialog |

### 2.2 In Figma but not in Laravel: leave out

These need new backend rules, so they are not part of a redesign. The layouts must look finished without them.

- **Parent accounts**: the whole parent app (M16 to M19, M24 to M28, the parent tablet board) and the "من أنت؟" step (M03, T11). Guardians cannot log in.
- **Payments**: cancel or undo a payment, receipt number, first payment at registration.
- **Alerts**: low balance, missing documents, repeated absence, achievements. The six existing types stay.
- **Numbers the server does not compute**: trend arrows, hizbs per week over 8 weeks, "last activity" for staff. The web student page keeps its existing progress chart, restyled.
- **Club switcher in the sidebar**: there is no app-wide club filter. The per-page club filters stay.
- **Export on programs, clubs and staff**: only student and group-attendance exports exist.
- **Completion certificate** (brand board).

### 2.3 In Laravel but not in Figma: keep, style with the new components

Activity logs, database backup, notification types, staff invite settings, forgot and reset password, forced password change, invitation page, email verification, merge duplicate students, attendance export dialog, changing a student's memorization direction from the attendance page, and session edit and cancel.

## 3. Design foundation

### Colour

Black, white and greys carry the interface. Colour is a small signal (an icon, a dot, a word), never a filled surface, and never the only signal.

The labels on the colour board are out of date: it prints `success/bg = green/50`, but the swatch and every screen use grey. The values below were sampled from the swatches and match the audit board.

| Token | Light | Dark |
| --- | --- | --- |
| `bg/canvas` · `surface` · `surface-raised` | `#FAFAFA` · `#FFFFFF` · `#FFFFFF` | `#111113` · `#18181B` · `#27272A` |
| `bg/subtle` · `muted` · `inverse` | `#F4F4F5` · `#EDEDEF` · `#18181B` | `#27272A` · `#3F3F46` · `#F4F4F5` |
| `fg/default` · `secondary` | `#18181B` · `#3F3F46` | `#FAFAFA` · `#D4D4D8` |
| `fg/muted` · `subtle` | `#52525B` · `#6E6E77` | `#A1A1AA` · `#8E8E97` |
| `border/default` · `subtle` · `strong` · `focus` | `#E4E4E7` · `#EDEDEF` · `#D4D4D8` · `#18181B` | `#27272A` · `#27272A` · `#3F3F46` · `#F4F4F5` |
| `action/primary` · `hover` · `fg` | `#18181B` · `#3F3F46` · `#FAFAFA` | `#F4F4F5` · `#E4E4E7` · `#18181B` |
| `action/danger` · `hover` | `#DC2626` · `#B91C1C` | `#EF4444` · `#F87171` |
| All status, attendance and rating **backgrounds / borders** | `#F4F4F5` / `#E4E4E7` | `#27272A` / `#3F3F46` |
| Present, success, very good: **text / dot** | `#15803D` / `#16A34A` | `#4ADE80` / `#22C55E` |
| Absent, danger, weak | `#B91C1C` / `#DC2626` | `#F87171` / `#EF4444` |
| Excused, warning, average | `#C2410C` / `#EA580C` | `#FB923C` / `#F97316` |
| Late, info | `#1D4ED8` / `#2563EB` | `#60A5FA` / `#3B82F6` |
| Expelled | `#3F3F46` / `#3F3F46` | `#D4D4D8` / `#A1A1AA` |
| Rating "good" · "not memorized" (text) | `#3F3F46` · `#71717A` | `#D4D4D8` · `#A1A1AA` |
| Progress: memorization · repetition · track | `#18181B` · `#71717A` · `#EDEDEF` | `#F4F4F5` · `#A1A1AA` · `#27272A` |

This replaces the current "memorization = emerald, repetition = amber" colours. The "all-or-amber" logic for the combined repetition dot stays; only its shades change.

### Type, shape, motion

- **Headings and large numbers:** Noto Naskh Arabic (500, 700), standing in for Figma's Thmanyah Serif Display (see section 6). **Text:** IBM Plex Sans Arabic (400, 500, 600), loaded the way each app already does. **Quran:** Amiri Quran. **Codes:** IBM Plex Mono.
- **Sizes:** H1 30/42, H2 24/34, H3 20/30, H4 18/28, H5 16/24. Body 16/28, 14/24, 13/22, 12/20. Numbers 40/48, 28/36, 20/28, 14/20. Mobile body text is 16 and nothing is below 12.
- **Radius:** 4, 6, 8, 12, 16, 20, 28, full.
- **Controls:** buttons, icon buttons and chips are 36 (sm) or 44 (md). Main mobile actions are 48. Tap targets are at least 44, with 8 between them.
- **Motion:** 100, 160, 220, 320 ms. Standard curve `(0.2, 0, 0, 1)`, enter `(0.22, 1, 0.36, 1)`, exit `(0.4, 0, 1, 1)`. All motion off with "reduce motion".
- **Icons:** Lucide, stroke 1.75.

## 4. Phases

All phases are done. Nothing is committed yet.

### Phase 0: repository and tokens (done 2026-12-17)

- **Web:** tokens in `resources/css/app.css`, mapped in `tailwind.config.js`. The shadcn names point at the new values, so every page already uses the new greys, radii and fonts.
- **Mobile:** tokens in `mobile/src/theme/tokens.ts` in light and dark, read through `useTheme()`. The old `colors.*` names are kept, mapped to the new palette, until phases 5 and 6 rebuild the screens that use them.
- `tests/Unit/DesignTokensTest.php` fails if the web and mobile values differ.
- Vector logo, app icons and star pattern. The pattern replaced the photo behind the web pages. The photo on the mobile sign-in screen goes in phase 6.
- Figtree and Alexandria are gone from both apps.
- The shadow values are estimates: the board shows the shadows but not their numbers.

### Phases 1 to 4: web (done 2026-12-18)

Every page the server renders is rebuilt on the new components, in light and dark and down to 390 px wide.

- **Components:** `resources/js/Components/ui/*` restyled; shared pieces in `resources/js/Components/shared/`.
- **One source for labels and colours:** `resources/js/lib/domain.ts` holds the attendance statuses, ratings, roles and balance states. It replaced five role maps that disagreed with each other.
- **No fixed colours left:** all 828 are gone, and `tests/Unit/DesignTokensTest.php` fails if one comes back.
- **Shell:** sidebar, page header with breadcrumbs, notification panel, sign-out confirmation, dark mode switch in the account menu (follows the device by default).
- **Pages:** sign-in and the other account pages, students, profile, add and edit student, payment, attendance with memorization and repetition, programs (create and edit share one 3-step form), clubs, category settings, groups, staff, statistics, profile, notifications, logs, backup, notification types, invite settings, and an error page for 403, 404, 419, 500 and 503.
- **Removed:** the Breeze starter components and pages that nothing rendered.

Read-only data added for the new screens, with tests: the student profile receives the balance, the last payment and the latest sessions; the attendance and program pages receive the program name.

Bugs fixed on the way, none of them a rule change:

- "حفظ التغييرات" on the attendance page sent each student's hizb as it was when the page loaded, so it could overwrite memorization recorded a moment earlier in the dialog.
- The dark-mode browser icon never showed: both logo files were identical.
- Progress bars filled from the left; they now fill from the right.
- The progress dialog showed `good` as "ممتاز" and `mid` as "جيد".
- The row checkboxes in the students table did nothing and are gone.

### Phases 5 to 7: mobile (done 2026-12-18)

Every screen of the mobile app is rebuilt on the new tokens, in light and dark, on phones and tablets.

- **Components and shell:** `mobile/src/components/ui/*` reads its colours through `useTheme()`. Top bar, bottom navigation, bottom sheet, toast with undo, offline and sync banners, loading skeletons, splash screen and app icon. `userInterfaceStyle` is automatic. The mosque photo and the old `colors.*` names are gone.
- **Teacher screens:** sign in (club, then login), sessions home, all sessions, session record, attendance, memorization, repetition, students, student profile, statistics, settings, accounts, change password, sign out, notifications, and the loading, offline, error and empty states. `mobile/src/sync/*` and `mobile/src/api/*` keep their logic.
- **Assistant screens** for `staff` and `moderator`: payments, balances, new payment, students, add and edit student. They keep the sessions tab, as in Laravel.
- **Tablet:** side bar instead of bottom tabs, list and detail side by side.
- **Verses** are set in Amiri Quran, from the `@expo-google-fonts/amiri-quran` package.

API added for these screens, with tests in `tests/Feature/Api/V1/`. It exposes what the web already does, with no new rules:

- List notifications and mark them read.
- Guardian name and phone on the student detail.
- Create and edit a student; list balances and payments; record a payment.

The web code for payments and for creating and editing a student moved into shared Actions (`app/Actions/Payment/RecordPaymentAction.php`, `app/Actions/Student/`), so web and mobile follow the same rules. The only behaviour added is a database transaction around creating a student with their guardians.

Where the app differs from Figma, because Laravel decides:

- Sign in is by email. There is no parent app and no role step.
- Payments are counted in monthly fees. No payment method is shown, because Laravel does not record one.
- Memorization is one hizb and an optional thumn.
- Adding a student needs a connection, because the server refuses duplicates.
- Left out because Laravel has no data for them: trend arrows, the 8-week chart, low-balance alerts, student documents.

Added after the first APK test (2026-12-18):

- **Light, dark or device:** a "المظهر" choice in the mobile settings, kept on the device. The web has the same choice in the account menu and on the profile page, kept in the browser.
- **Server version:** `GET /api/v1/server` now answers `api_version: 2`. The app refuses to sign in to a server below the version it needs, and shows "السيرفر يحتاج إلى تحديث" for an account saved on one. A mobile release that uses new endpoints must go out after the backend that has them.
- A screen that fails to draw shows a message with a retry button instead of closing the app.

Changes asked for by the owner on 2026-12-18. The first two change a rule on purpose:

- **Insurance is 300 DZD** for new payments (`RecordPaymentAction::INSURANCE_VALUE`). Recorded payments keep their value.
- **A status can be unpicked** on web and mobile by choosing it again. The record is removed and its session credit returned. It is refused once memorization or repetition is recorded for the student in that session.
- **A little colour:** soft tints behind icons and initials, green and blue progress bars, coloured charts. See "Accents" in `CLAUDE.md`.
- **Profile pictures on mobile:** the app draws the picture chosen on the website (initials, generated shape, gradient or dot pattern) with the same two libraries. Pictures are not animated in the app, and the gradient is a close copy, not pixel-identical.
- The name next to the logo is gone from both side bars.

Maestro: the four flows in `mobile/.maestro/` pass on the Android emulator in Expo Go, against a copy of the database. `common/dismiss-expo-popup.yaml` closes Expo's own screens (developer-menu introduction, developer menu, failed-to-load screen, warning and error toasts). It also answers "Wait" on Android's "isn't responding" dialog. It runs at the start of every flow and before each block of steps.

Not checked: iOS, a physical tablet, push notifications, and a production build outside Expo Go.

### Mobile parity with the web (started 2026-12-19)

The owner's goal is for the app to do what the web does, with the same rules and permissions. API version 3 adds the first part:

- **Students archive:** the list has a "الأرشيف" view; a student's file can archive them; admins can restore.
- **Programs:** list, details, create, edit and delete, from the "البرامج" button on the home tab. The form has the web's three steps, and the review step can switch a session off, change its time or add one.
- **Sessions:** add an extra session to a program; from a session's settings button change its date and time, mark it optional (credits are refunded or deducted as on the web) or cancel it.
- These need a connection. Attendance still works offline.

The web and the API call the same actions (`app/Actions/Student`, `app/Actions/Program`, `app/Actions/Session`), so a rule changes in one place.

Checked on the Android emulator with the release build, against a copy of the database: the whole flow above as a teacher. Restore was checked as an admin in the browser build.

**Push notifications (2027-01-01, API version 4).** The app registers the phone with every signed-in account and opens the right account and screen when a push is tapped. Expo's push service is the relay: each club's server sends to it with the device's token only, so a club needs no Firebase setup. A push says only the kind of alert and the club unless the club's admin turns detail on (أنواع التنبيهات). The build needs the publisher's Expo project id in `mobile/app.json` and `mobile/google-services.json` (git-ignored); without them the app runs with push off. Tested on the Android emulator with real pushes sent by two local servers: generic and detailed text, a tap with the app open, in the background and closed, a push for the account not in use, and no more pushes after signing out. The app's settings list every alert with the same three choices as the website (التطبيق، البريد، الجوال).

Still on the web only: filtering and exporting the students list, student documents, permanent delete and merge, the student activity log and progress chart, managing groups, the full statistics dashboard, editing the profile and picture, deleting a notification, email notification choices, and the admin pages (clubs, staff, logs, backups, notification types, invitations).

## 5. Checks for every pull request

- Web: `php artisan test` (762 pass today), `npm run build`, `vendor/bin/pint --dirty` when PHP changes, and a look in the browser in light, dark and narrow widths.
- Mobile, from `mobile/`: `npx tsc --noEmit`, `npx expo lint`, Maestro flows against a **copy** of the database.
- Side by side with the Figma board, then against section 2.1 for any screen listed there.

## 6. Decisions

### Settled (2026-12-17)

- **All Laravel logic stays**, including the monthly fee, the credit rules, both existing attendance percentages and every current permission. Figma's per-session pricing is ignored.
- **`figma/` is never committed.** It is a local reference only.
- **IBM Plex Sans Arabic** is used as it is today.

### Settled (2026-12-18): the heading font

Figma sets headings and large numbers in Thmanyah Serif Display. Its licence forbids making the font files available for download, and `atqin-org/quran-academy` is public, so the apps use **Noto Naskh Arabic** instead. It is the closest open-licensed match (SIL Open Font License): the web loads it from Google Fonts, the mobile app from `@expo-google-fonts/noto-naskh-arabic`.

No Thmanyah file is used by either app. The owner's originals stay in `fonts/`, which git ignores.
