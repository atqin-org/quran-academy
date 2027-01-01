<?php

use Illuminate\Foundation\Vite;
use Illuminate\Support\Facades\Route;

/**
 * The production web server (LiteSpeed) answers its own 500 page when one response header is larger than
 * 8 KB. The preload header has one entry per JavaScript file of the page and once grew past that on the
 * students and statistics pages, which then failed on every full page load.
 */
it('keeps the preload header small however many files a page uses', function () {
    $this->swap(Vite::class, new class extends Vite
    {
        /**
         * @return array<string, array<int, string>>
         */
        public function preloadedAssets(): array
        {
            $assets = [];
            foreach (range(1, 120) as $number) {
                $assets["https://academy.example-association.org/build/assets/SomeLongComponentName-{$number}-DZfMztKq.js"] = ['rel="modulepreload"', 'as="script"'];
            }

            return $assets;
        }
    });

    Route::middleware('web')->get('/_test/page', fn () => response('ok'));

    $header = $this->get('/_test/page')->assertOk()->headers->get('Link');

    expect($header)->not->toBeNull()
        ->and(substr_count($header, 'rel="modulepreload"'))->toBe(15)
        ->and(strlen($header))->toBeLessThan(4096);
});
