This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Versions and releases

- The app has its own version line, separate from the website's: tags `mobile-v0.0.x`, configured in `release.config.mjs`. A `feat`, `fix` or `perf` commit that touches a file under `mobile/` and reaches `main` releases the next version; the commit's scope does not matter. Only `feat!:` (with the exclamation mark) raises the middle number. Do not move the first number.
- Never write a version number by hand. `app.config.js` takes it from `MOBILE_VERSION`, which the release job sets; a build made on a computer is the last released version plus `-dev`. The app reads it as `APP_VERSION` (`src/lib/account.ts`).
- The app offers its own update from the settings (`src/lib/app-update.ts`, rules in `src/lib/app-version.ts`): it asks the club's server (`/app-release`) and falls back to GitHub. It only works for an APK installed by hand; a store build must set `extra.releasesRepository` in `app.json` to an empty string, which hides it. The APK must keep the name `athar-<version>.apk` and stay attached to the `mobile-v<version>` release.
- `.github/workflows/mobile-release.yml` builds the APK with Gradle on GitHub and attaches it to the release. It is signed with the Expo template's debug key until the Play Store upload key is set up, so do not change the signing without the owner.

## One app, servers on different versions

A single published app talks to many club servers, and each server is updated when its owner chooses. Both directions must keep working:

- **Newer app, older server:** the app works with any server whose `api_version` is `MIN_API_VERSION` (`src/api/client.ts`) or higher. When you use a field or endpoint that a later `api_version` added, treat it as possibly missing: check `api_version` (or the field) and show «السيرفر يحتاج إلى تحديث» for that action only. The rest of the app must keep working. Raise `MIN_API_VERSION` only when the owner decides to drop old servers.
- **Older app, newer server:** the server's API only grows. Never remove or rename a field or endpoint the app reads, and never change its type or meaning.

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
