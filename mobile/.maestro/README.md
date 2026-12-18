# End-to-end tests (Maestro)

These flows drive the app in Expo Go on an Android emulator against a real Quran Academy backend. They cover sign-in, attendance, memorization, repetition, the student profile, settings, sign-out, and working offline.

The flows write data, so run the backend on a **copy** of its database, never the one you develop against.

## What you need

- The Laravel backend, which is the root of this repository, set up to run locally (`/api/v1` routes).
- An Android emulator that is running (`adb devices` lists it) with its screen on. An emulator that has just booted can be asleep, and Maestro then sees an empty screen: wake it with `adb shell input keyevent KEYCODE_WAKEUP`, and keep it awake with `adb shell svc power stayon true`.
- Maestro (`~/.maestro/cli/maestro/bin/maestro`).

## 1. Prepare the backend

From the repository root, copy the SQLite database, add the test fixtures to the copy, and serve it:

```bash
cp database/database.sqlite /tmp/athar-e2e.sqlite
DB_DATABASE=/tmp/athar-e2e.sqlite php artisan tinker --execute="require 'mobile/.maestro/backend/seed.php';"
DB_DATABASE=/tmp/athar-e2e.sqlite php artisan serve --host=0.0.0.0 --port=8000 --no-reload
```

`seed.php` creates a teacher (`teacher@athar.test` / `password`), a club with seven students, and sessions around the current time, one of which is running now. It prints the ids it created.

`--no-reload` matters: without it `artisan serve` ignores `DB_DATABASE` from the shell.

Repeat the copy and seed before every run. The flows expect a session with nothing recorded yet.

## 2. Start the app

From `mobile/`:

```bash
npx expo start --android
```

This installs Expo Go on the emulator if needed and opens the app.

## 3. Run the flows

From `mobile/`:

```bash
maestro test .maestro
```

`config.yaml` runs the four flows in order; each continues from where the previous one left the app. The files under `common/` are shared steps, not scenarios.

| Flow | What it checks |
| --- | --- |
| `01-sign-in` | Server check, a refused password, a successful sign-in, the sessions list |
| `02-attendance` | Present and late statuses, the late reason, memorization, repetition, the student profile, counts on the home screen |
| `03-settings` | Profile, a notification toggle, sign-out, a refused server link, signing back in from the saved account |
| `04-offline` | In airplane mode: a status, a memorization and a repetition are recorded and shown as waiting, the home count follows; back online the queue is sent and nothing is refused |

## If the ids differ

`02-attendance.yaml` and `04-offline.yaml` refer to the session and students by id (`LIVE_SESSION`, `STUDENT`, …). They match what `seed.php` produces on the current dev database. If the seed prints different ids, pass them:

```bash
maestro test .maestro -e LIVE_SESSION=600 -e STUDENT=520 -e LATE_STUDENT=521 -e NO_ENVELOPE_STUDENT=524
```

## Notes

- The emulator reaches the host machine at `10.0.2.2`, which is why the flows use `10.0.2.2:8000` for the server and `exp://10.0.2.2:8081` for Metro.
- Expo Go's own popups are closed before and during every scenario by `common/dismiss-expo-popup.yaml`: the developer-menu introduction ("Continue"), the developer menu, the blue "Something went wrong." screen (it taps reload), and the warning and error toasts from Metro and the Expo CLI together with the log panel they open. It also chooses "Wait" on Android's "isn't responding" dialog, which a freshly booted emulator can show. Every step in it is conditional, so a flow passes whether or not a popup appears. Each flow runs it in `onFlowStart` and again at the start of each block of steps. A new flow should do the same.
- `common/open-app.yaml` (used by `01-sign-in`, which clears Expo Go's data and so always gets the introduction) also switches off Expo Go's floating tools button. That button sits over the top corner of the app, where the back button is, and a tap there would open the developer menu instead. `common/go-back.yaml` presses the app's back button and recovers if the menu opened anyway; use it instead of tapping `back` directly.
- `04-offline` turns airplane mode on, which also cuts Expo Go off from Metro. The already-loaded app keeps running; the "Cannot connect to Expo CLI" development warning is silenced in `src/app/_layout.tsx` so its toast does not cover the app. The flow turns airplane mode off again in `onFlowComplete`, even when a step fails.
- Two offline cases are not in the suite because they need the backend stopped and restarted mid-run: reopening the app while changes are still waiting, and the server refusing a queued change. To try them by hand, stop `artisan serve` instead of using airplane mode, record changes, force-stop and reopen Expo Go, then start the backend again.
- Maestro cannot type Arabic on Android, so the flows only type Latin text.
