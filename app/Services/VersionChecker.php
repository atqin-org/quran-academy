<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class VersionChecker
{
    private const REPO = 'atqin-org/quran-academy';

    private const CACHE_KEY = 'github.latest_releases';

    private const CACHE_TTL = 3600;

    public function current(): ?string
    {
        $path = base_path('package.json');

        if (! is_readable($path)) {
            return null;
        }

        $decoded = json_decode(file_get_contents($path), true);

        return $decoded['version'] ?? null;
    }

    /**
     * The newest release of the website.
     *
     * @return array{tag: string, url: string}|null
     */
    public function latest(): ?array
    {
        return $this->releases()['website'];
    }

    /**
     * The newest release of the mobile app that has an APK attached, with the APK's link.
     *
     * @return array{version: string, url: string}|null
     */
    public function latestApp(): ?array
    {
        return $this->releases()['app'];
    }

    /**
     * Both products are published from the same repository: the website under `v…` tags and the
     * mobile app under `mobile-v…` tags. One cached request to GitHub answers for both, and the
     * release GitHub marks as "latest" is never trusted, because it can be either product's.
     *
     * @return array{website: array{tag: string, url: string}|null, app: array{version: string, url: string}|null}
     */
    private function releases(): array
    {
        return Cache::remember(self::CACHE_KEY, self::CACHE_TTL, fn (): array => $this->fetchReleases());
    }

    /**
     * @return array{website: array{tag: string, url: string}|null, app: array{version: string, url: string}|null}
     */
    private function fetchReleases(): array
    {
        $nothing = ['website' => null, 'app' => null];

        try {
            $response = Http::timeout(5)
                ->withHeaders([
                    'Accept' => 'application/vnd.github+json',
                    'User-Agent' => self::REPO,
                ])
                ->get('https://api.github.com/repos/'.self::REPO.'/releases', ['per_page' => 50]);
        } catch (ConnectionException) {
            return $nothing;
        }

        if (! $response->ok()) {
            return $nothing;
        }

        $published = collect($response->json())->filter(fn (mixed $release): bool => $this->isPublished($release));

        $website = $this->newest($published, '/^v(\d+\.\d+\.\d+)$/', fn (array $release): string => $release['html_url']);
        $app = $this->newest($published, '/^mobile-v(\d+\.\d+\.\d+)$/', fn (array $release): ?string => $this->apkOf($release));

        return [
            'website' => $website ? ['tag' => $website['tag'], 'url' => $website['url']] : null,
            'app' => $app ? ['version' => $app['version'], 'url' => $app['url']] : null,
        ];
    }

    /**
     * The release with the highest version among those whose tag matches the pattern and for which
     * a link can be given.
     *
     * @param  Collection<int, array<string, mixed>>  $releases
     * @param  callable(array<string, mixed>): ?string  $link
     * @return array{tag: string, version: string, url: string}|null
     */
    private function newest(Collection $releases, string $tagPattern, callable $link): ?array
    {
        return $releases
            ->map(function (array $release) use ($tagPattern, $link): ?array {
                $url = preg_match($tagPattern, $release['tag_name'], $matches) === 1 ? $link($release) : null;

                return $url === null ? null : ['tag' => $release['tag_name'], 'version' => $matches[1], 'url' => $url];
            })
            ->filter()
            ->sort(fn (array $first, array $second): int => version_compare($second['version'], $first['version']))
            ->first();
    }

    /**
     * A release that is neither a draft nor a pre-release and carries the fields read here.
     */
    private function isPublished(mixed $release): bool
    {
        return is_array($release)
            && is_string($release['tag_name'] ?? null)
            && is_string($release['html_url'] ?? null)
            && ! ($release['draft'] ?? false)
            && ! ($release['prerelease'] ?? false);
    }

    /**
     * The link of the APK attached to a release, only when it is a download from this repository.
     *
     * @param  array<string, mixed>  $release
     */
    private function apkOf(array $release): ?string
    {
        $downloads = 'https://github.com/'.self::REPO.'/releases/download/';

        foreach (is_array($release['assets'] ?? null) ? $release['assets'] : [] as $asset) {
            $name = is_array($asset) ? ($asset['name'] ?? null) : null;
            $url = is_array($asset) ? ($asset['browser_download_url'] ?? null) : null;

            if (is_string($name) && str_ends_with($name, '.apk') && is_string($url) && str_starts_with($url, $downloads)) {
                return $url;
            }
        }

        return null;
    }

    /**
     * @return array{current: ?string, latest: ?string, latest_url: ?string, is_latest: ?bool, releases_url: string}
     */
    public function summary(): array
    {
        $current = $this->current();
        $latest = $this->latest();

        $latestTag = $latest['tag'] ?? null;

        return [
            'current' => $current,
            'latest' => $latestTag,
            'latest_url' => $latest['url'] ?? null,
            'is_latest' => $this->compare($current, $latestTag),
            'releases_url' => 'https://github.com/'.self::REPO.'/releases',
        ];
    }

    private function compare(?string $current, ?string $latest): ?bool
    {
        if ($current === null || $latest === null) {
            return null;
        }

        return $this->normalize($current) === $this->normalize($latest);
    }

    private function normalize(string $version): string
    {
        return ltrim(trim($version), 'vV');
    }
}
