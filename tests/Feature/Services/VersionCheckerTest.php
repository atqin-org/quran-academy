<?php

use App\Services\VersionChecker;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    Cache::flush();
});

/**
 * @param  array<string, mixed>  $attributes
 * @return array<string, mixed>
 */
function githubRelease(string $tag, array $attributes = []): array
{
    return [
        'tag_name' => $tag,
        'html_url' => 'https://github.com/atqin-org/quran-academy/releases/tag/'.$tag,
        'draft' => false,
        'prerelease' => false,
        ...$attributes,
    ];
}

it('returns null and does not throw when GitHub connection times out', function () {
    Http::fake(function () {
        throw new ConnectionException('cURL error 28: Connection timed out');
    });

    $latest = app(VersionChecker::class)->latest();

    expect($latest)->toBeNull();
});

it('caches a null result so subsequent calls do not retry the failing request', function () {
    $calls = 0;
    Http::fake(function () use (&$calls) {
        $calls++;
        throw new ConnectionException('cURL error 28: Connection timed out');
    });

    $checker = app(VersionChecker::class);
    $checker->latest();
    $checker->latest();

    expect($calls)->toBe(1);
});

it('returns the latest release tag and url when GitHub responds successfully', function () {
    Http::fake([
        'api.github.com/*' => Http::response([
            githubRelease('v1.2.3'),
        ]),
    ]);

    $latest = app(VersionChecker::class)->latest();

    expect($latest)->toBe([
        'tag' => 'v1.2.3',
        'url' => 'https://github.com/atqin-org/quran-academy/releases/tag/v1.2.3',
    ]);
});

it('exposes a summary that survives a failing GitHub call', function () {
    Http::fake(function () {
        throw new ConnectionException('boom');
    });

    $summary = app(VersionChecker::class)->summary();

    expect($summary['latest'])->toBeNull()
        ->and($summary['latest_url'])->toBeNull()
        ->and($summary['is_latest'])->toBeNull()
        ->and($summary['releases_url'])->toBe('https://github.com/atqin-org/quran-academy/releases');
});

it('ignores the mobile app releases, even when one is the newest', function () {
    Http::fake([
        'api.github.com/*' => Http::response([
            githubRelease('mobile-v0.0.2'),
            githubRelease('v0.1.19'),
            githubRelease('mobile-v0.0.1'),
            githubRelease('v0.1.18'),
        ]),
    ]);

    expect(app(VersionChecker::class)->latest())->toBe([
        'tag' => 'v0.1.19',
        'url' => 'https://github.com/atqin-org/quran-academy/releases/tag/v0.1.19',
    ]);
});

it('asks for the list of releases, not for the one GitHub marks as latest', function () {
    Http::fake(['api.github.com/*' => Http::response([githubRelease('v0.1.19')])]);

    app(VersionChecker::class)->latest();

    Http::assertSent(fn ($request): bool => str_starts_with(
        $request->url(),
        'https://api.github.com/repos/atqin-org/quran-academy/releases?',
    ));
});

it('takes the highest website version whatever the order of the list', function () {
    Http::fake([
        'api.github.com/*' => Http::response([
            githubRelease('v0.1.9'),
            githubRelease('v0.1.10'),
            githubRelease('v0.1.2'),
        ]),
    ]);

    expect(app(VersionChecker::class)->latest()['tag'])->toBe('v0.1.10');
});

it('ignores drafts and pre-releases', function () {
    Http::fake([
        'api.github.com/*' => Http::response([
            githubRelease('v0.3.0', ['draft' => true]),
            githubRelease('v0.2.0', ['prerelease' => true]),
            githubRelease('v0.1.19'),
        ]),
    ]);

    expect(app(VersionChecker::class)->latest()['tag'])->toBe('v0.1.19');
});

it('reports the site as up to date while only the app has a newer release', function () {
    Http::fake([
        'api.github.com/*' => Http::response([
            githubRelease('mobile-v9.9.9'),
            githubRelease('v'.app(VersionChecker::class)->current()),
        ]),
    ]);

    expect(app(VersionChecker::class)->summary()['is_latest'])->toBeTrue();
});

it('returns null when the list holds no website release', function (mixed $body) {
    Http::fake(['api.github.com/*' => Http::response($body)]);

    expect(app(VersionChecker::class)->latest())->toBeNull();
})->with([
    'only app releases' => [[['tag_name' => 'mobile-v0.0.1', 'html_url' => 'https://example.test', 'draft' => false, 'prerelease' => false]]],
    'an empty list' => [[]],
    'an error object' => [['message' => 'API rate limit exceeded']],
    'entries without a tag' => [[['html_url' => 'https://example.test'], 'text', null]],
]);

/**
 * @param  array<string, mixed>  $attributes
 * @return array<string, mixed>
 */
function githubAppRelease(string $version, array $attributes = []): array
{
    return githubRelease('mobile-v'.$version, [
        'assets' => [[
            'name' => "athar-{$version}.apk",
            'browser_download_url' => "https://github.com/atqin-org/quran-academy/releases/download/mobile-v{$version}/athar-{$version}.apk",
        ]],
        ...$attributes,
    ]);
}

it('gives the newest app release with the link of its APK', function () {
    Http::fake([
        'api.github.com/*' => Http::response([
            githubRelease('v0.1.20'),
            githubAppRelease('0.0.9'),
            githubAppRelease('0.0.10'),
            githubAppRelease('0.0.2'),
        ]),
    ]);

    expect(app(VersionChecker::class)->latestApp())->toBe([
        'version' => '0.0.10',
        'url' => 'https://github.com/atqin-org/quran-academy/releases/download/mobile-v0.0.10/athar-0.0.10.apk',
    ]);
});

it('answers for the website and the app with one request to GitHub', function () {
    $calls = 0;
    Http::fake(function () use (&$calls) {
        $calls++;

        return Http::response([githubRelease('v0.1.20'), githubAppRelease('0.0.2')]);
    });

    $checker = app(VersionChecker::class);

    expect($checker->latest()['tag'])->toBe('v0.1.20')
        ->and($checker->latestApp()['version'])->toBe('0.0.2')
        ->and($calls)->toBe(1);
});

it('skips an app release that cannot be installed', function (array $attributes) {
    Http::fake([
        'api.github.com/*' => Http::response([
            githubAppRelease('0.0.3', $attributes),
            githubAppRelease('0.0.2'),
        ]),
    ]);

    expect(app(VersionChecker::class)->latestApp()['version'])->toBe('0.0.2');
})->with([
    'a draft' => [['draft' => true]],
    'a pre-release' => [['prerelease' => true]],
    'no file attached' => [['assets' => []]],
    'a file that is not an APK' => [['assets' => [['name' => 'notes.txt', 'browser_download_url' => 'https://github.com/atqin-org/quran-academy/releases/download/mobile-v0.0.3/notes.txt']]]],
    'an APK hosted elsewhere' => [['assets' => [['name' => 'athar.apk', 'browser_download_url' => 'https://example.test/athar.apk']]]],
    'an APK from another repository' => [['assets' => [['name' => 'athar.apk', 'browser_download_url' => 'https://github.com/someone/else/releases/download/mobile-v0.0.3/athar.apk']]]],
]);

it('has no app release to give when GitHub cannot be reached or lists none', function (Closure $fake) {
    $fake();

    expect(app(VersionChecker::class)->latestApp())->toBeNull();
})->with([
    'a timeout' => [fn () => Http::fake(fn () => throw new ConnectionException('timeout'))],
    'a refusal' => [fn () => Http::fake(['api.github.com/*' => Http::response(['message' => 'API rate limit exceeded'], 403)])],
    'only website releases' => [fn () => Http::fake(['api.github.com/*' => Http::response([githubRelease('v0.1.20')])])],
]);
