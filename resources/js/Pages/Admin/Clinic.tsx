import SettingsSection, { settingsRowActionClass, settingsRowDangerClass, settingsSubmitClass } from '@/Components/Admin/SettingsSection';
import Chip from '@/Components/Common/Chip';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import StageCard from '@/Components/Common/StageCard';
import { useConfirm } from '@/Components/Feedback/ConfirmModal';
import { Btn } from '@/Components/Form/Btn';
import CheckLabel from '@/Components/Form/CheckLabel';
import Field from '@/Components/Form/Field';
import FieldError from '@/Components/Form/FieldError';
import TextInput from '@/Components/Form/TextInput';
import Time24 from '@/Components/Form/Time24';
import Empty from '@/Components/Surfaces/Empty';
import ListRow from '@/Components/Surfaces/ListRow';
import Results from '@/Components/Surfaces/Results';
import { exceptionHoursLabel, openDaysLabel, WEEKDAYS } from '@/lib/clinic';
import { formatDateLabel } from '@/lib/datetime';
import { cn } from '@/lib/utils';
import type { ClinicException, ClinicSchedule } from '@/types';
import { Head, router, useForm } from '@inertiajs/react';
import { Check, Plus, Trash2 } from 'lucide-react';

type Props = {
    clinic: ClinicSchedule;
};

/* A day tile: bordered like an input, accent when the day is open (d57). */
const dayTileClass = cn(
    'border-rule-strong bg-paper duration-short h-[var(--control-h)] w-full rounded-md border px-[0.75rem] transition-[border-color,background-color]',
    'has-[:checked]:border-accent has-[:checked]:bg-accent-soft',
);

const hoursGridClass = 'grid gap-[var(--space-sm)] sm:grid-cols-2';

export default function AdminClinic({ clinic }: Props) {
    const form = useForm({
        open_days: clinic.openDays,
        opens_at: clinic.opensAt,
        closes_at: clinic.closesAt,
    });
    const exception = useForm({
        date: '',
        closed: true,
        opens_at: '08:00',
        closes_at: '13:00',
        label: '',
    });
    const { ask, dialog } = useConfirm();

    const toggleDay = (iso: number, checked: boolean) => {
        form.setData('open_days', checked ? [...form.data.open_days, iso].sort((a, b) => a - b) : form.data.open_days.filter((day) => day !== iso));
    };

    const addException = () => {
        exception.transform((data) => ({
            date: data.date,
            closed: data.closed,
            label: data.label.trim() === '' ? null : data.label.trim(),
            opens_at: data.closed ? null : data.opens_at,
            closes_at: data.closed ? null : data.closes_at,
        }));
        exception.post('/admin/configuracion/sanatorio/excepciones', {
            preserveScroll: true,
            onSuccess: () => exception.reset('date', 'label'),
        });
    };

    const removeException = async (item: ClinicException) => {
        const ok = await ask({
            title: 'Quitar excepción',
            message: `¿Quitar la excepción del ${formatDateLabel(item.date)}?`,
            confirmLabel: 'Quitar',
            danger: true,
        });

        if (ok) {
            router.delete(`/admin/configuracion/sanatorio/excepciones/${item.id}`, { preserveScroll: true });
        }
    };

    const exceptionsCount =
        clinic.exceptions.length === 0 ? null : (
            <span className="text-ink-2 text-xs">{clinic.exceptions.length === 1 ? '1 cargada' : `${clinic.exceptions.length} cargadas`}</span>
        );

    return (
        <>
            <Head title="Sanatorio" />
            <PageScreen header={<PageHeader title="Sanatorio" crumbs={[{ label: 'Configuración', href: '/admin/configuracion' }]} />}>
                <StageCard>
                    <Results>
                        <div className="grid min-h-0 flex-1 content-start gap-[var(--space-lg)] overflow-y-auto max-md:gap-[var(--space-md)] min-[1200px]:grid-cols-2 min-[1200px]:gap-x-[var(--space-lg)]">
                            <SettingsSection
                                title="Horario semanal"
                                description={`Ahora: ${openDaysLabel(clinic.openDays)} · ${clinic.opensAt}–${clinic.closesAt}. Un día cerrado no se puede programar y las franjas tienen que entrar en este horario.`}
                            >
                                <form
                                    className="grid content-start gap-[var(--space-md)]"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        form.patch('/admin/configuracion/sanatorio', { preserveScroll: true });
                                    }}
                                >
                                    <fieldset className="m-0 grid min-w-0 gap-[0.35rem] border-0 p-0">
                                        <legend className="text-ink mb-[0.35rem] p-0 text-sm leading-[1.3] font-medium">Días abiertos</legend>
                                        <div className="grid grid-cols-2 gap-[0.45rem] sm:grid-cols-4">
                                            {WEEKDAYS.map((day) => (
                                                <CheckLabel
                                                    key={day.iso}
                                                    className={dayTileClass}
                                                    checked={form.data.open_days.includes(day.iso)}
                                                    onChange={(checked) => toggleDay(day.iso, checked)}
                                                >
                                                    {day.label}
                                                </CheckLabel>
                                            ))}
                                        </div>
                                        {form.errors.open_days ? <FieldError>{form.errors.open_days}</FieldError> : null}
                                    </fieldset>
                                    <div className={hoursGridClass}>
                                        <Field label="Abre" htmlFor="clinic-opens-h" error={form.errors.opens_at} flush>
                                            <Time24
                                                id="clinic-opens"
                                                value={form.data.opens_at}
                                                onChange={(value) => form.setData('opens_at', value)}
                                            />
                                        </Field>
                                        <Field label="Cierra" htmlFor="clinic-closes-h" error={form.errors.closes_at} flush>
                                            <Time24
                                                id="clinic-closes"
                                                value={form.data.closes_at}
                                                onChange={(value) => form.setData('closes_at', value)}
                                            />
                                        </Field>
                                    </div>
                                    <div className="border-rule grid border-t pt-[var(--space-md)]">
                                        <Btn type="submit" className={settingsSubmitClass} disabled={form.processing} aria-busy={form.processing}>
                                            <Check className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                            {form.processing ? 'Guardando…' : 'Guardar horario'}
                                        </Btn>
                                    </div>
                                </form>
                            </SettingsSection>

                            <SettingsSection
                                title="Excepciones"
                                aside={exceptionsCount}
                                description="Feriados o días puntuales en los que el sanatorio cierra o cambia de horario. El resto de los días sigue el horario semanal."
                                className="border-rule max-[1199px]:border-t max-[1199px]:pt-[var(--space-md)] min-[1200px]:border-l min-[1200px]:pl-[var(--space-lg)]"
                            >
                                <form
                                    className="grid content-start gap-[var(--space-md)]"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        addException();
                                    }}
                                >
                                    <div className={hoursGridClass}>
                                        <Field label="Día" htmlFor="exception-date" error={exception.errors.date} flush>
                                            <TextInput
                                                id="exception-date"
                                                type="date"
                                                value={exception.data.date}
                                                onChange={(event) => exception.setData('date', event.target.value)}
                                                required
                                            />
                                        </Field>
                                        <Field label="Motivo (opcional)" htmlFor="exception-label" error={exception.errors.label} flush>
                                            <TextInput
                                                id="exception-label"
                                                value={exception.data.label}
                                                maxLength={80}
                                                placeholder="Feriado, Nochebuena…"
                                                onChange={(event) => exception.setData('label', event.target.value)}
                                            />
                                        </Field>
                                    </div>
                                    <CheckLabel checked={exception.data.closed} onChange={(checked) => exception.setData('closed', checked)}>
                                        Cerrado todo el día
                                    </CheckLabel>
                                    {exception.data.closed ? null : (
                                        <div className={hoursGridClass}>
                                            <Field label="Abre" htmlFor="exception-opens-h" error={exception.errors.opens_at} flush>
                                                <Time24
                                                    id="exception-opens"
                                                    value={exception.data.opens_at}
                                                    onChange={(value) => exception.setData('opens_at', value)}
                                                />
                                            </Field>
                                            <Field label="Cierra" htmlFor="exception-closes-h" error={exception.errors.closes_at} flush>
                                                <Time24
                                                    id="exception-closes"
                                                    value={exception.data.closes_at}
                                                    onChange={(value) => exception.setData('closes_at', value)}
                                                />
                                            </Field>
                                        </div>
                                    )}
                                    <div className="grid">
                                        <Btn
                                            type="submit"
                                            className={settingsSubmitClass}
                                            disabled={exception.processing || exception.data.date === ''}
                                            aria-busy={exception.processing}
                                        >
                                            <Plus className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                            {exception.processing ? 'Agregando…' : 'Agregar excepción'}
                                        </Btn>
                                    </div>
                                </form>
                                <div className="border-rule grid gap-[0.45rem] border-t pt-[var(--space-md)]">
                                    {clinic.exceptions.length === 0 ? (
                                        <Empty className="py-0">Todavía no hay excepciones.</Empty>
                                    ) : (
                                        clinic.exceptions.map((item) => (
                                            <ListRow key={item.id} className="items-center">
                                                <span className="grid min-w-0 flex-1 gap-[0.2rem]">
                                                    <strong className="first-letter:uppercase">{formatDateLabel(item.date)}</strong>
                                                    <span className="flex min-w-0 flex-wrap items-center gap-[0.45rem]">
                                                        <Chip label={exceptionHoursLabel(item)} />
                                                        {item.label ? (
                                                            <span className="text-ink-2 min-w-0 truncate text-sm">{item.label}</span>
                                                        ) : null}
                                                    </span>
                                                </span>
                                                <Btn
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className={cn(settingsRowActionClass, settingsRowDangerClass)}
                                                    aria-label={`Quitar la excepción del ${formatDateLabel(item.date)}`}
                                                    title="Quitar"
                                                    onClick={() => void removeException(item)}
                                                >
                                                    <Trash2 className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                                                    <span className="max-md:sr-only">Quitar</span>
                                                </Btn>
                                            </ListRow>
                                        ))
                                    )}
                                </div>
                            </SettingsSection>
                        </div>
                    </Results>
                </StageCard>
            </PageScreen>
            {dialog}
        </>
    );
}
