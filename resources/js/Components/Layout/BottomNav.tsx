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
    type NavEntry,
} from '@/lib/nav';
import { primaryRole } from '@/lib/roles';
import { cn } from '@/lib/utils';
import type { SharedData } from '@/types';
import { Link, router, usePage } from '@inertiajs/react';
import { Menu } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

const tabClass = cn(
    'flex min-w-0 flex-1 flex-col items-center justify-center gap-[0.2rem] rounded-md border-0 bg-transparent px-[0.25rem] py-[0.35rem] text-[0.75rem] leading-[1.1] font-medium text-ink-2 no-underline',
    'hover:text-ink',
    focusVisibleClass,
);

/**
 * Phone / tablet navigation (<1200px): three daily destinations per role plus «Más», always
 * at thumb reach. «Más» opens a sheet with the rest of the map and the account.
 */
export default function BottomNav() {
    const page = usePage<SharedData>();
    const user = page.props.auth.user;
    const path = page.url.split('?')[0];
    const [moreOpen, setMoreOpen] = useState(false);

    useEffect(() => router.on('navigate', () => setMoreOpen(false)), []);

    if (!user) {
        return null;
    }

    const tabs = bottomTabsFor(user.roles, user.permissions);
    const more = overflowNav(navFor(user.permissions), tabs);
    const tabActive = tabs.some((tab) => tab.match(path));

    return (
        <>
            <nav
                aria-label="Navegación principal"
                className="relative z-[60] shrink-0 rounded-[var(--app-radius)] bg-paper px-[var(--space-3xs)] pb-[var(--safe-bottom)] min-[1200px]:hidden"
            >
                <ul className="m-0 flex h-[var(--bottom-nav-h)] list-none items-stretch gap-[0.15rem] p-[0.2rem]">
                    {tabs.map((tab) => {
                        const active = tab.match(path);

                        return (
                            <li key={tab.href} className="flex min-w-0 flex-1">
                                <Link href={tab.href} aria-current={active ? 'page' : undefined} className={cn(tabClass, active && 'text-accent')}>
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
                            className={cn(tabClass, 'cursor-pointer', (moreOpen || !tabActive) && 'text-accent')}
                            onClick={() => setMoreOpen(true)}
                        >
                            <TabIcon active={moreOpen || !tabActive}>
                                <Menu className="size-[1.25rem]" aria-hidden strokeWidth={2} />
                            </TabIcon>
                            <span>Más</span>
                        </button>
                    </li>
                </ul>
            </nav>
            {moreOpen ? (
                <ConfirmDialog title="Más" kind="info" onDismiss={() => setMoreOpen(false)}>
                    <MoreList entries={more} path={path} url={page.url} counts={page.props.surgeryNavCounts} />
                    <div className="border-t border-rule pt-[var(--space-sm)] text-sm text-ink-2">
                        <SessionFoot name={user.name} roleLabel={roleLabelFor(primaryRole(user.roles))} />
                    </div>
                </ConfirmDialog>
            ) : null}
        </>
    );
}

function TabIcon({ active, children }: { active: boolean; children: ReactNode }) {
    return (
        <span
            className={cn(
                'grid h-[1.75rem] w-[3.25rem] place-items-center rounded-full transition-[background-color] duration-short ease-out',
                active && 'bg-accent-soft',
            )}
        >
            {children}
        </span>
    );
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
