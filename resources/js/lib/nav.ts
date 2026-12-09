import { hasPermission, Permission, type PermissionName } from '@/lib/permissions';
import { primaryRole } from '@/lib/roles';
import type { RoleName, SurgerySection } from '@/types';
import {
    Calendar,
    CalendarCheck,
    CalendarClock,
    ClipboardList,
    ClipboardPlus,
    Home,
    NotebookPen,
    Settings,
    Shield,
    Stethoscope,
    Users,
    type LucideIcon,
} from 'lucide-react';

/**
 * One navigation map for every chrome: the desktop sidebar (≥1200px) renders all of it;
 * the bottom tab bar (<1200px) shows `bottomTabsFor` and puts the rest under «Más».
 */
export type NavLink = { href: string; label: string; icon: LucideIcon; permission: PermissionName };
export type SurgeryChild = { section: Exclude<SurgerySection, 'search'>; label: string };
export type RouteChild = { href: string; label: string; permission: PermissionName };
export type NavGroup = {
    id: string;
    label: string;
    icon: LucideIcon;
    permission: PermissionName | null;
    href?: string;
    children: Array<SurgeryChild | RouteChild>;
};
export type NavSection = {
    kind: 'section';
    id: string;
    label: string;
    items: NavLink[];
};
export type NavEntry = NavLink | NavGroup | NavSection;

export function isNavSection(item: NavEntry): item is NavSection {
    return 'kind' in item && item.kind === 'section';
}

export function isNavGroup(item: NavEntry): item is NavGroup {
    return 'children' in item;
}

const surgeryChildren: SurgeryChild[] = [
    { section: 'pending', label: 'Pendientes' },
    { section: 'requested', label: 'Solicitadas' },
    { section: 'approved', label: 'Aprobadas' },
];

const portalNav: NavEntry[] = [
    { href: '/paciente/profesionales', label: 'Profesionales', icon: Stethoscope, permission: Permission.ProfessionalsBrowse },
    { href: '/paciente/mis-turnos', label: 'Mis turnos', icon: CalendarClock, permission: Permission.OwnAppointmentsView },
    { href: '/paciente/proximos', label: 'Próximos', icon: CalendarCheck, permission: Permission.OwnAppointmentsView },
    { href: '/paciente/reserva', label: 'Reservar turno', icon: NotebookPen, permission: Permission.AppointmentsBook },
    { href: '/profesional/agenda', label: 'Mi agenda', icon: Calendar, permission: Permission.OwnAgendaView },
    { href: '/profesional/mis-pacientes', label: 'Mis pacientes', icon: Users, permission: Permission.OwnPatientsView },
    {
        id: 'mis-cirugias',
        label: 'Mis Cirugías',
        icon: ClipboardPlus,
        permission: Permission.OwnSurgeriesView,
        /* Accordion only, no link and no calendar (d93). */
        children: surgeryChildren,
    },
    {
        id: 'buscador-portal',
        label: 'Buscador',
        icon: ClipboardList,
        permission: null,
        children: [
            { href: '/profesional/buscar/mis-turnos', label: 'Mis turnos', permission: Permission.OwnAgendaView },
            { href: '/profesional/buscar/mis-cirugias', label: 'Mis cirugías', permission: Permission.OwnSurgeriesView },
            /* Patient (d83): their turnos and cirugías, past and future; replaces «Historial de turnos». */
            { href: '/paciente/buscar/mis-turnos', label: 'Mis turnos', permission: Permission.OwnAppointmentsView },
            { href: '/paciente/buscar/mis-cirugias', label: 'Mis cirugías', permission: Permission.OwnPatientSurgeriesView },
        ],
    },
];

const staffNav: NavEntry[] = [
    {
        id: 'cirugias',
        label: 'Cirugías',
        icon: ClipboardPlus,
        permission: Permission.SurgeriesCatalogView,
        /* Accordion only, like «Buscador» (d93): the calendar is its first child. */
        children: [{ href: '/admin/cirugias/calendario', label: 'Calendario', permission: Permission.SurgeriesCatalogView }, ...surgeryChildren],
    },
    { href: '/admin/profesionales', label: 'Profesionales', icon: Stethoscope, permission: Permission.ProfessionalsCatalogView },
    { href: '/admin/pacientes', label: 'Pacientes', icon: Users, permission: Permission.PatientsCatalogView },
    {
        id: 'buscador',
        label: 'Buscador',
        icon: ClipboardList,
        permission: null,
        children: [
            { href: '/admin/buscar/turnos', label: 'Turnos', permission: Permission.AppointmentsCatalogView },
            { href: '/admin/buscar/cirugias', label: 'Cirugías', permission: Permission.SurgeriesCatalogView },
        ],
    },
    {
        kind: 'section',
        id: 'administracion',
        label: 'Administración',
        items: [
            { href: '/admin/administradores', label: 'Administradores', icon: Shield, permission: Permission.AdminsManage },
            { href: '/admin/configuracion', label: 'Configuración', icon: Settings, permission: Permission.SpecialtiesManage },
        ],
    },
];
export function isActiveRoute(path: string, href: string): boolean {
    return path === href || path.startsWith(`${href}/`);
}

export function navFor(permissions: string[]): NavEntry[] {
    const source: NavEntry[] = hasPermission(permissions, Permission.PortalHome) ? portalNav : staffNav;
    const visible: NavEntry[] = [];

    for (const item of source) {
        if (isNavSection(item)) {
            const items = item.items.filter((link) => hasPermission(permissions, link.permission));

            if (items.length > 0) {
                visible.push({ ...item, items });
            }
            continue;
        }

        if (!isNavGroup(item)) {
            if (hasPermission(permissions, item.permission)) {
                visible.push(item);
            }
            continue;
        }

        if (item.permission) {
            if (hasPermission(permissions, item.permission)) {
                visible.push(item);
            }
            continue;
        }

        const children = item.children.filter((child): child is RouteChild => 'href' in child && hasPermission(permissions, child.permission));

        if (children.length > 0) {
            visible.push({ ...item, children });
        }
    }

    return visible;
}

export function groupForPath(path: string): string | null {
    if (path === '/admin/buscar' || path.startsWith('/admin/buscar/')) {
        return 'buscador';
    }

    if (
        path === '/profesional/buscar' ||
        path.startsWith('/profesional/buscar/') ||
        path === '/paciente/buscar' ||
        path.startsWith('/paciente/buscar/')
    ) {
        return 'buscador-portal';
    }

    if (path === '/admin/cirugias' || path.startsWith('/admin/cirugias/')) {
        return 'cirugias';
    }

    if (path === '/profesional/cirugias' || path.startsWith('/profesional/cirugias/')) {
        return 'mis-cirugias';
    }

    return null;
}

export function groupIsCurrent(group: NavGroup, path: string): boolean {
    if (group.id === 'buscador') {
        return path === '/admin/buscar' || path.startsWith('/admin/buscar/');
    }

    if (group.id === 'buscador-portal') {
        return (
            path === '/profesional/buscar' ||
            path.startsWith('/profesional/buscar/') ||
            path === '/paciente/buscar' ||
            path.startsWith('/paciente/buscar/')
        );
    }

    if (group.id === 'cirugias') {
        return path === '/admin/cirugias' || path.startsWith('/admin/cirugias/');
    }

    if (group.id === 'mis-cirugias') {
        return path === '/profesional/cirugias' || path.startsWith('/profesional/cirugias/');
    }

    return group.children.some((child) => 'href' in child && isActiveRoute(path, child.href));
}

export function surgeryListBase(group: NavGroup): string {
    if (group.href?.endsWith('/calendario')) {
        return group.href.slice(0, -'/calendario'.length);
    }

    return group.id === 'mis-cirugias' ? '/profesional/cirugias' : '/admin/cirugias';
}

export function surgerySection(url: string, path: string): SurgerySection | null {
    if (path !== '/admin/cirugias' && path !== '/profesional/cirugias') {
        return null;
    }

    const section = new URLSearchParams(url.split('?')[1] ?? '').get('section');

    if (section === 'requested' || section === 'approved') {
        return section;
    }

    return 'pending';
}

export function roleLabelFor(role: RoleName): string {
    if (role === 'professional') {
        return 'Profesional';
    }
    if (role === 'admin') {
        return 'Admin';
    }
    if (role === 'super_admin') {
        return 'Super admin';
    }

    return 'Paciente';
}

/**
 * A tab of the phone / tablet bottom bar. `match` decides when it is the current one; the current
 * tab is drawn with its icon in a raised circle above the bar.
 */
export type BottomTab = { href: string; label: string; icon: LucideIcon; match: (path: string) => boolean };

const under = (prefix: string) => (path: string) => path === prefix || path.startsWith(`${prefix}/`);

/**
 * The daily destinations per role; everything else lives under «Más».
 * Patient: Inicio · Reservar · Mis turnos. Professional: Inicio · Agenda · Pacientes.
 * Staff: Inicio · Cirugías · Pacientes · Profesionales.
 */
export function bottomTabsFor(roles: RoleName[], permissions: string[]): BottomTab[] {
    const role = primaryRole(roles);
    const tabs: Array<BottomTab & { permission: PermissionName }> =
        role === 'patient'
            ? [
                  {
                      href: '/paciente',
                      label: 'Inicio',
                      icon: Home,
                      permission: Permission.PortalHome,
                      match: (path) => path === '/paciente',
                  },
                  {
                      href: '/paciente/reserva',
                      label: 'Reservar',
                      icon: NotebookPen,
                      permission: Permission.AppointmentsBook,
                      match: under('/paciente/reserva'),
                  },
                  {
                      href: '/paciente/mis-turnos',
                      label: 'Mis turnos',
                      icon: CalendarClock,
                      permission: Permission.OwnAppointmentsView,
                      match: under('/paciente/mis-turnos'),
                  },
              ]
            : role === 'professional'
              ? [
                    {
                        href: '/profesional',
                        label: 'Inicio',
                        icon: Home,
                        permission: Permission.PortalHome,
                        match: (path) => path === '/profesional',
                    },
                    {
                        href: '/profesional/agenda',
                        label: 'Agenda',
                        icon: Calendar,
                        permission: Permission.OwnAgendaView,
                        match: under('/profesional/agenda'),
                    },
                    {
                        href: '/profesional/mis-pacientes',
                        label: 'Pacientes',
                        icon: Users,
                        permission: Permission.OwnPatientsView,
                        match: under('/profesional/mis-pacientes'),
                    },
                ]
              : [
                    { href: '/admin', label: 'Inicio', icon: Home, permission: Permission.StaffHome, match: (path) => path === '/admin' },
                    {
                        href: '/admin/cirugias/calendario',
                        label: 'Cirugías',
                        icon: ClipboardPlus,
                        permission: Permission.SurgeriesCatalogView,
                        match: under('/admin/cirugias'),
                    },
                    {
                        href: '/admin/pacientes',
                        label: 'Pacientes',
                        icon: Users,
                        permission: Permission.PatientsCatalogView,
                        match: under('/admin/pacientes'),
                    },
                    {
                        href: '/admin/profesionales',
                        label: 'Profesionales',
                        icon: Stethoscope,
                        permission: Permission.ProfessionalsCatalogView,
                        match: under('/admin/profesionales'),
                    },
                ];

    return tabs.filter((tab) => hasPermission(permissions, tab.permission));
}

/** Nav entries not already reachable from a bottom tab (what «Más» lists). */
export function overflowNav(nav: NavEntry[], tabs: BottomTab[]): NavEntry[] {
    const inTabs = new Set(tabs.map((tab) => tab.href));

    return nav.filter((item) => isNavSection(item) || isNavGroup(item) || !inTabs.has(item.href));
}
