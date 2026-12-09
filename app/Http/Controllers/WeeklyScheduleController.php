<?php

namespace App\Http\Controllers;

use App\Enums\Permission;
use App\Models\AvailabilityException;
use App\Models\AvailabilityRule;
use App\Models\Professional;
use App\Services\AvailabilityWindowService;
use App\Services\ProfessionalService;
use App\Services\WeeklyScheduleService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Weekly schedule and exceptions (d63). The same actions serve «Mi agenda» (`/agenda/…`, the actor's own
 * professional) and the staff agenda page (`/professionals/{professional}/…`). Saving never rejects because of
 * reservations: the ones left outside show up in «Turnos a reprogramar».
 */
class WeeklyScheduleController extends Controller
{
    public function __construct(
        private readonly WeeklyScheduleService $schedule,
        private readonly ProfessionalService $professionals,
        private readonly AvailabilityWindowService $windows,
    ) {}

    public function storeRule(Request $request, ?Professional $professional = null): RedirectResponse
    {
        $owner = $this->owner($request, $professional);
        $this->schedule->saveRule($owner, $this->ruleData($request));

        return back()->with('toast', ['message' => 'Guardaste el horario.', 'variant' => 'ok']);
    }

    public function updateRule(Request $request): RedirectResponse
    {
        [$owner, $rule] = $this->ownedRule($request);
        $this->schedule->saveRule($owner, $this->ruleData($request), $rule);

        return back()->with('toast', ['message' => 'Guardaste el horario.', 'variant' => 'ok']);
    }

    public function destroyRule(Request $request): RedirectResponse
    {
        [, $rule] = $this->ownedRule($request);
        $rule->delete();

        return back()->with('toast', ['message' => 'Eliminaste el horario.', 'variant' => 'ok']);
    }

    public function storeException(Request $request, ?Professional $professional = null): RedirectResponse
    {
        $owner = $this->owner($request, $professional);
        $this->schedule->saveException($owner, $this->exceptionData($request));

        return back()->with('toast', ['message' => 'Guardaste la excepción.', 'variant' => 'ok']);
    }

    public function updateException(Request $request): RedirectResponse
    {
        [$owner, $exception] = $this->ownedException($request);
        $this->schedule->saveException($owner, $this->exceptionData($request), $exception);

        return back()->with('toast', ['message' => 'Guardaste la excepción.', 'variant' => 'ok']);
    }

    public function destroyException(Request $request): RedirectResponse
    {
        [, $exception] = $this->ownedException($request);
        $exception->delete();

        return back()->with('toast', ['message' => 'Quitaste la excepción.', 'variant' => 'ok']);
    }

    private function owner(Request $request, ?Professional $professional): Professional
    {
        $owner = $professional ?? $this->professionals->forUser($request->user());
        $this->windows->assertOwnedBy($request->user(), $owner, Permission::AvailabilityProgram);

        return $owner;
    }

    /**
     * The `{professional}` of the staff routes. Those actions take only the Request, so the route parameter is not
     * bound to a model: it arrives as the raw id (the edit and remove routes used to fall back to the actor's own).
     */
    private function routeProfessional(Request $request): ?Professional
    {
        $value = $request->route('professional');

        if ($value instanceof Professional) {
            return $value;
        }

        return $value === null ? null : Professional::query()->findOrFail((int) $value);
    }

    /**
     * Route params: `{rule}` (own) or `{professional}`, `{rule}` (staff).
     *
     * @return array{0: Professional, 1: AvailabilityRule}
     */
    private function ownedRule(Request $request): array
    {
        $owner = $this->owner($request, $this->routeProfessional($request));
        $rule = AvailabilityRule::query()->where('professional_id', $owner->id)->findOrFail((int) $request->route('rule'));

        return [$owner, $rule];
    }

    /**
     * @return array{0: Professional, 1: AvailabilityException}
     */
    private function ownedException(Request $request): array
    {
        $owner = $this->owner($request, $this->routeProfessional($request));
        $exception = AvailabilityException::query()->where('professional_id', $owner->id)->findOrFail((int) $request->route('exception'));

        return [$owner, $exception];
    }

    /**
     * @return array{weekdays: list<int>, ranges: list<array{start: string, end: string}>}
     */
    private function ruleData(Request $request): array
    {
        /** @var array{weekdays: list<int>, ranges: list<array{start: string, end: string}>} $data */
        $data = $request->validate([
            'weekdays' => ['required', 'array', 'min:1'],
            'weekdays.*' => ['integer', 'between:1,7'],
            'ranges' => ['required', 'array', 'min:1', 'max:6'],
            'ranges.*.start' => ['required', 'date_format:H:i'],
            'ranges.*.end' => ['required', 'date_format:H:i'],
        ], [
            'weekdays.required' => 'Elegí al menos un día.',
            'weekdays.min' => 'Elegí al menos un día.',
            'ranges.required' => 'Agregá al menos una franja.',
        ]);

        return $data;
    }

    /**
     * @return array{mode: string, starts_on: string, ends_on: string, all_day?: bool|null, opens_at?: string|null, closes_at?: string|null, ranges?: list<array{start: string, end: string}>|null, reason?: string|null}
     */
    private function exceptionData(Request $request): array
    {
        /** @var array{mode: string, starts_on: string, ends_on: string, all_day?: bool|null, opens_at?: string|null, closes_at?: string|null, ranges?: list<array{start: string, end: string}>|null, reason?: string|null} $data */
        $data = $request->validate([
            'mode' => ['required', Rule::in([AvailabilityException::MODE_OFF, AvailabilityException::MODE_CUSTOM])],
            'starts_on' => ['required', 'date_format:Y-m-d'],
            'ends_on' => ['required', 'date_format:Y-m-d'],
            'opens_at' => ['nullable', 'date_format:H:i'],
            'closes_at' => ['nullable', 'date_format:H:i'],
            'ranges' => ['nullable', 'array', 'max:6'],
            'ranges.*.start' => ['required', 'date_format:H:i'],
            'ranges.*.end' => ['required', 'date_format:H:i'],
            'reason' => ['nullable', Rule::in(AvailabilityException::REASONS)],
        ]);

        return $data;
    }
}
