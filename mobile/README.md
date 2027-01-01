# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **src/app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

### Other setup steps

- Lint with `npx expo lint` and typecheck with `npm run typecheck`
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Versions and releases

The app is released on its own, apart from the website. Its versions are the tags `mobile-v0.0.1`, `mobile-v0.0.2`… and each one is a GitHub release with the APK attached.

| Commit merged to `main` | Touches | Result |
|---|---|---|
| `feat: …`, `fix: …` or `perf: …` | a file under `mobile/` | the app's last number goes up: `0.0.1` → `0.0.2` |
| `feat!: …` (exclamation mark) | a file under `mobile/` | the app's middle number goes up: `0.0.5` → `0.1.0` |
| `feat: …`, `fix: …` or `perf: …` | only files outside `mobile/` | a website release, no app release |
| `chore`, `docs`, `ci`, `test`… | anything | no release |

A commit that touches both sides releases both. What counts is the files, not the scope in the title.

**How it is built.** [`mobile-release.yml`](../.github/workflows/mobile-release.yml) runs on every push to `main` that touches `mobile/`. It first asks whether the new commits call for a release and stops if they do not. Otherwise it builds the APK (about 20 minutes), then creates the tag and the release. It can also be started by hand from the repository's Actions tab, to try again after a failed build.

**What it needs.** One repository secret, `GOOGLE_SERVICES_JSON_BASE64`: the Firebase file `google-services.json`, base64-encoded. Without it the job fails on purpose, because the APK would be published with notifications turned off. To set it again from this folder:

```bash
base64 -w0 google-services.json | gh secret set GOOGLE_SERVICES_JSON_BASE64
```

**On the releases page.** App releases are titled `Mobile 0.0.2` and website releases `Web 0.1.20`; typing `mobile` in the page's search box shows the app's only. GitHub's "Latest" badge always stays on the website's release, and the job publishes the app's release without it, because every club's server asks GitHub for the latest release to know whether the website has an update. Do not mark an app release as latest by hand. For the same reason the website's tags stay `v0.1.x`: servers already installed compare that tag with their own version.

**Updating from inside the app.** In the settings, under «عن التطبيق», the row «تحديث التطبيق» tells whether a newer version is out and, with one press and a confirmation, hands its APK to the phone to download and install over the current app; accounts and saved data stay. The app looks by itself twice a day at most. It asks the club's server first (`GET /api/v1/app-release`, which asks GitHub once an hour for all its users) and GitHub directly when the server is older or has no answer. Only an APK attached to a release of the repository named in `extra.releasesRepository` ([`app.json`](app.json)) is ever offered. **A build for the Play Store must empty that setting**, which removes the row: a store updates the app itself and does not allow an app to fetch its own updates.

**Signing.** The APK is signed with the debug key that comes with the Expo template, which is the same file everywhere, so an APK from GitHub installs over one built on a computer. The Play Store will need the upload key instead.

**The version inside the app** is never written by hand. The release job passes it as `MOBILE_VERSION`; [`app.config.js`](app.config.js) turns it into the version name and Android's version code. An APK built on a computer shows the last released version followed by `-dev`:

```bash
npx expo prebuild --platform android --no-install
cd android && ./gradlew assembleRelease
```

### One app, servers on different versions

Clubs update their servers at different times, and all of them use the same app. The app therefore works with any server whose `api_version` is at least `MIN_API_VERSION` ([`src/api/client.ts`](src/api/client.ts)): a feature that a server does not have yet shows «السيرفر يحتاج إلى تحديث» for that action, and the rest keeps working. On the server side the API only grows, so an app that was not updated keeps working with a newer server.

## Usage figures

The app includes `expo-insights`. Each time the app is opened from closed, it tells Expo one thing: "an install of this project was opened", with a random number for the install, the app version, `android` or `ios`, and the system version. Nothing about the person, the club or the server is sent. The figures are on expo.dev, in the project's **Insights → App usage** page; there is no command to read them. No code in `src/` is involved: the package reports by itself and reads the project from `extra.eas.projectId` in `app.json`.

When the app goes to a store, this has to be declared in the store's data form as anonymous usage data.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
