<?php

namespace Tests\Feature;

use Illuminate\Support\Carbon;
use Tests\TestCase;

/** d96: «hoy» is the day in Buenos Aires, not in UTC. */
class ClinicTimezoneTest extends TestCase
{
    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_app_uses_buenos_aires_time(): void
    {
        $this->assertSame('America/Argentina/Buenos_Aires', config('app.timezone'));
        $this->assertSame('America/Argentina/Buenos_Aires', now()->getTimezone()->getName());
    }

    public function test_today_at_night_in_argentina_is_still_the_same_day(): void
    {
        // 21:39 in Argentina on Sunday 6 is already 00:39 UTC on the 7th.
        Carbon::setTestNow(Carbon::parse('2026-12-07 00:39:00', 'UTC'));

        $this->assertSame('2026-12-06', now()->toDateString());
        $this->assertSame('2026-12-06 21:39:00', now()->format('Y-m-d H:i:s'));
    }
}
