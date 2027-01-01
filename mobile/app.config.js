const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

/**
 * The app's version. The release job on GitHub passes it as `MOBILE_VERSION`. A build made on a
 * computer takes the last released version from the `mobile-v…` tags and adds `-dev`, so it can
 * never be mistaken for a published one.
 */
function appVersion(fallback) {
  if (process.env.MOBILE_VERSION) {
    return process.env.MOBILE_VERSION;
  }

  try {
    const [tag] = execFileSync('git', ['tag', '--list', 'mobile-v[0-9]*', '--sort=-version:refname'], {
      cwd: __dirname,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).split('\n');

    return `${tag ? tag.replace(/^mobile-v/, '') : fallback}-dev`;
  } catch {
    return `${fallback}-dev`;
  }
}

/**
 * Android's own number for a version, which must grow with every release for the new APK to
 * install over the old one: 0.0.7 gives 7, 0.1.0 gives 1000, 1.0.0 gives 1000000.
 */
function versionCode(version) {
  const [major = 0, minor = 0, patch = 0] = version.split('-')[0].split('.').map(Number);

  return Math.max(1, major * 1000000 + minor * 1000 + patch);
}

/**
 * Adds to `app.json` what is only known when the app is built: its version, and the Firebase
 * file that lets the Android app receive push notifications. Without `google-services.json`
 * next to this file the app still builds and runs, with push turned off.
 *
 * `EXPO_PROJECT_ID` replaces the Expo project in `app.json`, for someone who
 * publishes a copy of the app under a push project of their own.
 */
module.exports = ({ config }) => {
  const googleServices = path.join(__dirname, 'google-services.json');
  const projectId = process.env.EXPO_PROJECT_ID || config.extra?.eas?.projectId;
  const version = appVersion(config.version);

  return {
    ...config,
    version,
    android: {
      ...config.android,
      versionCode: versionCode(version),
      ...(fs.existsSync(googleServices) ? { googleServicesFile: './google-services.json' } : null),
    },
    extra: {
      ...config.extra,
      ...(projectId ? { eas: { ...config.extra?.eas, projectId } } : null),
    },
  };
};
