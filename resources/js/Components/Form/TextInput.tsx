import { useFieldA11y } from '@/Components/Form/field-context';
import { controlClass } from '@/lib/clinico-control';
import { cn } from '@/lib/utils';
import * as React from 'react';

export type TextInputProps = React.InputHTMLAttributes<HTMLInputElement>;

type Hints = Pick<TextInputProps, 'type' | 'inputMode' | 'autoComplete'>;

/** Phone keyboards and autofill from the field's id / name: DNI → numeric pad, phone → tel, email → email. */
function hintsFor(key: string): Hints {
    if (/(^|[_-])dni$/.test(key)) {
        return { inputMode: 'numeric', autoComplete: 'off' };
    }

    if (/(^|[_-])phone$/.test(key)) {
        return { type: 'tel', inputMode: 'tel', autoComplete: 'tel' };
    }

    if (/(^|[_-])email$/.test(key)) {
        return { inputMode: 'email', autoComplete: 'email' };
    }

    return {};
}

const TextInput = React.forwardRef<HTMLInputElement, TextInputProps>(({ className, type, ...props }, ref) => {
    const a11y = useFieldA11y(props);
    const hints = hintsFor(String(props.name ?? props.id ?? ''));

    return (
        <input
            ref={ref}
            className={cn(controlClass(), className)}
            {...hints}
            {...props}
            type={type ?? hints.type ?? 'text'}
            {...a11y}
        />
    );
});
TextInput.displayName = 'TextInput';

export default TextInput;
