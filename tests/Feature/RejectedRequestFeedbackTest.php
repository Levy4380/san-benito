<?php

namespace Tests\Feature;

use App\Models\AvailabilityRule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Log\Events\MessageLogged;
use Illuminate\Support\Facades\Log;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

class RejectedRequestFeedbackTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
    }

    public function test_overlapping_rule_is_logged_and_toasted(): void
    {
        $logged = [];
        Log::listen(function (MessageLogged $event) use (&$logged) {
            $logged[] = $event;
        });

        $professional = $this->makeProfessional();
        AvailabilityRule::query()->create([
            'professional_id' => $professional->id,
            'weekdays' => [3],
            'ranges' => [['start' => '09:00', 'end' => '10:00']],
        ]);

        $this->actingAs($professional->user)
            ->from('/profesional/agenda')
            ->post('/agenda/rules', [
                'weekdays' => [3],
                'ranges' => [['start' => '09:00', 'end' => '10:00']],
            ])
            ->assertSessionHasErrors()
            ->assertSessionHas('toast', function (array $toast): bool {
                return ($toast['variant'] ?? null) === 'warn'
                    && str_contains((string) ($toast['message'] ?? ''), 'Se pisa con el horario');
            });

        $this->assertTrue(
            collect($logged)->contains(
                fn (MessageLogged $event) => $event->level === 'warning'
                    && str_contains($event->message, 'Pedido rechazado')
                    && str_contains($event->message, 'Se pisa con el horario')
            ),
            'Expected a warning log for the overlapping rule rejection.',
        );
    }

    public function test_forbidden_requests_are_logged(): void
    {
        $logged = [];
        Log::listen(function (MessageLogged $event) use (&$logged) {
            $logged[] = $event;
        });

        $patient = $this->makePatient();

        $this->actingAs($patient->user)
            ->post('/agenda/rules', [
                'weekdays' => [3],
                'ranges' => [['start' => '09:00', 'end' => '10:00']],
            ])
            ->assertRedirect('/paciente');

        $this->assertTrue(
            collect($logged)->contains(
                fn (MessageLogged $event) => $event->level === 'warning'
                    && str_contains($event->message, 'Pedido rechazado')
            ),
            'Expected a warning log for the forbidden request.',
        );
    }
}
