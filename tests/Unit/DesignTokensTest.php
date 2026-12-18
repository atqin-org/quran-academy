<?php

use Illuminate\Support\Str;

/**
 * The web (resources/css/app.css) and the mobile app (mobile/src/theme/tokens.ts)
 * each hold a copy of the design tokens. These tests fail when the copies drift apart.
 */
function webTokensCss(): string
{
    return file_get_contents(__DIR__.'/../../resources/css/app.css');
}

function mobileTokensSource(): string
{
    return file_get_contents(__DIR__.'/../../mobile/src/theme/tokens.ts');
}

function hslToHex(float $hue, float $saturation, float $lightness): string
{
    $saturation /= 100;
    $lightness /= 100;
    $chroma = $saturation * min($lightness, 1 - $lightness);

    $channel = function (int $offset) use ($hue, $lightness, $chroma): int {
        $k = fmod($offset + $hue / 30, 12);

        return (int) round(255 * ($lightness - $chroma * max(-1, min($k - 3, 9 - $k, 1))));
    };

    return sprintf('#%02x%02x%02x', $channel(0), $channel(8), $channel(4));
}

/**
 * @return array<string, string> e.g. ['neutral-900' => '#18181b']
 */
function webPalette(): array
{
    preg_match_all('/--((?:neutral|green|orange|red|blue)-\d+): ([\d.]+) ([\d.]+)% ([\d.]+)%;/', webTokensCss(), $matches, PREG_SET_ORDER);

    return collect($matches)
        ->mapWithKeys(fn (array $m): array => [$m[1] => hslToHex((float) $m[2], (float) $m[3], (float) $m[4])])
        ->all();
}

/**
 * @return array<string, string>
 */
function mobilePalette(): array
{
    preg_match('/export const palette = \{(.*?)\n\} as const;/s', mobileTokensSource(), $block);
    preg_match_all('/^  (\w+): \{(.*?)^  \},/ms', $block[1], $groups, PREG_SET_ORDER);

    return collect($groups)->flatMap(function (array $group): array {
        preg_match_all("/(\d+): '(#[0-9a-f]{6})'/", $group[2], $shades, PREG_SET_ORDER);

        return collect($shades)->mapWithKeys(fn (array $s): array => ["{$group[1]}-{$s[1]}" => $s[2]])->all();
    })->all();
}

/**
 * @return array<string, string> e.g. ['fgMuted' => 'neutral-600']
 */
function webTheme(string $mode): array
{
    [$light, $dark] = explode('.dark {', webTokensCss(), 2);
    preg_match_all('/--([\w-]+): var\(--((?:neutral|green|orange|red|blue)-\d+)\);/', $mode === 'dark' ? $dark : $light, $matches, PREG_SET_ORDER);

    return collect($matches)->mapWithKeys(fn (array $m): array => [Str::camel($m[1]) => $m[2]])->all();
}

/**
 * @return array<string, string>
 */
function mobileTheme(string $mode): array
{
    preg_match('/^const '.$mode.'(?:: Theme)? = \{(.*?)^\};/ms', mobileTokensSource(), $block);
    preg_match_all('/^  (\w+): palette\.(\w+)\[(\d+)\],/m', $block[1], $matches, PREG_SET_ORDER);

    return collect($matches)->mapWithKeys(fn (array $m): array => [$m[1] => "{$m[2]}-{$m[3]}"])->all();
}

it('uses the same palette on web and mobile', function () {
    expect(webPalette())->not->toBeEmpty()->toEqual(mobilePalette());
});

it('maps every mobile theme colour to the same shade as the web', function (string $mode) {
    $mobile = mobileTheme($mode);

    expect($mobile)->not->toBeEmpty()
        ->and(array_intersect_key(webTheme($mode), $mobile))->toEqual($mobile);
})->with(['light', 'dark']);

it('defines every token in both light and dark', function () {
    expect(array_keys(webTheme('light')))->toEqualCanonicalizing(array_keys(webTheme('dark')));
});

/**
 * Colour classes must come from the tokens, or the page breaks in dark mode.
 * Use e.g. `bg-subtle`, `text-fg-muted`, `text-danger-fg` instead of `bg-gray-100`.
 */
it('has no fixed colour classes or hex colours in the web pages', function () {
    $fixed = '/\b(?:bg|text|border|ring|fill|stroke|from|to|via|divide|outline|decoration|placeholder|accent|caret)'
        .'(?:-[setblrxy])?-(?:(?:gray|zinc|slate|stone|neutral|emerald|green|lime|amber|orange|yellow|red|rose|pink'
        .'|fuchsia|blue|sky|cyan|teal|indigo|violet|purple)-\d{2,3}|white|black)\b|#[0-9a-fA-F]{6}\b/';

    // Avatars are drawn in the colours each person picked.
    $avatars = ['Avatar.tsx', 'AvatarPicker.tsx'];

    $found = collect(new RecursiveIteratorIterator(new RecursiveDirectoryIterator(__DIR__.'/../../resources/js', FilesystemIterator::SKIP_DOTS)))
        ->filter(fn (SplFileInfo $file): bool => in_array($file->getExtension(), ['ts', 'tsx'], true) && ! in_array($file->getFilename(), $avatars, true))
        ->flatMap(function (SplFileInfo $file) use ($fixed): array {
            preg_match_all($fixed, file_get_contents($file->getPathname()), $matches);

            return array_map(fn (string $match): string => "{$file->getFilename()}: {$match}", $matches[0]);
        })
        ->unique()
        ->values()
        ->all();

    expect($found)->toBe([]);
});
