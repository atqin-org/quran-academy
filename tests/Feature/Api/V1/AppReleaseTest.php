<?php

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    Cache::flush();
});

it('tells the app, without signing in, which version is the newest and where its APK is', function () {
    Http::fake([
        'api.github.com/*' => Http::response([
            ['tag_name' => 'v0.1.20', 'html_url' => 'https://github.com/atqin-org/quran-academy/releases/tag/v0.1.20', 'draft' => false, 'prerelease' => false, 'assets' => []],
            [
                'tag_name' => 'mobile-v0.0.2',
                'html_url' => 'https://github.com/atqin-org/quran-academy/releases/tag/mobile-v0.0.2',
                'draft' => false,
                'prerelease' => false,
                'assets' => [[
                    'name' => 'athar-0.0.2.apk',
                    'browser_download_url' => 'https://github.com/atqin-org/quran-academy/releases/download/mobile-v0.0.2/athar-0.0.2.apk',
                ]],
            ],
        ]),
    ]);

    $this->getJson('/api/v1/app-release')
        ->assertOk()
        ->assertExactJson([
            'version' => '0.0.2',
            'url' => 'https://github.com/atqin-org/quran-academy/releases/download/mobile-v0.0.2/athar-0.0.2.apk',
        ]);
});

it('answers with empty fields, not an error, when GitHub cannot be reached', function () {
    Http::fake(fn () => throw new ConnectionException('timeout'));

    $this->getJson('/api/v1/app-release')
        ->assertOk()
        ->assertExactJson(['version' => null, 'url' => null]);
});

it('asks GitHub once however many phones ask', function () {
    $calls = 0;
    Http::fake(function () use (&$calls) {
        $calls++;

        return Http::response([]);
    });

    $this->getJson('/api/v1/app-release')->assertOk();
    $this->getJson('/api/v1/app-release')->assertOk();
    $this->getJson('/api/v1/app-release')->assertOk();

    expect($calls)->toBe(1);
});
