import { ConfirmDialog } from '@/Components/Feedback/ConfirmModal';
import { SessionFoot } from '@/Components/Layout/Sidebar';
import { focusVisibleClass } from '@/lib/clinico-control';
import {
    bottomTabsFor,
    isActiveRoute,
    navFor,
    overflowNav,
    roleLabelFor,
    surgeryListBase,
    surgerySection,
    isNavGroup,
    isNavSection,
    type BottomTab,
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
    'duration-short hover:text-ink transition-[background-color,color] ease-out',
    focusVisibleClass,
);
/** Active tab: the soft accent fill wraps icon and label together. */
const tabActiveClass = 'bg-accent-soft font-semibold text-accent hover:text-accent';

/** Matches the sheet-down keyframe in app.css: the «Más» sheet unmounts once it has slid out. */
const SHEET_EXIT_MS = 200;

type SheetState = 'closed' | 'open' | 'closing';

/**
 * Phone / tablet navigation (<1200px): Inicio as a raised icon-only circle at the left, the role's
 * daily destinations, and «Más», always at thumb reach. «Más» slides up a sheet with the rest of
 * the map and the account.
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
    const home = tabs.find((tab) => tab.home);
    const rest = tabs.filter((tab) => !tab.home);
    const more = overflowNav(navFor(user.permissions), tabs);
    const tabActive = tabs.some((tab) => tab.match(path));
    const moreOpen = sheet !== 'closed';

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
                    {home ? <HomeTab tab={home} active={home.match(path)} /> : null}
                    {rest.map((tab) => {
                        const active = tab.match(path);

                        return (
                            <li key={tab.href} className="flex min-w-0 flex-1">
                                <Link href={tab.href} aria-current={active ? 'page' : undefined} className={cn(tabClass, active && tabActiveClass)}>
                                    <TabIcon>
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
                            className={cn(tabClass, 'cursor-pointer', (moreOpen || !tabActive) && tabActiveClass)}
                            onClick={() => setSheet('open')}
                        >
                            <TabIcon>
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
 * Inicio: a white circle that rises above the bar. The paper-2 ring matches the shell gap, so the
 * bar reads as notched around it; the accent border marks it as the current page.
 */
function HomeTab({ tab, active }: { tab: BottomTab; active: boolean }) {
    return (
        <li className="relative flex w-[4.25rem] shrink-0 justify-center">
            <Link
                href={tab.href}
                aria-label={tab.label}
                aria-current={active ? 'page' : undefined}
                className={cn(
                    'bg-paper text-accent absolute top-[-1.25rem] left-1/2 grid size-[3.625rem] -translate-x-1/2 place-items-center rounded-full border no-underline',
                    'duration-short shadow-[0_0_0_5px_var(--color-paper-2),0_6px_14px_oklch(22%_0.02_255/0.16)] transition-[border-color] ease-out',
                    active ? 'border-accent border-2' : 'border-rule',
                    focusVisibleClass,
                )}
            >
                <tab.icon className="size-[1.6rem]" aria-hidden strokeWidth={active ? 2.4 : 2} />
            </Link>
        </li>
    );
}

function TabIcon({ children }: { children: ReactNode }) {
    return <span className="grid h-[1.375rem] place-items-center">{children}</span>;
}

const rowClass = cn(
    'flex min-h-[var(--control-h)] w-full min-w-0 items-center gap-[0.6rem] rounded-md px-[0.75rem] text-[length:var(--text-md)] text-ink no-underline hover:bg-paper-2',
    focusVisibleClass,
);
const activeClass = 'bg-accent text-accent-ink hover:bg-accent';

function MoreList({
    entries,
    path,
    url,
    counts,
}: {
    entries: NavEntry[];
    path: string;
    url: string;
    counts: SharedData['surgeryNavCounts'];
}) {
    const section = surgerySection(url, path);

    return (
        <nav aria-label="Más secciones" className="grid gap-[var(--space-sm)]">
            {entries.map((item) => {
                if (isNavSection(item)) {
                    return (
                        <MoreGroup key={item.id} label={item.label}>
                            {item.items.map((link) => (
                                <MoreLink key={link.href} href={link.href} active={isActiveRoute(path, link.href)} icon={<link.icon className="size-[1.1rem] shrink-0" aria-hidden />}>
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
                                <MoreLink href={item.href} active={path === item.href} icon={<item.icon className="size-[1.1rem] shrink-0" aria-hidden />}>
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
                    <MoreLink key={item.href} href={item.href} active={isActiveRoute(path, item.href)} icon={<item.icon className="size-[1.1rem] shrink-0" aria-hidden />}>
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
            <h3 className="m-0 px-[0.75rem] pb-[0.15rem] font-sans text-xs font-semibold tracking-[0.04em] text-ink-2 uppercase">{label}</h3>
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
