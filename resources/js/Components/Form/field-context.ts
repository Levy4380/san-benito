import { createContext, useContext } from 'react';

/** Set by `Field`: lets its control announce the error / hint (WCAG 1.3.1, 3.3.1). */
export type FieldA11y = { describedBy?: string; invalid: boolean; labelId?: string };

export const FieldContext = createContext<FieldA11y | null>(null);

/** Merge the surrounding `Field` description into a control's own aria props. */
export function useFieldA11y(own: { 'aria-describedby'?: string; 'aria-invalid'?: boolean | 'true' | 'false' | 'grammar' | 'spelling' }) {
    const field = useContext(FieldContext);
    const describedBy = [own['aria-describedby'], field?.describedBy].filter(Boolean).join(' ') || undefined;

    return {
        'aria-describedby': describedBy,
        'aria-invalid': own['aria-invalid'] ?? (field?.invalid ? true : undefined),
    };
}

/** Id of the surrounding `Field` label (for controls `<label for>` cannot name, e.g. `div[role=combobox]`). */
export function useFieldLabelId(): string | undefined {
    return useContext(FieldContext)?.labelId;
}
