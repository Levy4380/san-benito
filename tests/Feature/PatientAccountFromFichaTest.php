<?php

namespace Tests\Feature;

use App\Models\Patient;
use App\Models\User;
use App\Notifications\AccountInvitation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\Concerns\CreatesDomainUsers;
use Tests\TestCase;

/** d89: staff creates the account of a patient chart without account from its ficha, then invites. */
class PatientAccountFromFichaTest extends TestCase
{
    use CreatesDomainUsers;
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedCatalog();
    }

    private function chart(array $overrides = []): Patient
    {
        /* `withoutUser` gives the chart its own identity (name, email, phone): without a user the factory has none. */
        return Patient::factory()->withoutUser()->create(array_merge(['email' => 'ficha@example.com'], $overrides));
    }

    public function test_admin_creates_the_account_of_a_chart_with_email_and_it_is_invited(): void
    {
        Notification::fake();
        $chart = $this->chart();

        $this->actingAs($this->makeAdmin())
            ->post('/patients/'.$chart->id.'/account')
            ->assertSessionHasNoErrors()
            ->assertSessionHas('toast.variant', 'ok');

        $user = User::query()->where('email', 'ficha@example.com')->firstOrFail();
        $this->assertNull($user->password);
        $this->assertTrue($user->hasRole('patient'));
        $this->assertSame($user->id, $chart->refresh()->user_id);
        $this->assertSame($chart->name, $user->name);
        Notification::assertSentTo($user, AccountInvitation::class);
    }

    public function test_the_email_is_asked_and_saved_when_the_chart_has_none(): void
    {
        Notification::fake();
        $chart = $this->chart(['email' => null]);
        $admin = $this->makeAdmin();

        $this->actingAs($admin)
            ->from('/admin/pacientes')
            ->post('/patients/'.$chart->id.'/account')
            ->assertSessionHasErrors('email');

        $this->assertNull($chart->refresh()->user_id);
        Notification::assertNothingSent();

        $this->actingAs($admin)
            ->post('/patients/'.$chart->id.'/account', ['email' => 'nuevo@example.com'])
            ->assertSessionHasNoErrors();

        $chart->refresh();
        $this->assertSame('nuevo@example.com', $chart->email);
        $user = User::query()->where('email', 'nuevo@example.com')->firstOrFail();
        $this->assertSame($user->id, $chart->user_id);
        Notification::assertSentTo($user, AccountInvitation::class);
    }

    public function test_the_email_must_not_belong_to_another_user_or_chart(): void
    {
        Notification::fake();
        $chart = $this->chart(['email' => null]);
        User::factory()->create(['email' => 'usado@example.com']);
        $this->chart(['email' => 'otraficha@example.com']);
        $admin = $this->makeAdmin();

        foreach (['usado@example.com', 'otraficha@example.com'] as $email) {
            $this->actingAs($admin)
                ->from('/admin/pacientes')
                ->post('/patients/'.$chart->id.'/account', ['email' => $email])
                ->assertSessionHasErrors('email');
        }

        $this->assertNull($chart->refresh()->user_id);
        Notification::assertNothingSent();
    }

    public function test_a_patient_that_already_has_an_account_is_not_duplicated(): void
    {
        Notification::fake();
        $patient = $this->makePatient();

        $this->actingAs($this->makeAdmin())
            ->post('/patients/'.$patient->id.'/account')
            ->assertSessionHas('toast.variant', 'info');

        $this->assertSame(1, User::query()->where('email', $patient->user->email)->count());
        Notification::assertNothingSent();
    }

    public function test_only_staff_can_create_the_account(): void
    {
        Notification::fake();
        $chart = $this->chart();

        $this->actingAs($this->makePatient()->user)->post('/patients/'.$chart->id.'/account')->assertRedirect();
        $this->actingAs($this->makeProfessional()->user)->post('/patients/'.$chart->id.'/account')->assertRedirect();

        $this->assertNull($chart->refresh()->user_id);
        Notification::assertNothingSent();
    }

    public function test_the_ficha_tells_staff_when_the_account_can_be_created(): void
    {
        $chart = $this->chart();

        $this->actingAs($this->makeAdmin())
            ->getJson('/patients/'.$chart->id)
            ->assertOk()
            ->assertJsonPath('canCreateAccount', true)
            ->assertJsonPath('canInvite', false);

        $withAccount = $this->makePatient();

        $this->actingAs($this->makeAdmin())
            ->getJson('/patients/'.$withAccount->id)
            ->assertJsonPath('canCreateAccount', false);
    }

    public function test_the_new_account_can_be_resent_and_accepted_like_any_other_invitation(): void
    {
        Notification::fake();
        $chart = $this->chart();
        $admin = $this->makeAdmin();

        $this->actingAs($admin)->post('/patients/'.$chart->id.'/account');
        $this->actingAs($admin)->post('/patients/'.$chart->id.'/invitation')->assertSessionHas('toast.variant', 'ok');

        Notification::assertSentToTimes($chart->refresh()->user, AccountInvitation::class, 2);
    }
}
