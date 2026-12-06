import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import { SessionFoot } from '@/Components/Layout/Sidebar';
import { focusVisibleClass } from '@/lib/clinico-control';
import {
    bottomTabsFor,
    isActiveRoute,
    isNavGroup,
    isNavSection,
    navFor,
    overflowNav,
    roleLabelFor,
    surgeryListBase,
    surgerySection,
    type NavEntry,
} from '@/lib/nav';
import { primaryRole } from '@/lib/roles';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import { Menu } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

const tabClass = cn(
    'text-ink-2 flex min-w-0 flex-1 flex-col items-center justify-center gap-[0.15rem] rounded-full border-0 bg-transparent px-[0.35rem] py-[0.3rem] text-[0.75rem] leading-[1.1] font-medium no-underline',
    'hover:text-ink transition-colors duration-[380ms] ease-out motion-reduce:transition-none',
    focusVisibleClass,
);
/** Active tab: accent label; its icon rises in the bubble (see `TabIcon`). */
const tabActiveClass = 'font-semibold text-accent hover:text-accent';

/** Matches the sheet-down keyframe in app.css: the «Más» sheet unmounts once it has slid out. */
const SHEET_EXIT_MS = 200;

type SheetState = 'closed' | 'open' | 'closing';

/**
 * Phone / tablet navigation (<1200px): Inicio, the role's daily destinations, and «Más», always at
 * thumb reach. The current one lifts its icon into a white circle that rises above the bar. «Más»
 * slides up a sheet with the rest of the map and the account.
 */
export default function BottomNav() {
    const page = usePage<SharedData>();
    const user = page.props.auth.user;
    const path = page.url.split('?')[0];
    const [sheet, setSheet] = useState<SheetState>('closed');
    const exitTimer = useRef<number | undefined>(undefined);

    useEffect(
        () =>
            router.on('navigate', () => {
                window.clearTimeout(exitTimer.current);
                setSheet('closed');
            }),
        [],
    );
    useEffect(() => () => window.clearTimeout(exitTimer.current), []);

    if (!user) {
        return null;
    }

    const tabs = bottomTabsFor(user.roles, user.permissions);
    const more = overflowNav(navFor(user.permissions), tabs);
    const tabActive = tabs.some((tab) => tab.match(path));
    const moreOpen = sheet !== 'closed';
    const moreActive = moreOpen || !tabActive;

    const closeSheet = () => {
        if (sheet !== 'open') {
            return;
        }

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setSheet('closed');

            return;
        }

        setSheet('closing');
        exitTimer.current = window.setTimeout(() => setSheet('closed'), SHEET_EXIT_MS);
    };

    return (
        <>
            <nav
                aria-label="Navegación principal"
                className="bg-paper relative z-[60] shrink-0 rounded-[var(--app-radius)] px-[var(--space-3xs)] pb-[var(--safe-bottom)] min-[1200px]:hidden"
            >
                <ul className="m-0 flex h-[var(--bottom-nav-h)] list-none items-stretch gap-[0.15rem] p-[0.2rem]">
                    {tabs.map((tab) => {
                        const active = tab.match(path);

                        return (
                            <li key={tab.href} className="flex min-w-0 flex-1">
                                <Link href={tab.href} aria-current={active ? 'page' : undefined} className={cn(tabClass, active && tabActiveClass)}>
                                    <TabIcon active={active}>
                                        <tab.icon className="size-[1.25rem]" aria-hidden strokeWidth={active ? 2.4 : 2} />
                                    </TabIcon>
                                    <span className="max-w-full truncate">{tab.label}</span>
                                </Link>
                            </li>
                        );
                    })}
                    <li className="flex min-w-0 flex-1">
                        <button
                            type="button"
                            aria-haspopup="dialog"
                            aria-expanded={moreOpen}
                            className={cn(tabClass, 'cursor-pointer', moreActive && tabActiveClass)}
                            onClick={() => setSheet('open')}
                        >
                            <TabIcon active={moreActive}>
                                <Menu className="size-[1.25rem]" aria-hidden strokeWidth={2} />
                            </TabIcon>
                            <span>Más</span>
                        </button>
                    </li>
                </ul>
            </nav>
            {moreOpen ? (
                <ConfirmDialog
                    title="Más"
                    kind="info"
                    onDismiss={closeSheet}
                    className={cn(sheet === 'closing' ? 'animate-sheet-down' : 'animate-sheet-up', 'motion-reduce:animate-none')}
                    scrimClassName={cn(sheet === 'closing' ? 'animate-scrim-out' : 'animate-scrim-in', 'motion-reduce:animate-none')}
                >
                    <MoreList entries={more} path={path} url={page.url} counts={page.props.surgeryNavCounts} />
                    <div className="border-rule text-ink-2 border-t pt-[var(--space-sm)] text-sm">
                        <SessionFoot name={user.name} roleLabel={roleLabelFor(primaryRole(user.roles))} />
                    </div>
                </ConfirmDialog>
            ) : null}
        </>
    );
}

/**
 * The tab icon. On the current tab it sits in a white circle lifted above the bar's top edge; the
 * paper-2 ring matches the shell gap, so the bar reads as notched around it. The circle is always
 * rendered (invisible when idle) so moving the current page animates the old bubble down and the
 * new one up.
 */
function TabIcon({ active, children }: { active: boolean; children: ReactNode }) {
    return (
        <span className="relative grid h-[1.375rem] w-full place-items-center">
            <span
                className={cn(
                    'absolute top-1/2 left-1/2 grid size-[3.125rem] -translate-x-1/2 place-items-center rounded-full border-2',
                    'ease-bubble transition-[translate,background-color,border-color,box-shadow] duration-[380ms] motion-reduce:transition-none',
                    active
                        ? 'bg-paper border-accent -translate-y-[calc(50%+1rem)] shadow-[0_0_0_5px_var(--color-paper-2),0_6px_14px_oklch(22%_0.02_255/0.16)]'
                        : '-translate-y-1/2 border-transparent bg-transparent shadow-[0_0_0_0_transparent,0_0_0_transparent]',
                )}
            >
                {children}
            </span>
        </span>
    );
}

const rowClass = cn(
    'text-ink hover:bg-paper-2 flex min-h-[var(--control-h)] w-full min-w-0 items-center gap-[0.6rem] rounded-md px-[0.75rem] text-[length:var(--text-md)] no-underline',
    focusVisibleClass,
);
const activeClass = 'bg-accent text-accent-ink hover:bg-accent';

function MoreList({ entries, path, url, counts }: { entries: NavEntry[]; path: string; url: string; counts: SharedData['surgeryNavCounts'] }) {
    const section = surgerySection(url, path);

    return (
        <nav aria-label="Más secciones" className="grid gap-[var(--space-sm)]">
            {entries.map((item) => {
                if (isNavSection(item)) {
                    return (
                        <MoreGroup key={item.id} label={item.label}>
                            {item.items.map((link) => (
                                <MoreLink
                                    key={link.href}
                                    href={link.href}
                                    active={isActiveRoute(path, link.href)}
                                    icon={<link.icon className="size-[1.1rem] shrink-0" aria-hidden />}
                                >
                                    {link.label}
                                </MoreLink>
                            ))}
                        </MoreGroup>
                    );
                }

                if (isNavGroup(item)) {
                    const base = surgeryListBase(item);

                    return (
                        <MoreGroup key={item.id} label={item.label}>
                            {item.href ? (
                                <MoreLink
                                    href={item.href}
                                    active={path === item.href}
                                    icon={<item.icon className="size-[1.1rem] shrink-0" aria-hidden />}
                                >
                                    Calendario
                                </MoreLink>
                            ) : null}
                            {item.children.map((child) =>
                                'section' in child ? (
                                    <MoreLink
                                        key={child.section}
                                        href={`${base}?section=${child.section}`}
                                        active={section === child.section}
                                        trailing={<span className="font-mono text-sm tabular-nums">{counts?.[child.section] ?? 0}</span>}
                                    >
                                        {child.label}
                                    </MoreLink>
                                ) : (
                                    <MoreLink key={child.href} href={child.href} active={isActiveRoute(path, child.href)}>
                                        {child.label}
                                    </MoreLink>
                                ),
                            )}
                        </MoreGroup>
                    );
                }

                return (
                    <MoreLink
                        key={item.href}
                        href={item.href}
                        active={isActiveRoute(path, item.href)}
                        icon={<item.icon className="size-[1.1rem] shrink-0" aria-hidden />}
                    >
                        {item.label}
                    </MoreLink>
                );
            })}
        </nav>
    );
}

function MoreGroup({ label, children }: { label: string; children: ReactNode }) {
    return (
        <section className="grid gap-[0.15rem]">
            <h3 className="text-ink-2 m-0 px-[0.75rem] pb-[0.15rem] font-sans text-xs font-semibold tracking-[0.04em] uppercase">{label}</h3>
            {children}
        </section>
    );
}

function MoreLink({
    href,
    active,
    icon,
    trailing,
    children,
}: {
    href: string;
    active: boolean;
    icon?: ReactNode;
    trailing?: ReactNode;
    children: ReactNode;
}) {
    return (
        <Link href={href} aria-current={active ? 'page' : undefined} className={cn(rowClass, active && activeClass)}>
            {icon}
            <span className="min-w-0 flex-1 truncate">{children}</span>
            {trailing}
        </Link>
    );
}
