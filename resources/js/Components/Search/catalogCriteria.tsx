import Combobox from '@/Components/Form/Combobox';
import TextInput from '@/Components/Form/TextInput';
import type { CatalogCriterion } from '@/Components/Search/CriterionCatalog';
import { patientCriteria, professionalCriteria, type SearchCriterionOption } from '@/Components/Search/SearchCriteria';
import { canAutoFocus } from '@/lib/auto-focus';

type Named = { id: number; name: string };

function option(options: SearchCriterionOption[], key: SearchCriterionOption['key']): SearchCriterionOption {
    return options.find((item) => item.key === key) as SearchCriterionOption;
}

/** Criterion with a list of values (specialty, health insurance): searchable Combobox on start, «Todas» in Refinar. */
function listCriterion(base: SearchCriterionOption, param: string, items: Named[], pick: string, fieldLabel: string): CatalogCriterion {
    const choices = items.map((item) => ({ value: String(item.id), label: item.name }));

    return {
        ...base,
        param,
        fieldLabel,
        lockedLabel: (value) => items.find((item) => String(item.id) === value)?.name ?? '',
        field: ({ id, value, onChange }) => (
            <Combobox id={id} value={value} onChange={onChange} searchable placeholder={pick} options={[{ value: '', label: pick }, ...choices]} />
        ),
        refine: (defaultValue) => (
            <Combobox
                id={`refine-${param}`}
                name={param}
                defaultValue={defaultValue || 'all'}
                options={[{ value: 'all', label: 'Todas' }, ...choices]}
            />
        ),
    };
}

/** Free-text criterion (name, DNI…): the same text field on start and in Refinar. */
function textCriterion(base: SearchCriterionOption, param: string, placeholder: string, fieldLabel: string, waiting: string): CatalogCriterion {
    return {
        ...base,
        param,
        fieldLabel,
        placeholder,
        waiting,
        lockedLabel: (value) => value,
        field: ({ id, value, onChange }) => (
            <TextInput
                id={id}
                type="search"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                placeholder={placeholder}
                autoComplete="off"
                enterKeyHint="search"
                autoFocus={canAutoFocus()}
                required
            />
        ),
        refine: (defaultValue) => (
            <TextInput id={`refine-${param}`} name={param} type="search" defaultValue={defaultValue} placeholder={placeholder} autoComplete="off" />
        ),
    };
}

/** A list criterion with nothing to pick (e.g. a professional without health insurances) is left out (d81). */
function withOptions(items: Named[], criteria: CatalogCriterion[]): CatalogCriterion[] {
    return items.length > 0 ? criteria : criteria.filter((criterion) => criterion.text);
}

/** Profesionales (directory and admin, d79): por especialidad o por nombre o matrícula. */
export function professionalCatalogCriteria(specialties: Named[]): CatalogCriterion[] {
    return withOptions(specialties, [
        listCriterion(option(professionalCriteria, 'specialty'), 'specialty_id', specialties, 'Elegí una especialidad…', 'Especialidad'),
        textCriterion(
            option(professionalCriteria, 'name'),
            'q',
            'Ej.: García o 12345',
            'Nombre o matrícula',
            'Escribí un nombre o una matrícula para buscar.',
        ),
    ]);
}

/** Pacientes (admin and Mis pacientes, d79): por nombre, DNI o correo, o por obra social. */
export function patientCatalogCriteria(healthInsurances: Named[]): CatalogCriterion[] {
    return withOptions(healthInsurances, [
        textCriterion(
            option(patientCriteria, 'person'),
            'q',
            'Nombre y apellido, DNI o correo',
            'Nombre, DNI o correo',
            'Escribí un nombre, DNI o correo para buscar.',
        ),
        listCriterion(option(patientCriteria, 'insurance'), 'health_insurance_id', healthInsurances, 'Elegí una obra social…', 'Obra social'),
    ]);
}
