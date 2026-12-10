<?php

namespace Database\Factories;

use App\Enums\ProfessionalDegree;
use App\Enums\ProfessionalGender;
use App\Models\Professional;
use App\Models\Specialty;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Professional>
 */
class ProfessionalFactory extends Factory
{
    protected $model = Professional::class;

    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'name' => fn (array $attributes): string => $attributes['user_id'] === null
                ? fake()->name()
                : User::query()->findOrFail($attributes['user_id'])->name,
            'email' => fn (array $attributes): ?string => $attributes['user_id'] === null
                ? null
                : User::query()->findOrFail($attributes['user_id'])->email,
            'phone' => fn (array $attributes): ?string => $attributes['user_id'] === null
                ? null
                : User::query()->findOrFail($attributes['user_id'])->phone,
            'dni' => fake()->unique()->numerify('########'),
            'gender' => fake()->randomElement(ProfessionalGender::cases()),
            'degree' => ProfessionalDegree::Doctor,
            'license_number' => fake()->unique()->numerify('MN-#####'),
            'slot_duration_minutes' => 20,
            'patient_visible_slots' => 3,
            'booking_horizon_days' => 60,
        ];
    }

    /**
     * Ficha sin cuenta (d55): no `users` row, nobody logs in as this professional.
     */
    public function withoutAccount(): static
    {
        return $this->state(fn (): array => [
            'user_id' => null,
            'email' => null,
        ]);
    }

    public function configure(): static
    {
        return $this->afterCreating(function (Professional $professional): void {
            if ($professional->specialties()->exists()) {
                return;
            }

            $specialty = Specialty::query()->first() ?? Specialty::factory()->create();
            $professional->specialties()->attach($specialty->id);
        });
    }
}
