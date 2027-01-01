/**
 * A semantic-release plugin for a repository that holds two products.
 *
 * It does what `@semantic-release/commit-analyzer` and `@semantic-release/release-notes-generator`
 * do, but only with the commits that touch this product's files. So a change to the website never
 * releases the mobile app, a change under `mobile/` never releases the website, and a commit that
 * touches both releases both, whatever its title's scope says.
 *
 * Options: `paths.include` (keep commits touching a file under one of these prefixes) or
 * `paths.exclude` (keep commits touching a file outside all of them). Every other option goes to
 * the two plugins unchanged.
 *
 * In a GitHub workflow step it also gives the step an output named `version`, the version about to
 * be released. A dry run sets it too, which is how a workflow learns whether there is anything to
 * build before it builds.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

import { analyzeCommits as analyze } from '@semantic-release/commit-analyzer';
import { generateNotes as notes } from '@semantic-release/release-notes-generator';

/** Files a commit changed, relative to the repository root. A merge commit lists what it brought in. */
function filesOf(hash, cwd) {
  return execFileSync('git', ['diff-tree', '--no-commit-id', '--name-only', '-r', '-m', '--root', '-z', hash], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
    .split('\0')
    .filter(Boolean);
}

function own({ paths = {}, ...pluginConfig }, context) {
  const { include, exclude = [] } = paths;
  const under = (prefixes, file) => prefixes.some((prefix) => file.startsWith(prefix));
  const mine = (file) => (include ? under(include, file) : !under(exclude, file));

  const commits = context.commits.filter(({ hash }) => filesOf(hash, context.cwd).some(mine));
  context.logger.log('%d of %d commits touch %s', commits.length, context.commits.length, include ? include.join(', ') : `files outside ${exclude.join(', ')}`);

  return [pluginConfig, { ...context, commits }];
}

export async function analyzeCommits(pluginConfig, context) {
  return analyze(...own(pluginConfig, context));
}

export async function generateNotes(pluginConfig, context) {
  return notes(...own(pluginConfig, context));
}

export async function verifyRelease(pluginConfig, { env, nextRelease }) {
  if (env.GITHUB_OUTPUT) {
    appendFileSync(env.GITHUB_OUTPUT, `version=${nextRelease.version}\n`);
  }
}
