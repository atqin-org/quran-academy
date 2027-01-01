<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Settings of this deployment's notifications, one row per key.
 */
class NotificationSetting extends Model
{
    public const PUSH_DETAIL = 'push_detail';

    protected $fillable = [
        'key',
        'value',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'value' => 'json',
        ];
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        $setting = static::query()->where('key', $key)->first();

        return $setting ? $setting->value : $default;
    }

    public static function set(string $key, mixed $value): void
    {
        static::query()->updateOrCreate(['key' => $key], ['value' => $value]);
    }

    /**
     * Whether a push shows the notification's own text (names, balances, times) on the phone. Off by default:
     * a push travels through Expo and Google, so it then says only which kind of alert it is and for which club.
     */
    public static function pushShowsDetail(): bool
    {
        return (bool) static::get(self::PUSH_DETAIL, false);
    }
}
