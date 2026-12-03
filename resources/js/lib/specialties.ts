import type { HealthInsurance, Specialty } from '@/types';

export function specialtyNames(specialties: Specialty[] | undefined): string {
    return (specialties ?? []).map((specialty) => specialty.name).join(' · ');
}

export function coverageNames(healthInsurances: HealthInsurance[] | undefined): string {
    return ['Particular', ...(healthInsurances ?? []).map((healthInsurance) => healthInsurance.name)].join(' · ');
}

/** Card chip (d54): the first specialty plus how many more; none when the professional has none. */
export function specialtyChip(specialties: Specialty[] | undefined): { label: string; extra: number } | undefined {
    const list = specialties ?? [];

    return list.length === 0 ? undefined : { label: list[0].name, extra: list.length - 1 };
}
