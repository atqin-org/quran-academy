<laravel-boost-guidelines>
=== foundation rules ===

# Laravel Boost Guidelines

The Laravel Boost guidelines are specifically curated by Laravel maintainers for this application. These guidelines should be followed closely to enhance the user's satisfaction building Laravel applications.

## Foundational Context
This application is a Laravel application and its main Laravel ecosystems package & versions are below. You are an expert with them all. Ensure you abide by these specific packages & versions.

- php - 8.4.1
- inertiajs/inertia-laravel (INERTIA) - v2
- laravel/framework (LARAVEL) - v11
- laravel/prompts (PROMPTS) - v0
- laravel/sanctum (SANCTUM) - v4
- tightenco/ziggy (ZIGGY) - v2
- laravel/breeze (BREEZE) - v2
- laravel/mcp (MCP) - v0
- laravel/pint (PINT) - v1
- laravel/sail (SAIL) - v1
- laravel/telescope (TELESCOPE) - v5
- pestphp/pest (PEST) - v2
- phpunit/phpunit (PHPUNIT) - v10
- @inertiajs/react (INERTIA) - v2
- react (REACT) - v18
- tailwindcss (TAILWINDCSS) - v3

## Conventions
- You must follow all existing code conventions used in this application. When creating or editing a file, check sibling files for the correct structure, approach, naming.
- Use descriptive names for variables and methods. For example, `isRegisteredForDiscounts`, not `discount()`.
- Check for existing components to reuse before writing a new one.

## Verification Scripts
- Do not create verification scripts or tinker when tests cover that functionality and prove it works. Unit and feature tests are more important.

## Application Structure & Architecture
- Stick to existing directory structure - don't create new base folders without approval.
- Do not change the application's dependencies without approval.

## Frontend Bundling
- If the user doesn't see a frontend change reflected in the UI, it could mean they need to run `npm run build`, `npm run dev`, or `composer run dev`. Ask them.

## Replies
- Be concise in your explanations - focus on what's important rather than explaining obvious details.

## Documentation Files
- You must only create documentation files if explicitly requested by the user.


=== boost rules ===

## Laravel Boost
- Laravel Boost is an MCP server that comes with powerful tools designed specifically for this application. Use them.

## Artisan
- Use the `list-artisan-commands` tool when you need to call an Artisan command to double check the available parameters.

## URLs
- Whenever you share a project URL with the user you should use the `get-absolute-url` tool to ensure you're using the correct scheme, domain / IP, and port.

## Tinker / Debugging
- You should use the `tinker` tool when you need to execute PHP to debug code or query Eloquent models directly.
- Use the `database-query` tool when you only need to read from the database.

## Reading Browser Logs With the `browser-logs` Tool
- You can read browser logs, errors, and exceptions using the `browser-logs` tool from Boost.
- Only recent browser logs will be useful - ignore old logs.

## Searching Documentation (Critically Important)
- Boost comes with a powerful `search-docs` tool you should use before any other approaches. This tool automatically passes a list of installed packages and their versions to the remote Boost API, so it returns only version-specific documentation specific for the user's circumstance. You should pass an array of packages to filter on if you know you need docs for particular packages.
- The 'search-docs' tool is perfect for all Laravel related packages, including Laravel, Inertia, Livewire, Filament, Tailwind, Pest, Nova, Nightwatch, etc.
- You must use this tool to search for Laravel-ecosystem documentation before falling back to other approaches.
- Search the documentation before making code changes to ensure we are taking the correct approach.
- Use multiple, broad, simple, topic based queries to start. For example: `['rate limiting', 'routing rate limiting', 'routing']`.
- Do not add package names to queries - package information is already shared. For example, use `test resource table`, not `filament 4 test resource table`.

### Available Search Syntax
- You can and should pass multiple queries at once. The most relevant results will be returned first.

1. Simple Word Searches with auto-stemming - query=authentication - finds 'authenticate' and 'auth'
2. Multiple Words (AND Logic) - query=rate limit - finds knowledge containing both "rate" AND "limit"
3. Quoted Phrases (Exact Position) - query="infinite scroll" - Words must be adjacent and in that order
4. Mixed Queries - query=middleware "rate limit" - "middleware" AND exact phrase "rate limit"
5. Multiple Queries - queries=["authentication", "middleware"] - ANY of these terms


=== php rules ===

## PHP

- Always use curly braces for control structures, even if it has one line.

### Constructors
- Use PHP 8 constructor property promotion in `__construct()`.
    - <code-snippet>public function __construct(public GitHub $github) { }</code-snippet>
- Do not allow empty `__construct()` methods with zero parameters.

### Type Declarations
- Always use explicit return type declarations for methods and functions.
- Use appropriate PHP type hints for method parameters.

<code-snippet name="Explicit Return Types and Method Params" lang="php">
protected function isAccessible(User $user, ?string $path = null): bool
{
    ...
}
</code-snippet>

## Comments
- Prefer PHPDoc blocks over comments. Never use comments within the code itself unless there is something _very_ complex going on.

## PHPDoc Blocks
- Add useful array shape type definitions for arrays when appropriate.

## Enums
- Typically, keys in an Enum should be TitleCase. For example: `FavoritePerson`, `BestLake`, `Monthly`.


=== tests rules ===

## Test Enforcement

- Every change must be programmatically tested. Write a new test or update an existing test, then run the affected tests to make sure they pass.
- Run the minimum number of tests needed to ensure code quality and speed. Use `php artisan test` with a specific filename or filter.


=== inertia-laravel/core rules ===

## Inertia Core

- Inertia.js components should be placed in the `resources/js/Pages` directory unless specified differently in the JS bundler (vite.config.js).
- Use `Inertia::render()` for server-side routing instead of traditional Blade views.
- Use `search-docs` for accurate guidance on all things Inertia.

<code-snippet lang="php" name="Inertia::render Example">
// routes/web.php example
Route::get('/users', function () {
    return Inertia::render('Users/Index', [
        'users' => User::all()
    ]);
});
</code-snippet>


=== inertia-laravel/v2 rules ===

## Inertia v2

- Make use of all Inertia features from v1 & v2. Check the documentation before making any changes to ensure we are taking the correct approach.

### Inertia v2 New Features
- Polling
- Prefetching
- Deferred props
- Infinite scrolling using merging props and `WhenVisible`
- Lazy loading data on scroll

### Deferred Props & Empty States
- When using deferred props on the frontend, you should add a nice empty state with pulsing / animated skeleton.

### Inertia Form General Guidance
- The recommended way to build forms when using Inertia is with the `<Form>` component - a useful example is below. Use `search-docs` with a query of `form component` for guidance.
- Forms can also be built using the `useForm` helper for more programmatic control, or to follow existing conventions. Use `search-docs` with a query of `useForm helper` for guidance.
- `resetOnError`, `resetOnSuccess`, and `setDefaultsOnSuccess` are available on the `<Form>` component. Use `search-docs` with a query of 'form component resetting' for guidance.


=== laravel/core rules ===

## Do Things the Laravel Way

- Use `php artisan make:` commands to create new files (i.e. migrations, controllers, models, etc.). You can list available Artisan commands using the `list-artisan-commands` tool.
- If you're creating a generic PHP class, use `php artisan make:class`.
- Pass `--no-interaction` to all Artisan commands to ensure they work without user input. You should also pass the correct `--options` to ensure correct behavior.

### Database
- Always use proper Eloquent relationship methods with return type hints. Prefer relationship methods over raw queries or manual joins.
- Use Eloquent models and relationships before suggesting raw database queries
- Avoid `DB::`; prefer `Model::query()`. Generate code that leverages Laravel's ORM capabilities rather than bypassing them.
- Generate code that prevents N+1 query problems by using eager loading.
- Use Laravel's query builder for very complex database operations.

### Model Creation
- When creating new models, create useful factories and seeders for them too. Ask the user if they need any other things, using `list-artisan-commands` to check the available options to `php artisan make:model`.

### APIs & Eloquent Resources
- For APIs, default to using Eloquent API Resources and API versioning unless existing API routes do not, then you should follow existing application convention.

### Controllers & Validation
- Always create Form Request classes for validation rather than inline validation in controllers. Include both validation rules and custom error messages.
- Check sibling Form Requests to see if the application uses array or string based validation rules.

### Queues
- Use queued jobs for time-consuming operations with the `ShouldQueue` interface.

### Authentication & Authorization
- Use Laravel's built-in authentication and authorization features (gates, policies, Sanctum, etc.).

### URL Generation
- When generating links to other pages, prefer named routes and the `route()` function.

### Configuration
- Use environment variables only in configuration files - never use the `env()` function directly outside of config files. Always use `config('app.name')`, not `env('APP_NAME')`.

### Testing
- When creating models for tests, use the factories for the models. Check if the factory has custom states that can be used before manually setting up the model.
- Faker: Use methods such as `$this->faker->word()` or `fake()->randomDigit()`. Follow existing conventions whether to use `$this->faker` or `fake()`.
- When creating tests, make use of `php artisan make:test [options] {name}` to create a feature test, and pass `--unit` to create a unit test. Most tests should be feature tests.

### Vite Error
- If you receive an "Illuminate\Foundation\ViteException: Unable to locate file in Vite manifest" error, you can run `npm run build` or ask the user to run `npm run dev` or `composer run dev`.


=== laravel/v11 rules ===

## Laravel 11

- Use the `search-docs` tool to get version specific documentation.
- Laravel 11 brought a new streamlined file structure which this project now uses.

### Laravel 11 Structure
- No middleware files in `app/Http/Middleware/`.
- `bootstrap/app.php` is the file to register middleware, exceptions, and routing files.
- `bootstrap/providers.php` contains application specific service providers.
- **No app\Console\Kernel.php** - use `bootstrap/app.php` or `routes/console.php` for console configuration.
- **Commands auto-register** - files in `app/Console/Commands/` are automatically available and do not require manual registration.

### Database
- When modifying a column, the migration must include all of the attributes that were previously defined on the column. Otherwise, they will be dropped and lost.
- Laravel 11 allows limiting eagerly loaded records natively, without external packages: `$query->latest()->limit(10);`.

### Models
- Casts can and likely should be set in a `casts()` method on a model rather than the `$casts` property. Follow existing conventions from other models.

### New Artisan Commands
- List Artisan commands using Boost's MCP tool, if available. New commands available in Laravel 11:
    - `php artisan make:enum`
    - `php artisan make:class `
    - `php artisan make:interface `


=== pint/core rules ===

## Laravel Pint Code Formatter

- You must run `vendor/bin/pint --dirty` before finalizing changes to ensure your code matches the project's expected style.
- Do not run `vendor/bin/pint --test`, simply run `vendor/bin/pint` to fix any formatting issues.


=== pest/core rules ===

## Pest
### Testing
- If you need to verify a feature is working, write or update a Unit / Feature test.

### Pest Tests
- All tests must be written using Pest. Use `php artisan make:test --pest {name}`.
- You must not remove any tests or test files from the tests directory without approval. These are not temporary or helper files - these are core to the application.
- Tests should test all of the happy paths, failure paths, and weird paths.
- Tests live in the `tests/Feature` and `tests/Unit` directories.
- Pest tests look and behave like this:
<code-snippet name="Basic Pest Test Example" lang="php">
it('is true', function () {
    expect(true)->toBeTrue();
});
</code-snippet>

### Running Tests
- Run the minimal number of tests using an appropriate filter before finalizing code edits.
- To run all tests: `php artisan test`.
- To run all tests in a file: `php artisan test tests/Feature/ExampleTest.php`.
- To filter on a particular test name: `php artisan test --filter=testName` (recommended after making a change to a related file).
- When the tests relating to your changes are passing, ask the user if they would like to run the entire test suite to ensure everything is still passing.

### Pest Assertions
- When asserting status codes on a response, use the specific method like `assertForbidden` and `assertNotFound` instead of using `assertStatus(403)` or similar, e.g.:
<code-snippet name="Pest Example Asserting postJson Response" lang="php">
it('returns all', function () {
    $response = $this->postJson('/api/docs', []);

    $response->assertSuccessful();
});
</code-snippet>

### Mocking
- Mocking can be very helpful when appropriate.
- When mocking, you can use the `Pest\Laravel\mock` Pest function, but always import it via `use function Pest\Laravel\mock;` before using it. Alternatively, you can use `$this->mock()` if existing tests do.
- You can also create partial mocks using the same import or self method.

### Datasets
- Use datasets in Pest to simplify tests which have a lot of duplicated data. This is often the case when testing validation rules, so consider going with this solution when writing tests for validation rules.

<code-snippet name="Pest Dataset Example" lang="php">
it('has emails', function (string $email) {
    expect($email)->not->toBeEmpty();
})->with([
    'james' => 'james@laravel.com',
    'taylor' => 'taylor@laravel.com',
]);
</code-snippet>


=== inertia-react/core rules ===

## Inertia + React

- Use `router.visit()` or `<Link>` for navigation instead of traditional links.

<code-snippet name="Inertia Client Navigation" lang="react">

import { Link } from '@inertiajs/react'
<Link href="/">Home</Link>

</code-snippet>


=== inertia-react/v2/forms rules ===

## Inertia + React Forms

<code-snippet name="`<Form>` Component Example" lang="react">

import { Form } from '@inertiajs/react'

export default () => (
    <Form action="/users" method="post">
        {({
            errors,
            hasErrors,
            processing,
            wasSuccessful,
            recentlySuccessful,
            clearErrors,
            resetAndClearErrors,
            defaults
        }) => (
        <>
        <input type="text" name="name" />

        {errors.name && <div>{errors.name}</div>}

        <button type="submit" disabled={processing}>
            {processing ? 'Creating...' : 'Create User'}
        </button>

        {wasSuccessful && <div>User created successfully!</div>}
        </>
    )}
    </Form>
)

</code-snippet>


=== tailwindcss/core rules ===

## Tailwind Core

- Use Tailwind CSS classes to style HTML, check and use existing tailwind conventions within the project before writing your own.
- Offer to extract repeated patterns into components that match the project's conventions (i.e. Blade, JSX, Vue, etc..)
- Think through class placement, order, priority, and defaults - remove redundant classes, add classes to parent or child carefully to limit repetition, group elements logically
- You can use the `search-docs` tool to get exact examples from the official documentation when needed.

### Spacing
- When listing items, use gap utilities for spacing, don't use margins.

    <code-snippet name="Valid Flex Gap Spacing Example" lang="html">
        <div class="flex gap-8">
            <div>Superior</div>
            <div>Michigan</div>
            <div>Erie</div>
        </div>
    </code-snippet>


### Dark Mode
- If existing pages and components support dark mode, new pages and components must support dark mode in a similar way, typically using `dark:`.


=== tailwindcss/v3 rules ===

## Tailwind 3

- Always use Tailwind CSS v3 - verify you're using only classes supported by this version.
</laravel-boost-guidelines>

# Project-specific context (Quran Academy)

This block is hand-maintained — keep edits minimal and outside the `<laravel-boost-guidelines>` block above (that section is auto-managed).

## Repository

- **Monorepo**: the Laravel + Inertia web app is the repository root; the Expo mobile app is in `mobile/` with its own `package.json`, lockfile and `AGENTS.md`. They are not npm workspaces. Run mobile commands from `mobile/`.
- **Actual versions**: Laravel 13, Inertia 3, React 19, Pest 4, Tailwind 3. The versions listed in the Boost block above are out of date.
- **Two release lines, decided by the files a commit touches** (`.github/release/by-path.mjs`): a `feat`/`fix`/`perf` commit that touches files outside `mobile/` releases the website (`v0.1.x`, `.releaserc.json`); one that touches `mobile/` releases the app (`mobile-v0.0.x`, `mobile/release.config.mjs`); one that touches both releases both. The `mobile` scope is optional and only for reading. `chore`, `docs`, `ci`, `test`… release nothing.
- **App versions**: every app release raises the last number. Only a commit marked with an exclamation mark (`feat!: …`) that touches `mobile/` raises the middle number. The first number stays 0 until the owner says otherwise. `.github/workflows/mobile-release.yml` builds the APK and attaches it to the release; nobody writes a version number by hand (`mobile/app.config.js` receives it).
- **GitHub's "Latest" badge belongs to the website.** Installed servers ask GitHub for the latest release to show «يتوفر الإصدار …» (`app/Services/VersionChecker.php`; older installs read `/releases/latest` directly). App releases are therefore published with `make_latest` off by `mobile-release.yml`, and the website's tags must stay `v0.1.x`. Release titles are `Web 0.1.20` and `Mobile 0.0.2`.
- **One app, servers on different versions.** The Play Store will hold a single app while each club's server is updated when its owner chooses, so:
  - The API (`app/Http/Controllers/Api/V1`) only grows. Add fields and endpoints; never remove or rename one, change its type or give it a new meaning. Raise `api_version` in `ServerController` with each addition.
  - The app must keep working with every server from `MIN_API_VERSION` (`mobile/src/api/client.ts`) up. A feature the server does not have yet shows «السيرفر يحتاج إلى تحديث» for that action only; everything else keeps working. Never make the app require the newest server.
  - Raise `MIN_API_VERSION` only when the owner decides to drop old servers.
- **Not in git**: `figma/` (design reference) and `fonts/` (the owner's Thmanyah originals). The Thmanyah licence forbids publishing the files and the repository is public, so the apps use Noto Naskh Arabic for headings instead. Do not add Thmanyah files to either app.

## Redesign

- `REDESIGN_PLAN.md` is the plan. Figma decides the look only; the existing Laravel business logic always stays as it is.
- **Design tokens** live in `resources/css/app.css` (web) and `mobile/src/theme/tokens.ts` (mobile). Change both together: `tests/Unit/DesignTokensTest.php` fails if they differ. Never use a raw palette colour or a fixed Tailwind colour class in new code.
- New size or shadow names must also be added to `extendTailwindMerge` in `resources/js/lib/utils.ts`, or `cn()` drops them. Never name a shadow after a colour (`shadow-card` would also tint the shadow).
- **No fixed colours**: `tests/Unit/DesignTokensTest.php` fails on any `bg-gray-100`, `text-red-600`, `bg-white`, hex colour and the like under `resources/js`. Use the semantic classes (`bg-subtle`, `text-fg-muted`, `border-border-strong`, `text-danger-fg`, `bg-overlay`…).
- **Labels and colours of stored values** (attendance status, rating, role, balance state) come from `resources/js/lib/domain.ts`. Do not write another map of them in a page.
- **Build pages from `resources/js/Components/shared/`**: `PageHeader` (breadcrumbs, title, actions, bell), `SectionCard`, `Field`, `StatCard`, `EmptyState`, `Banner`, `Chip`, `FilterMenu`, `SearchInput`, `Segmented`, `Stepper`, `DateInput`, `DigitsInput`, `ConfirmDialog`, `DetailList`, `StatusTag`, `LinkPagination`. Use `ConfirmDialog` instead of `confirm()`.
- Every page must work in light and dark (`next-themes`, switch in the account menu) and at 390 px wide.

## User preferences

- **Replies**: short and direct. State what changed and what file paths were touched; don't restate the request or pad with summaries.
- **Plans before big changes**: for any non-trivial multi-file feature, propose a plan (via plan mode if available) before editing.
- **Verify in the browser** for UI changes, not just builds/tests. Use the Playwright MCP when available; otherwise ask the user to reload and confirm.
- **Always run `vendor/bin/pint --dirty`** before considering a PHP task done. Run `npm run build` for any frontend change.
- **Don't introduce new top-level folders, dependencies, or abstractions without approval.** Follow what's already in `app/Actions/`, `app/Http/Requests/`, `resources/js/Components/`.

## RTL & UI conventions

- **Project is RTL-only** (Arabic). `<html dir="rtl">` is set in `resources/views/app.blade.php`. Never use physical-side Tailwind classes (`ml-*`, `mr-*`, `pl-*`, `pr-*`, `left-*`, `right-*`, `border-l/r`, `rounded-l/r`, `text-left`, `text-right`). Use logical equivalents: `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `border-s/e`, `rounded-s/e`, `text-start`, `text-end`.
- **Radix primitives and direction** — Radix does not inherit `dir="rtl"` from a parent. The wrappers in `Components/ui` (`Tabs`, `Select`, `DropdownMenu`, `Popover`, `Dialog`, `Sheet`) now default to `dir="rtl"`, so pages no longer pass it. `ScrollArea` still needs `dir="rtl"`; when you add a new Radix primitive, give its wrapper the same default.
- **Hidden elements need a positioned ancestor**: `sr-only` and other `absolute` elements are placed against the nearest `relative` ancestor. Without one they land outside the scrolling panel of `DashboardLayout`, make the page itself taller than the screen, and on a phone a tap that focuses them (a hidden radio in a card) scrolls the whole page away. The panel is `relative`; give a card that hides an input `relative` too (see `Components/shared/OptionCard.tsx`).
- **Label + control stacking**: shadcn `<Label>` is inline (label default). If you pair it with an inline-level control (e.g. `inline-flex` segmented buttons), they collapse onto the same line. Either make the control block-level (`flex w-fit`) or wrap the Label so it gets its own line. shadcn `<SelectTrigger>` and `<Input>` are already block-level — safe.
- **No native `<input type="number">`** — the browser spinner arrows and scroll-wheel mutation are unwanted. Use a custom +/− stepper with `type="text"`, `inputMode="numeric"`, `pattern="[0-9]*"`, and digit-only filtering. Use `Components/shared/DigitsInput.tsx`, or see `MistakesStepper` in `resources/js/Components/Repetitions/ThumnButton.tsx`.
- **Inertia local-state sync**: Inertia pages that copy a prop into `useState(initialProps)` (e.g. for optimistic UI) must add `useEffect(() => setLocal(initialProps), [initialProps])` — otherwise `router.reload({ only: [...] })` after a save updates the props but leaves the local state stale (visible as dots/bars that don't refresh). See [resources/js/Pages/Dashboard/Sessions/Attendance.tsx](resources/js/Pages/Dashboard/Sessions/Attendance.tsx) (`students` state).

## Color semantics (ratings & status)

- Rating values are `great | good | mid | bad | not_memorized` (Arabic display: `جيد جدا / جيد / متوسط / ضعيف / لم يحفظ`).
- Colour is a small signal (text, icon or dot) on a grey surface, always with a word or icon next to it. Use the `rating-*`, `present`/`absent`/`excused`/`late`/`kicked`, `success`/`danger`/`warning`/`info` and `progress-*` tokens.
- Color mapping: **great → green**, **good → neutral**, **mid → orange**, **bad → red**, **not_memorized → muted grey**.
- **Progress bars**: memorization (`حفظ`) = `progress-hifdh` (green); repetition (`تكرار`) = `progress-tikrar` (blue).
- **Accents** (added 2026-12-18 at the owner's request, for a little colour): an icon or initials may sit on a soft tint (`bg-success-soft`, `bg-info-soft`, `bg-warning-soft`, `bg-danger-soft`; `toneColor(theme, tone).soft` on mobile). Green is for memorization and money, blue for repetition and people, orange for attendance, red for what needs attention. Use `ACCENT` and `nameTint()` from `lib/domain.ts`; the tint is decoration and never the only signal.
- Pages that have not been redesigned yet still use the old emerald/amber/red classes; replace them when you restyle the page, not before.
- **Aggregated indicator dots** (e.g. on the `تكرار` row button) use the "all-or-amber" rule: green only when **every** rated section is `good`, red only when **every** rated section is `bad`, anything else (mixed or any `mid`) is amber.

## Domain glossary

- **Hizb** (`ahzab` table) — Quran chapter. 60 total; numbered 1–60.
- **Thoman** (`athman` table) — 1/8 of a hizb. 8 per hizb, 480 total.
- **Memorization direction** (`students.memorization_direction`) — `ascending` (1 → 30) or `descending` (60 → 31). Stored per-student, with `last_hizb_ascending` and `last_hizb_descending` defining the memorized envelope.
- **Section / المقطع** — one tested hizb's worth of repetition work. A session can contain many.
- **المستظهر** (tester) — the listener evaluating a recitation. Either the logged-in user (مشرف) or another student attending the same session (طالب). Stored as two nullable FKs on `repetitions` (`tester_user_id` XOR `tester_student_id`) — enforced at app level via FormRequest (`required_without` + `different:student_id`).
- **Per-thumn result** — `good (✓) | bad (✗) | skip (—)`. `skip` is stored as the **absence of a `repetition_thumns` row**, not as an enum value. `bad` adds `mistakes_count` (int) + `note` (text).

## Backend conventions

- **Actions** live under `app/Actions/<Domain>/Verb<Domain>Action.php` (e.g. `RecordAttendanceAction`, `RecordRepetitionsAction`). They take dependency objects + a primitives payload, run inside `DB::transaction`, log via Spatie activity log, and return a small result array.
- **Who may see what** is decided in `app/Models/User.php`, never in a controller. A staff member has clubs, optionally some categories of a club (`category_club_user`), and optionally some groups of a category (`group_user`); no rows at a level means everything at that level. Use `constrainStudents()` / `constrainPrograms()` for lists and `canAccessStudent()`, `canViewProgram()`, `canManageProgram()`, `canManageClass()`, `ensureGroupAllowed()` for single checks; plain `canAccess()` only says the class is open. A member limited to groups sees a whole-class program and records their own students in it (`ProgramSession::rosterQuery($user)`) but cannot change it, never sees students without a group, and cannot create, delete or merge groups. Deleting a group keeps its `group_user` rows on purpose, so a deletion never opens the rest of the class to someone.
- **Condition alerts stay locked** (owner's decision, 2027-01-01): late payment, attendance not recorded and over capacity cannot be marked as read until the cause is fixed, unless an admin unlocks the kind in «أنواع التنبيهات». `TargetedNotifier` keeps one alert per cause and stamps it `resolved` when the cause ends, so a read alert is not sent again while its cause continues.
- **One action for web and API**: a rule that both the Inertia controller and `app/Http/Controllers/Api/V1` need lives in an Action that both call (archiving and restoring a student, creating, updating and deleting a program, adding, moving, cancelling a session and marking it optional). Do not copy a rule into an API controller.
- **Bulk save flow**: controller method validates via FormRequest → calls Action → `return back()->with('success', '...')`. Frontend uses `router.post(..., { preserveScroll: true, preserveState: true, onSuccess: closeModal })`. The back-redirect refreshes Inertia props.
- **Cross-row validation** (e.g. "thumn must belong to this section's hizb", "hizb must be inside student envelope") lives in the Action, not the FormRequest. Throw `ValidationException::withMessages([...])` with Arabic messages indexed by dotted path (`"sections.{$i}.hizb_id"`).
- **Cumulative projections** for the frontend belong on the model as instance methods returning `Illuminate\Support\Collection` (e.g. `Student::testedThumns()`, `Student::testedHizbs()`). They chain through `groupBy`/`map`/`values`, so the return type **must** be `Support\Collection`, not `Eloquent\Collection`.
- **No DB-level CHECK constraints** — dev + tests run on SQLite which can't `ALTER TABLE ADD CONSTRAINT` cleanly. Enforce invariants in FormRequest + Action.

## Tooling shortcuts

- **Start everything**: `composer run dev` (concurrent: `artisan serve`, `queue:listen`, `npm run dev`, `schedule:work`).
- **MCP tools available**: `laravel-boost` (`last-error`, `read-log-entries`, `browser-logs`, `tinker`, `database-query`, `search-docs`), `playwright` (browser navigation/screenshots when connected). Prefer `last-error` over reading logs by hand.
- **Merging the two «أقل من 10 سنوات» categories** is done by hand, once per deployment: `php artisan categories:merge-under-ten --dry-run` shows the changes club by club, the same command without the flag applies them (`app/Actions/Category/MergeUnderTenCategoriesAction.php`). Deploying does not run it. Until it is run the two gendered categories still exist, so code must work in both states.
- **Tests use SQLite in-memory** (`phpunit.xml`). Migrations must run cleanly under SQLite — no MySQL-only syntax (`ALTER ... CHECK`, raw `ENUM` modifications).
- **Watch for stale `last-error`**: the `last-error` tool returns the most recent log entry, which may be from before your fix. Cross-check the timestamp.

