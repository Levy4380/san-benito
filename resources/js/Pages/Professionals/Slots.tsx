import BookingConfirmDialog from '@/Components/Booking/BookingConfirmDialog';
import CalendarMonth from '@/Components/Calendar/CalendarMonth';
import CalendarDayLayout from '@/Components/Common/CalendarDayLayout';
import PageHeader from '@/Components/Common/PageHeader';
import PageScreen from '@/Components/Common/PageScreen';
import { Btn } from '@/Components/Form/Btn';
import Combobox from '@/Components/Form/Combobox';
import Field from '@/Components/Form/Field';
import Empty from '@/Components/Surfaces/Empty';
import ListRow from '@/Components/Surfaces/ListRow';
import Panel, { PanelScroll } from '@/Components/Surfaces/Panel';
import SlotRow from '@/Components/Surfaces/SlotRow';
import { formatDateLabel, wallTime } from '@/lib/datetime';
import type { ProfessionalRecord, Slot } from '@/types';
import { Head, router } from '@inertiajs/react';
import { NotebookPen } from 'lucide-react';
import { useState } from 'react';

type Props = {
    professional: ProfessionalRecord;
    selectedDate: string | null;
    daysWithSlots: string[];
    slots: Slot[];
    previewDays: string[];
    specialtyId: number | null;
    myHealthInsurance: { id: number; name: string } | null;
    acceptedHealthInsuranceIds: number[];
};

export default function ProfessionalSlots({
    professional,
    selectedDate,
    daysWithSlots,
    slots,
    previewDays,
    specialtyId,
    myHealthInsurance,
    acceptedHealthInsuranceIds,
}: Props) {
    const [month, setMonth] = useState((selectedDate ?? previewDays[0] ?? new Date().toISOString().slice(0, 10)).slice(0, 7) + '-01');
    const [mobileDayOpen, setMobileDayOpen] = useState(Boolean(selectedDate));
    const slotsPath = `/paciente/profesionales/${professional.id}/horarios`;
    const tones = Object.fromEntries(daysWithSlots.map((day) => [day, 'has' as const]));
    const legend = [
        { tone: 'empty' as const, label: 'Sin turnos' },
        { tone: 'has' as const, label: 'Con turnos' },
    ];
    const onlySpecialty = professional.specialties.length === 1 ? professional.specialties[0] : null;
    const selectedSpecialtyId = specialtyId ?? onlySpecialty?.id ?? null;
    const selectedSpecialty = professional.specialties.find((specialty) => specialty.id === selectedSpecialtyId) ?? null;
    const description = selectedSpecialty ? `${selectedSpecialty.name}. Elegí un día marcado.` : 'Elegí una especialidad y un día marcado.';

    const go = (query: { date?: string; specialty_id?: number }) => {
        router.get(slotsPath, query, { preserveState: true });
    };

    const selectDay = (date: string) => {
        setMobileDayOpen(true);
        go({ date, specialty_id: selectedSpecialtyId ?? undefined });
    };

    const changeMonth = (next: string) => {
        setMonth(next);
    };

    const chooseSpecialty = (value: string) => {
        go({
            date: selectedDate ?? undefined,
            specialty_id: value ? Number(value) : undefined,
        });
    };

    const [confirming, setConfirming] = useState<Slot | null>(null);

    const specialtyField = (id: string) => (
        <Field label="Especialidad" htmlFor={id} className="shrink-0">
            <Combobox
                id={id}
                value={selectedSpecialtyId != null ? String(selectedSpecialtyId) : ''}
                placeholder="Elegí una especialidad"
                onChange={chooseSpecialty}
                options={[
                    { value: '', label: 'Elegí una especialidad' },
                    ...professional.specialties.map((specialty) => ({ value: String(specialty.id), label: specialty.name })),
                ]}
            />
        </Field>
    );

    const dayBody = (
        <PanelScroll className="pt-0">
            {!selectedDate ? (
                previewDays.length === 0 ? (
                    <Empty>No hay turnos disponibles.</Empty>
                ) : (
                    previewDays.map((day) => (
                        <ListRow key={day} as="button" onClick={() => selectDay(day)}>
                            <span className="first-letter:uppercase">{formatDateLabel(day)}</span>
                        </ListRow>
                    ))
                )
            ) : slots.length === 0 ? (
                <Empty>No hay horarios en este día.</Empty>
            ) : (
                slots.map((slot) => (
                    <SlotRow key={slot.starts_at}>
                        <strong>
                            {wallTime(slot.starts_at)} — {wallTime(slot.ends_at)}
                        </strong>
                        <Btn type="button" size="sm" className="shrink-0" aria-haspopup="dialog" onClick={() => setConfirming(slot)}>
                            <NotebookPen className="size-[1.05rem] shrink-0" aria-hidden strokeWidth={2} />
                            Reservar turno
                        </Btn>
                    </SlotRow>
                ))
            )}
        </PanelScroll>
    );

    return (
        <>
            <Head title="Turnos disponibles" />
            <PageScreen
                layout="split"
                header={
                    <PageHeader
                        title={professional.display_name}
                        crumbs={[{ label: 'Profesionales', href: '/paciente/profesionales' }]}
                        description={description}
                    />
                }
            >
                <CalendarDayLayout
                    id="slots-body"
                    dayOpen={mobileDayOpen}
                    onBackToCalendar={() => {
                        setMobileDayOpen(false);
                        go({ specialty_id: selectedSpecialtyId ?? undefined });
                    }}
                    calendar={
                        <CalendarMonth
                            month={month}
                            selected={selectedDate}
                            tones={tones}
                            onSelect={selectDay}
                            onMonthChange={changeMonth}
                            legend={legend}
                        />
                    }
                    panel={
                        <Panel
                            title={
                                selectedDate
                                    ? formatDateLabel(selectedDate).replace(/^./, (letter) => letter.toUpperCase())
                                    : 'Próximos días con turnos'
                            }
                            className="h-full min-h-0 gap-0"
                        >
                            {specialtyField('slot_specialty_id')}
                            {dayBody}
                        </Panel>
                    }
                />
            </PageScreen>
            {confirming ? (
                <BookingConfirmDialog
                    professional={{
                        id: professional.id,
                        name: professional.display_name,
                        specialties: professional.specialties,
                        healthInsuranceIds: acceptedHealthInsuranceIds,
                    }}
                    startsAt={confirming.starts_at}
                    endsAt={confirming.ends_at}
                    specialtyId={selectedSpecialtyId}
                    patient="self"
                    selfInsurance={myHealthInsurance}
                    onDismiss={() => setConfirming(null)}
                />
            ) : null}
        </>
    );
}
