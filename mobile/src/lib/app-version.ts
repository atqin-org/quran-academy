/**
 * Version arithmetic for the app's own updates. No React Native import here, so the rules can
 * be run on their own.
 *
 * The app is published as GitHub releases tagged `mobile-v0.0.2`, each with the APK attached.
 * The website's releases (`v0.1.20`) live in the same list and are ignored.
 */

export type AppRelease = {
  version: string;
  /** Direct link to the APK. */
  url: string;
};

const APP_TAG = /^mobile-v(\d+\.\d+\.\d+)$/;

/** Only a file attached to a release of this repository is ever offered for installing. */
function isDownload(url: unknown, repository: string): url is string {
  return typeof url === 'string' && url.startsWith(`https://github.com/${repository}/releases/download/`);
}

/** `0.1.12` or `0.1.12-dev` as three numbers; null for anything else. */
export function versionParts(version: string): [number, number, number] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-.*)?$/.exec(version.trim());
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/**
 * Whether `candidate` is a later version than `current`. A build made on a computer
 * (`0.0.3-dev`) counts as the release it was built after. False when either cannot be read.
 */
export function isNewer(candidate: string, current: string): boolean {
  const next = versionParts(candidate);
  const mine = versionParts(current);
  if (!next || !mine) return false;

  for (let index = 0; index < 3; index++) {
    if (next[index] !== mine[index]) return next[index] > mine[index];
  }
  return false;
}

function asRelease(entry: unknown, repository: string): AppRelease | null {
  if (typeof entry !== 'object' || entry === null) return null;
  const { tag_name: tag, draft, prerelease, assets } = entry as Record<string, unknown>;
  if (typeof tag !== 'string' || draft === true || prerelease === true || !Array.isArray(assets)) return null;

  const version = APP_TAG.exec(tag)?.[1];
  if (!version) return null;

  for (const asset of assets) {
    if (typeof asset !== 'object' || asset === null) continue;
    const { name, browser_download_url: url } = asset as Record<string, unknown>;
    if (typeof name === 'string' && name.endsWith('.apk') && isDownload(url, repository)) {
      return { version, url };
    }
  }
  return null;
}

/**
 * The highest published app release that has an APK, from GitHub's list of the repository's
 * releases. Null when the list holds none, or is not a list at all (an error answer).
 */
export function latestAppRelease(releases: unknown, repository: string): AppRelease | null {
  if (!Array.isArray(releases)) return null;

  let latest: AppRelease | null = null;
  for (const entry of releases) {
    const release = asRelease(entry, repository);
    if (release && (!latest || isNewer(release.version, latest.version))) latest = release;
  }
  return latest;
}

/**
 * The answer of a club's server to `GET /app-release`, which has already picked the newest
 * release. Null when it has none to give, or gives something that is not a download from the
 * repository.
 */
export function appReleaseFromServer(answer: unknown, repository: string): AppRelease | null {
  if (typeof answer !== 'object' || answer === null) return null;
  const { version, url } = answer as Record<string, unknown>;
  return typeof version === 'string' && versionParts(version) && isDownload(url, repository) ? { version, url } : null;
}
