<?php

use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia;

beforeEach(function () {
    config(['app.debug' => false]);

    Route::middleware('web')->get('/_test/broken', fn () => throw new RuntimeException('boom'));
    Route::get('/api/_test/broken', fn () => throw new RuntimeException('boom'));
});

it('shows the error page for a missing page and keeps the status', function () {
    $this->get('/no-such-page')
        ->assertNotFound()
        ->assertInertia(fn (AssertableInertia $page) => $page->component('Error')->where('status', 404)->has('time'));
});

it('shows the error page for a server error without leaking its message', function () {
    $this->get('/_test/broken')
        ->assertInternalServerError()
        ->assertDontSee('boom')
        ->assertInertia(fn (AssertableInertia $page) => $page->component('Error')->where('status', 500));
});

it('keeps JSON errors for the API', function () {
    $this->getJson('/api/_test/broken')
        ->assertInternalServerError()
        ->assertJsonStructure(['message']);
});

it('keeps the framework error screen while debugging', function () {
    config(['app.debug' => true]);

    expect($this->get('/_test/broken')->assertInternalServerError()->getContent())->toContain('boom');
});
