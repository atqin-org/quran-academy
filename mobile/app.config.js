const fs = require('fs');
const path = require('path');

/**
 * Adds to `app.json` what only the publisher's build has: the Firebase file that lets
 * the Android app receive push notifications. Without `google-services.json` next to
 * this file the app still builds and runs, with push turned off.
 *
 * `EXPO_PROJECT_ID` replaces the Expo project in `app.json`, for someone who
 * publishes a copy of the app under a push project of their own.
 */
module.exports = ({ config }) => {
  const googleServices = path.join(__dirname, 'google-services.json');
  const projectId = process.env.EXPO_PROJECT_ID || config.extra?.eas?.projectId;

  return {
    ...config,
    android: {
      ...config.android,
      ...(fs.existsSync(googleServices) ? { googleServicesFile: './google-services.json' } : null),
    },
    extra: {
      ...config.extra,
      ...(projectId ? { eas: { ...config.extra?.eas, projectId } } : null),
    },
  };
};
