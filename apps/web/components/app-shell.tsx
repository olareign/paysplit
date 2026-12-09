'use client';
import clsx from 'clsx';
import { AccountModal } from './account-modal';
import { UserAvatar } from '@/components/user-avatar';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import useSWR from 'swr';
import { fetcher } from '@/lib/api';
import { useMe } from '@/lib/session';

/** Phone board floating tab bar ("Navigation Bar" 6291:9075). */
const TABS = [
  { href: '/dashboard', label: 'Home', icon: '/figma/tab-home.svg' },
  { href: '/transactions', label: 'History', icon: '/figma/tab-history.svg' },
  { href: '/destinations', label: 'Destination', icon: '/figma/tab-destination.svg' },
  { href: '/rules', label: 'Split Rules', icon: '/figma/tab-rules.svg' },
];

const NAV = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/transactions', label: 'Transactions' },
  { href: '/destinations', label: 'Destination' },
  { href: '/rules', label: 'Split Rules' },
];

/** Routes already rebuilt from the board (they own their layout). Grows as each screen is rebuilt. */
const BLEED = ['/onboarding', '/dashboard', '/transactions', '/destinations', '/rules', '/settings'];
/** Board highlights the Dashboard tab on these pages (KYC breadcrumb: Dashboard / Onboarding). */
const BLEED_UNDER_DASHBOARD = ['/onboarding'];

export function AppShell({ children }: { children: ReactNode }) {
  const { me } = useMe();
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { data: notes } = useSWR<{ unread: number }>('/notifications?pageSize=1', fetcher, { refreshInterval: 60_000 });

  useEffect(() => {
    setMenu(false);
  }, [path]);

  // Pages rebuilt from the board lay out their own full-width body (Figma 1440 frame: 36px gutter, 1400 panel).
  const bleed = BLEED.some((b) => path.startsWith(b));
  return (
    <div className="min-h-dvh bg-[#fbfdff]">
      {/* Figma "Navigation" 6096:31262 */}
      <header className="sticky top-0 z-30 hidden h-[63px] md:flex items-center justify-between border-b border-[#e4e4e4] bg-white px-[12px] md:px-[36px]">
        <div className="flex items-center gap-[9px] md:w-[216px]">
          <Link href="/dashboard" className="flex items-center gap-[9px]">
            <Image src="/figma/logo-blue.svg" alt="" width={30} height={30} />
            <span className="text-[16px] font-medium text-[#171918]">Paysplit</span>
          </Link>
        </div>
        <nav className="hidden h-[62px] w-[482px] items-end justify-center md:flex" aria-label="Main">
          {NAV.map((n) => {
            const on = path.startsWith(n.href) || (n.href === '/dashboard' && BLEED_UNDER_DASHBOARD.some((b) => path.startsWith(b)));
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={on ? 'page' : undefined}
                className={clsx('whitespace-nowrap px-[12px] text-[14px] text-[#171918]', on ? 'border-b-4 border-[#33a7f5] pb-[19px] pt-[23px] font-semibold' : 'py-[23px] hover:text-[#33a7f5]')}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center justify-end gap-[12px] md:w-[216px]">
          <Link href="/notifications" className="relative flex size-[40px] items-center justify-center rounded-[12px] border border-[#e4e4e4]" aria-label={`Notifications${notes?.unread ? `, ${notes.unread} unread` : ''}`}>
            <Image src="/figma/bell.svg" alt="" width={20} height={20} />
            {!!notes?.unread && <span className="absolute right-[6px] top-[6px] size-[8px] rounded-full bg-[#f04438]" />}
          </Link>
          <Link href="/transactions" className="hidden size-[40px] items-center justify-center rounded-[12px] border border-[#e4e4e4] md:flex" aria-label="Search transactions">
            <Image src="/figma/search.svg" alt="" width={20} height={20} />
          </Link>
          <div className="relative" ref={menuRef}>
            <button onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-haspopup="dialog" className="flex h-[40px] items-center gap-[8px] rounded-[12px] border border-[#e4e4e4] px-[12px]" aria-label="Account menu">
              <UserAvatar me={me} size={23} />
              <span className="hidden text-[14px] text-[#171918] sm:inline">{me.firstName}</span>
            </button>
            {menu && <AccountModal onClose={() => setMenu(false)} />}
          </div>
        </div>
      </header>
      {bleed ? <main className="pb-[110px] md:pb-0">{children}</main> : <main className="mx-auto max-w-7xl px-3 pb-[110px] pt-6 sm:px-6 sm:pt-8 md:pb-8">{children}</main>}
      <nav aria-label="Main" className="fixed inset-x-[16px] bottom-[12px] z-30 flex items-center justify-between rounded-[40px] bg-white/70 p-[8px] drop-shadow-[0_0_0.5px_rgba(0,0,0,0.25)] backdrop-blur-md md:hidden">
        {TABS.map((t) => {
          const on = path.startsWith(t.href) || (t.href === '/dashboard' && BLEED_UNDER_DASHBOARD.some((b) => path.startsWith(b)));
          return (
            <Link key={t.href} href={t.href} aria-current={on ? 'page' : undefined} className={clsx('flex w-[84px] flex-col items-center gap-[8px] rounded-[40px] py-[8px] text-[12px] leading-none', on ? 'bg-white/[.88] font-semibold text-[#33a7f5] shadow-[0_0_1px_rgba(0,0,0,0.25)]' : 'text-[#6b6b6b]')}>
              {/* Board icons (vuesax bold) used as a mask so they take the tab's colour. */}
              <span aria-hidden className="size-[24px] bg-current" style={{ mask: `url(${t.icon}) center/contain no-repeat`, WebkitMask: `url(${t.icon}) center/contain no-repeat` }} />
              {t.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
