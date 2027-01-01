<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Notifications\Channels\ExpoPushChannel;
use App\Notifications\Registry;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Activitylog\LogOptions;
use Spatie\Activitylog\Traits\LogsActivity;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, LogsActivity, Notifiable, SoftDeletes;

    /**
     * Shown when a class is open to the user but only through some of its groups, and the group sent is not one of them.
     */
    public const FORBIDDEN_GROUP_MESSAGE = 'صلاحيتك في هذا القسم محصورة في أفواج معيّنة، فاختر فوجًا منها';

    /**
     * @var Collection<int, array<int, int>|null>|null
     */
    protected ?Collection $accessMapCache = null;

    /**
     * @var Collection<string, array<int, int>>|null
     */
    protected ?Collection $groupLimitsCache = null;

    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'name',
        'last_name',
        'phone',
        'role',
        'email',
        'password',
        'status',
        'must_change_password',
        'invited_at',
        'password_set_at',
        'avatar_style',
        'avatar_color',
        'avatar_variant',
        'hashvatar_mode',
        'hashvatar_animated',
        'hashvatar_tones',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * The attributes that should be cast.
     *
     * @var array<string, string>
     */
    protected $casts = [
        'email_verified_at' => 'datetime',
        'password' => 'hashed',
        'must_change_password' => 'boolean',
        'invited_at' => 'datetime',
        'password_set_at' => 'datetime',
        'hashvatar_animated' => 'boolean',
    ];

    public function scopePending(Builder $query): Builder
    {
        return $query->where('status', 'pending');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', 'active');
    }

    public function isPending(): bool
    {
        return $this->status === 'pending';
    }

    public function invitations(): HasMany
    {
        return $this->hasMany(PersonnelInvitation::class);
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    /**
     * The clubs that associated with the user.
     */
    public function clubs(): BelongsToMany
    {
        return $this->belongsToMany(Club::class);
    }

    /**
     * Categories the user is restricted to inside a club (pivot `club_id`).
     * A club with no rows here grants access to every category in it.
     */
    public function categoryRestrictions(): BelongsToMany
    {
        return $this->belongsToMany(Category::class, 'category_club_user')
            ->withPivot('club_id')
            ->withTimestamps();
    }

    /**
     * Groups the user is limited to. A class with none of its groups here is open to the user as a whole.
     * Deleted groups stay, so deleting a group never opens the rest of the class to someone limited to it.
     */
    public function groupRestrictions(): BelongsToMany
    {
        return $this->belongsToMany(Group::class)->withTrashed()->withTimestamps();
    }

    /**
     * Get all accessible clubs for the user.
     */
    public function accessibleClubs(): EloquentCollection
    {
        if ($this->isAdmin()) {
            return Club::all();
        }

        return $this->clubs;
    }

    /**
     * Get the categories the user may access, optionally inside a single club.
     */
    public function accessibleCategories(?int $clubId = null): EloquentCollection
    {
        if ($this->isAdmin()) {
            return Category::all();
        }

        $map = $clubId === null ? $this->accessMap() : $this->accessMap()->only([$clubId]);

        if ($map->isEmpty()) {
            return new EloquentCollection;
        }

        if ($map->contains(fn (?array $categoryIds) => $categoryIds === null)) {
            return Category::all();
        }

        return Category::whereIn('id', $map->flatten()->unique()->all())->get();
    }

    /**
     * Club id → allowed category ids. `null` means every category of that club.
     *
     * @return Collection<int, array<int, int>|null>
     */
    public function accessMap(): Collection
    {
        if ($this->accessMapCache !== null) {
            return $this->accessMapCache;
        }

        $restrictions = $this->categoryRestrictions()
            ->get(['categories.id'])
            ->groupBy(fn (Category $category) => (int) $category->pivot->club_id)
            ->map(fn ($categories) => $categories->pluck('id')->map(fn ($id) => (int) $id)->values()->all());

        return $this->accessMapCache = $this->clubs()
            ->pluck('clubs.id')
            ->mapWithKeys(fn ($clubId) => [(int) $clubId => $restrictions->get((int) $clubId)]);
    }

    /**
     * The access map as sent to the frontend; admins get every club unrestricted.
     *
     * @return array<int, array<int, int>|null>
     */
    public function accessMapForFrontend(): array
    {
        if ($this->isAdmin()) {
            return Club::pluck('id')->mapWithKeys(fn ($id) => [(int) $id => null])->all();
        }

        return $this->accessMap()->all();
    }

    public function flushAccessMap(): void
    {
        $this->accessMapCache = null;
        $this->groupLimitsCache = null;
    }

    /**
     * Classes in which the user is limited to some groups: "club id:category id" → group ids.
     *
     * @return Collection<string, array<int, int>>
     */
    public function groupLimits(): Collection
    {
        if ($this->groupLimitsCache !== null) {
            return $this->groupLimitsCache;
        }

        if ($this->isAdmin()) {
            return $this->groupLimitsCache = collect();
        }

        return $this->groupLimitsCache = $this->groupRestrictions()
            ->get(['groups.id', 'groups.club_id', 'groups.category_id'])
            ->groupBy(fn (Group $group) => self::classKey((int) $group->club_id, (int) $group->category_id))
            ->map(fn ($groups) => $groups->pluck('id')->map(fn ($id) => (int) $id)->values()->all());
    }

    /**
     * The groups the user is limited to in a class, or `null` when the whole class is open to them.
     *
     * @return array<int, int>|null
     */
    public function allowedGroupIds(?int $clubId, ?int $categoryId): ?array
    {
        if ($clubId === null || $categoryId === null) {
            return null;
        }

        return $this->groupLimits()->get(self::classKey($clubId, $categoryId));
    }

    /**
     * Whether the user may use the given group of a class. No group (`null`) is only for users with the whole class.
     */
    public function canAccessGroup(?int $clubId, ?int $categoryId, ?int $groupId): bool
    {
        if (! $this->canAccess($clubId, $categoryId)) {
            return false;
        }

        $allowedGroupIds = $this->allowedGroupIds($clubId, $categoryId);

        return $allowedGroupIds === null
            || ($groupId !== null && in_array($groupId, $allowedGroupIds, true));
    }

    /**
     * Refuse a group the user may not use in a class that is otherwise open to them, as an error on the form field.
     * A class that is not open to them at all is the caller's to refuse.
     *
     * @throws ValidationException
     */
    public function ensureGroupAllowed(?int $clubId, ?int $categoryId, ?int $groupId, string $field = 'group_id'): void
    {
        if ($this->canAccess($clubId, $categoryId) && ! $this->canAccessGroup($clubId, $categoryId, $groupId)) {
            throw ValidationException::withMessages([$field => self::FORBIDDEN_GROUP_MESSAGE]);
        }
    }

    public function canAccessStudent(Student $student): bool
    {
        return $this->canAccessGroup($student->club_id, $student->category_id, $student->group_id);
    }

    /**
     * A program of one of the user's groups, or one for the whole class (of which they see their own students).
     */
    public function canViewProgram(Program $program): bool
    {
        return $program->group_id === null
            ? $this->canAccess($program->club_id, $program->category_id)
            : $this->canAccessGroup($program->club_id, $program->category_id, $program->group_id);
    }

    /**
     * Changing a program or its sessions. A whole-class program is not for a user limited to some groups.
     */
    public function canManageProgram(Program $program): bool
    {
        return $this->canAccessGroup($program->club_id, $program->category_id, $program->group_id);
    }

    /**
     * What belongs to the class as a whole: its groups, its settings, its whole-class programs.
     */
    public function canManageClass(?int $clubId, ?int $categoryId): bool
    {
        return $this->canAccess($clubId, $categoryId)
            && $this->allowedGroupIds($clubId, $categoryId) === null;
    }

    private static function classKey(int $clubId, int $categoryId): string
    {
        return "{$clubId}:{$categoryId}";
    }

    public function canAccess(?int $clubId, ?int $categoryId = null): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        if ($clubId === null || ! $this->accessMap()->has($clubId)) {
            return false;
        }

        $allowedCategoryIds = $this->accessMap()->get($clubId);

        return $allowedCategoryIds === null
            || $categoryId === null
            || in_array($categoryId, $allowedCategoryIds, true);
    }

    /**
     * Restrict a query over rows carrying club / category columns to what the user may access.
     */
    public function constrainQuery(
        Builder|QueryBuilder|Relation $query,
        string $clubColumn = 'club_id',
        string $categoryColumn = 'category_id'
    ): Builder|QueryBuilder|Relation {
        if ($this->isAdmin()) {
            return $query;
        }

        $map = $this->accessMap();

        if ($map->isEmpty()) {
            return $query->whereRaw('1 = 0');
        }

        $unrestrictedClubIds = $map->filter(fn (?array $categoryIds) => $categoryIds === null)->keys()->all();
        $restricted = $map->reject(fn (?array $categoryIds) => $categoryIds === null);

        return $query->where(function ($inner) use ($unrestrictedClubIds, $restricted, $clubColumn, $categoryColumn) {
            if ($unrestrictedClubIds !== []) {
                $inner->orWhereIn($clubColumn, $unrestrictedClubIds);
            }

            foreach ($restricted as $clubId => $categoryIds) {
                $inner->orWhere(fn ($pair) => $pair->where($clubColumn, $clubId)->whereIn($categoryColumn, $categoryIds));
            }
        });
    }

    /**
     * Restrict a query over students to the ones the user may access, groups included.
     * A student without a group is only for users with the whole class.
     */
    public function constrainStudents(
        Builder|QueryBuilder|Relation $query,
        string $clubColumn = 'club_id',
        string $categoryColumn = 'category_id',
        string $groupColumn = 'group_id'
    ): Builder|QueryBuilder|Relation {
        return $this->constrainGroups(
            $this->constrainQuery($query, $clubColumn, $categoryColumn),
            $clubColumn,
            $categoryColumn,
            $groupColumn,
            false
        );
    }

    /**
     * Restrict a query over programs to the ones the user may see: their groups' and the whole-class ones.
     */
    public function constrainPrograms(
        Builder|QueryBuilder|Relation $query,
        string $clubColumn = 'club_id',
        string $categoryColumn = 'category_id',
        string $groupColumn = 'group_id'
    ): Builder|QueryBuilder|Relation {
        return $this->constrainGroups(
            $this->constrainQuery($query, $clubColumn, $categoryColumn),
            $clubColumn,
            $categoryColumn,
            $groupColumn,
            true
        );
    }

    /**
     * Restrict a query over attendances to the user's own students, for counts shown beside their roster.
     * Unchanged for a user who is not limited to groups anywhere.
     */
    public function constrainAttendances(Builder|QueryBuilder|Relation $query, string $studentColumn = 'student_id'): Builder|QueryBuilder|Relation
    {
        if ($this->groupLimits()->isEmpty()) {
            return $query;
        }

        return $query->whereIn($studentColumn, $this->constrainStudents(Student::withTrashed())->select('students.id'));
    }

    private function constrainGroups(
        Builder|QueryBuilder|Relation $query,
        string $clubColumn,
        string $categoryColumn,
        string $groupColumn,
        bool $withoutGroupToo
    ): Builder|QueryBuilder|Relation {
        foreach ($this->groupLimits() as $classKey => $groupIds) {
            [$clubId, $categoryId] = array_map('intval', explode(':', $classKey));

            $query->where(function ($class) use ($clubColumn, $categoryColumn, $groupColumn, $clubId, $categoryId, $groupIds, $withoutGroupToo) {
                $class->where($clubColumn, '!=', $clubId)
                    ->orWhere($categoryColumn, '!=', $categoryId)
                    ->orWhereIn($groupColumn, $groupIds);

                if ($withoutGroupToo) {
                    $class->orWhereNull($groupColumn);
                }
            });
        }

        return $query;
    }

    public function notificationPreferences(): HasMany
    {
        return $this->hasMany(NotificationPreference::class);
    }

    /**
     * Return the preference row for the given notification type, or an
     * unsaved default (in_app=true, push=true, email=false) when missing.
     */
    public function preferenceFor(string $type): NotificationPreference
    {
        $existing = $this->notificationPreferences()
            ->where('type', $type)
            ->first();

        if ($existing) {
            return $existing;
        }

        return new NotificationPreference([
            'user_id' => $this->id,
            'type' => $type,
            'in_app' => true,
            'push' => true,
            'email' => false,
        ]);
    }

    /**
     * Expo push tokens of the devices this user signed in on.
     */
    public function pushTokens(): HasMany
    {
        return $this->hasMany(DevicePushToken::class);
    }

    /**
     * Channels a notification of the given type should go through for this user.
     *
     * The database row doubles as the dedup record notifiers check before sending
     * again, so it is also written when only push is enabled.
     *
     * @return array<int, string>
     */
    public function notificationChannelsFor(string $type): array
    {
        $pref = $this->preferenceFor($type);
        $meta = Registry::get($type) ?? [];

        $wantsPush = $pref->push
            && ($meta['allow_push'] ?? false)
            && $this->pushTokens()->exists();

        $channels = [];

        if ($pref->in_app || $wantsPush) {
            $channels[] = 'database';
        }

        if ($pref->in_app && $pref->email && ($meta['allow_email'] ?? false)) {
            $channels[] = 'mail';
        }

        if ($wantsPush) {
            $channels[] = ExpoPushChannel::class;
        }

        return $channels;
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logOnly(['name', 'last_name', 'phone', 'role', 'email'])
            ->logOnlyDirty()
            ->setDescriptionForEvent(function (string $eventName) {
                $events = [
                    'created' => 'تم إنشاء المستخدم',
                    'updated' => 'تم تحديث المستخدم',
                    'deleted' => 'تم حذف المستخدم',
                ];

                return $events[$eventName] ?? "تم {$eventName} المستخدم";
            })
            ->useLogName('user');
    }

    public function getLogs()
    {
        return $this->activities()->orderBy('created_at', 'desc')->get();
    }

    public static function getActivityLogs()
    {
        return ActivityLog::getLogsByType('user');
    }
}
