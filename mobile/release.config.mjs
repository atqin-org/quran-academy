/**
 * Releases of the mobile app: tags `mobile-v0.0.1`, separate from the website's `v0.1.x`.
 *
 * Run from this folder by `.github/workflows/mobile-release.yml`. Only commits that touch `mobile/`
 * count. `feat`, `fix` and `perf` move the last number; a breaking change (`feat!: …`) moves the
 * middle one; the first number is never moved by a commit. Nothing is committed back to `main`:
 * the version lives in the tag and is given to the build as `MOBILE_VERSION`.
 */
export default {
  branches: ['main'],
  tagFormat: 'mobile-v${version}',
  plugins: [
    [
      '../.github/release/by-path.mjs',
      {
        paths: { include: ['mobile/'] },
        preset: 'angular',
        // The angular preset does not read the "!" of "feat!: …" by itself.
        parserOpts: {
          headerPattern: /^(\w*)(?:\((.*)\))?!?: (.*)$/,
          breakingHeaderPattern: /^(\w*)(?:\((.*)\))?!: (.*)$/,
        },
        releaseRules: [
          { type: 'feat', release: 'patch' },
          { type: 'fix', release: 'patch' },
          { type: 'perf', release: 'patch' },
          { breaking: true, release: 'minor' },
        ],
      },
    ],
    [
      '@semantic-release/github',
      {
        assets: [{ path: 'dist/athar-*.apk' }],
        releaseNameTemplate: 'Mobile <%= nextRelease.version %>',
        // Left as a draft: the workflow publishes it without GitHub's "Latest" badge, which must
        // stay on the website's release because every club's server reads it to look for updates.
        draftRelease: true,
        // These would also land on pull requests that only changed the website.
        successComment: false,
        failComment: false,
        releasedLabels: false,
      },
    ],
  ],
};
