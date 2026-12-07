<?php

namespace App\Http\Requests\Admin;

use App\Enums\Permission;
use Illuminate\Foundation\Http\FormRequest;
use App\Services\ClinicScheduleService;
use Illuminate\Validation\ValidationException;
use Illuminate\Validation\Validator;

class StoreClinicScheduleExceptionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return Permission::ClinicManage->allows($this->user());
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'date' => ['required', 'date_format:Y-m-d', 'unique:clinic_schedule_exceptions,date'],
            'closed' => ['required', 'boolean'],
            'ranges' => ['required_if:closed,false', 'nullable', 'array', 'max:6'],
            'ranges.*.start' => ['required', 'date_format:H:i'],
            'ranges.*.end' => ['required', 'date_format:H:i'],
            'label' => ['nullable', 'string', 'max:80'],
        ];
    }

    /**
     * A single opens_at / closes_at pair still counts as one franja.
     */
    protected function prepareForValidation(): void
    {
        if (! $this->has('ranges') && $this->filled('opens_at') && $this->filled('closes_at')) {
            $this->merge(['ranges' => [['start' => $this->input('opens_at'), 'end' => $this->input('closes_at')]]]);
        }
    }

    /**
     * Franjas: each end after its start, none overlapping (checked together with the other fields).
     *
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [function (Validator $validator): void {
            $ranges = $this->input('ranges');

            if (! $this->boolean('closed') && is_array($ranges) && ! $validator->errors()->has('ranges') && ! collect($validator->errors()->keys())->contains(fn (string $key): bool => str_starts_with($key, 'ranges.'))) {
                try {
                    app(ClinicScheduleService::class)->normalizeRanges($ranges);
                } catch (ValidationException $exception) {
                    foreach ($exception->errors() as $field => $messages) {
                        $validator->errors()->add($field, $messages[0]);
                    }
                }
            }
        }];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'date.required' => 'Elegí el día.',
            'date.date_format' => 'Elegí el día.',
            'date.unique' => 'Ese día ya tiene una excepción.',
            'ranges.required_if' => 'Agregá al menos una franja.',
            'label.max' => 'El motivo no puede pasar de 80 caracteres.',
        ];
    }
}
