<?php

use App\Models\Category;
use App\Models\Club;
use App\Models\Group;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->admin = User::factory()->create(['role' => 'admin']);
    $this->club = Club::factory()->create();
    $this->otherClub = Club::factory()->create();
    [$this->category, $this->otherCategory] = Category::factory()->count(2)->create();

    $group = fn (Club $club, Category $category, string $name): Group => Group::factory()->create([
        'club_id' => $club->id,
        'category_id' => $category->id,
        'name' => $name,
    ]);
    $this->groupA = $group($this->club, $this->category, 'أ');
    $this->groupB = $group($this->club, $this->category, 'ب');
    $this->otherCategoryGroup = $group($this->club, $this->otherCategory, 'أ');
    $this->otherClubGroup = $group($this->otherClub, $this->category, 'أ');

    $this->form = fn (array $changes = []): array => array_replace([
        'firstName' => 'أحمد',
        'lastName' => 'محمد',
        'clubs' => [$this->club->id],
        'club_categories' => [$this->club->id => [$this->category->id]],
        'groups' => [$this->groupA->id],
        'role' => 'staff',
        'phone' => '0555555555',
        'mail' => 'staff@example.com',
    ], $changes);
});

it('limits a new personnel to the chosen groups', function () {
    $this->actingAs($this->admin)
        ->post(route('personnels.store'), ($this->form)())
        ->assertRedirect(route('personnels.index'));

    $user = User::where('email', 'staff@example.com')->firstOrFail();

    expect($user->allowedGroupIds($this->club->id, $this->category->id))->toBe([$this->groupA->id])
        ->and($user->canManageClass($this->club->id, $this->category->id))->toBeFalse();
});

it('leaves the whole class open when no group is chosen', function () {
    $this->actingAs($this->admin)
        ->post(route('personnels.store'), ($this->form)(['groups' => []]))
        ->assertRedirect(route('personnels.index'));

    $user = User::where('email', 'staff@example.com')->firstOrFail();

    expect($user->allowedGroupIds($this->club->id, $this->category->id))->toBeNull()
        ->and($user->groupRestrictions()->count())->toBe(0);
});

it('refuses a group whose class is not chosen', function (string $which) {
    $group = match ($which) {
        'another category' => $this->otherCategoryGroup,
        'another club' => $this->otherClubGroup,
    };

    $this->actingAs($this->admin)
        ->post(route('personnels.store'), ($this->form)(['groups' => [$group->id]]))
        ->assertSessionHasErrors(['groups' => 'لا يمكن تحديد فوج من قسم غير مختار']);

    expect(User::where('email', 'staff@example.com')->first()?->groupRestrictions()->count() ?? 0)->toBe(0);
})->with(['another category', 'another club']);

it('refuses a group when the club has every class open', function () {
    $this->actingAs($this->admin)
        ->post(route('personnels.store'), ($this->form)(['club_categories' => []]))
        ->assertSessionHasErrors('groups');
});

it('refuses a group that does not exist', function () {
    $this->actingAs($this->admin)
        ->post(route('personnels.store'), ($this->form)(['groups' => [999999]]))
        ->assertSessionHasErrors('groups.0');
});

it('changes and lifts the groups of an existing personnel', function () {
    $staff = User::factory()->create(['role' => 'staff', 'email' => 'staff@example.com']);
    $staff->clubs()->attach($this->club);
    $staff->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);
    $staff->groupRestrictions()->attach($this->groupA);

    $this->actingAs($this->admin)
        ->post(route('personnels.update.post', $staff), ($this->form)(['groups' => [$this->groupB->id]]))
        ->assertRedirect(route('personnels.index'));

    expect($staff->fresh()->allowedGroupIds($this->club->id, $this->category->id))->toBe([$this->groupB->id]);

    $this->actingAs($this->admin)
        ->post(route('personnels.update.post', $staff), ($this->form)(['groups' => []]))
        ->assertRedirect(route('personnels.index'));

    expect($staff->fresh()->allowedGroupIds($this->club->id, $this->category->id))->toBeNull();
});

it('gives the edit form the groups and the ones the personnel has', function () {
    $staff = User::factory()->create(['role' => 'staff']);
    $staff->clubs()->attach($this->club);
    $staff->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);
    $staff->groupRestrictions()->attach($this->groupA);

    $this->actingAs($this->admin)->get(route('personnels.edit', $staff))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('personnelGroups', [$this->groupA->id])
            ->has('groups', 4)
            ->where('groups.0.deleted', false)
        );
});

it('keeps showing a deleted group the personnel is still limited to', function () {
    $staff = User::factory()->create(['role' => 'staff']);
    $staff->clubs()->attach($this->club);
    $staff->categoryRestrictions()->attach($this->category, ['club_id' => $this->club->id]);
    $staff->groupRestrictions()->attach($this->groupA);
    $this->groupA->delete();

    $this->actingAs($this->admin)->get(route('personnels.edit', $staff))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('personnelGroups', [$this->groupA->id])
            ->has('groups', 4)
            ->where('groups', fn ($groups) => collect($groups)->firstWhere('id', $this->groupA->id)['deleted'] === true)
        );

    $this->actingAs($this->admin)->get(route('personnels.create'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('groups', 3));

    // Saving the form as it was loaded keeps the limit on the deleted group.
    $this->actingAs($this->admin)
        ->post(route('personnels.update.post', $staff), ($this->form)(['mail' => $staff->email]))
        ->assertRedirect(route('personnels.index'));

    expect($staff->fresh()->allowedGroupIds($this->club->id, $this->category->id))->toBe([$this->groupA->id]);
});
