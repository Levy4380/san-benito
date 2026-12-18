/* Autofocus only with a mouse/trackpad: on touch screens it pops the keyboard open and selects the field uninvited. */
export function canAutoFocus(): boolean {
    return typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}
