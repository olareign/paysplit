'use client';
import { formatNaira } from '@paysplit/contracts';
import clsx from 'clsx';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import useSWRInfinite from 'swr/infinite';
import { ApiError, errorMessage, fetcher } from '@/lib/api';
import { catLabel } from '@/lib/categories';
import type { Activity, Page } from '@/lib/types';
import { StatusBadge } from './ledger';

/** Phone board History 6279:7589, empty 6325:10848, details 6325:10583. */
type Tab = 'ALL' | 'SPLIT_TO_WALLET' | 'SPLIT_TO_BENEFICIARY';
const PAGE = 20;
const TZ = 'Africa/Lagos';
const naira = (k: number) => formatNaira(k).replace(/\.00$/, '');
const day = (iso: string) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso));
const month = (iso: string) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'long', year: 'numeric' }).format(new Date(iso));

/** Board tiles: green send = bank transfer, dark send = salary in / money back, soft red wallet = wallet split. */
export function TxTile({ t }: { t: Activity }) {
  if (t.kind === 'SPLIT_TO_WALLET')
    return (
      <span className="flex size-[30px] shrink-0 items-center justify-center rounded-[3px] bg-[rgba(198,89,72,0.05)]">
        <Image src="/figma/m-wallet-red.svg" alt="" width={14} height={14} />
      </span>
    );
  return (
    <span className={clsx('flex size-[32px] shrink-0 items-center justify-center rounded-[3px]', t.kind === 'SPLIT_TO_BENEFICIARY' ? 'bg-[#0f9523]' : 'bg-[#171918]')}>
      <Image src="/figma/m-send.svg" alt="" width={14} height={14} />
    </span>
  );
}

export function TxRow({ t }: { t: Activity }) {
  return (
    <Link href={`/transactions/${t.id}`} className="flex min-h-[44px] items-center justify-between gap-[8px]">
      <span className="flex min-w-0 items-center gap-[4px]">
        <TxTile t={t} />
        <span className="min-w-0 pl-[2px]">
          <span className="block truncate text-[14px] text-[#171918]">{t.counterpartyName}</span>
          <span className="block text-[12px] text-[#9e9e9e]">{day(t.createdAt)}</span>
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-[2px]">
        <span className={clsx('text-[14px] font-medium tabular-nums', t.direction === 'in' ? 'text-[#11b01e]' : t.kind === 'SPLIT_TO_BENEFICIARY' ? 'text-[#c65948]' : 'text-[#171918]')}>
          {t.direction === 'in' ? '+' : '-'}
          {naira(t.amountKobo)}
        </span>
        <StatusBadge status={t.status} />
      </span>
    </Link>
  );
}

/** Groups by month with the board's heading + rule line. */
export function MonthGroups({ items }: { items: Activity[] }) {
  const groups: [string, Activity[]][] = [];
  for (const t of items) {
    const m = month(t.createdAt);
    const g = groups[groups.length - 1];
    if (g && g[0] === m) g[1].push(t);
    else groups.push([m, [t]]);
  }
  const thisYear = new Date().getFullYear().toString();
  return (
    <>
      {groups.map(([m, rows], i) => (
        <section key={m} className={clsx('px-[16px] py-[16px]', i > 0 && 'border-t-4 border-white')}>
          <p className="mb-[12px] flex items-center gap-[10px] text-[14px] font-medium text-[#171918]">
            {m.endsWith(thisYear) ? m.split(' ')[0] : m}
            <span className="h-px flex-1 bg-[#e4e4e4]" />
          </p>
          <div className="flex flex-col gap-[16px]">
            {rows.map((t) => (
              <TxRow key={t.id} t={t} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

export function EmptyHistory({ text = 'No Transaction Yet' }: { text?: string }) {
  return (
    <div className="flex flex-col items-center gap-[20px] py-[160px]">
      <Image src="/figma/m-empty.svg" alt="" width={103} height={66} />
      <p className="text-[22px] font-semibold text-[#c0bcbc]">{text}</p>
    </div>
  );
}

export function PhoneHistory() {
  const [tab, setTab] = useState<Tab>('ALL');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setSearch(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const key = (i: number, prev: Page<Activity> | null) => {
    if (prev && i >= prev.totalPages) return null;
    const qs = new URLSearchParams({ page: String(i + 1), pageSize: String(PAGE) });
    if (tab !== 'ALL') qs.set('kind', tab);
    if (search) qs.set('search', search);
    return `/transactions?${qs}`;
  };
  const { data, error, size, setSize, isValidating, mutate } = useSWRInfinite<Page<Activity>>(key, fetcher);
  const items = data?.flatMap((p) => p.items) ?? [];
  const more = !!data && data[data.length - 1]!.page < data[data.length - 1]!.totalPages;

  return (
    <div className="min-h-dvh bg-[#f5f5f5] md:hidden">
      <div className="bg-white px-[18px] pb-[22px] pt-[24px]">
        <label className="flex h-[40px] items-center gap-[12px] rounded-[12px] border border-[#e4e4e4] px-[14px]">
          <Image src="/figma/search-20.svg" alt="" width={20} height={20} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search history" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-[#7c7c7c]" />
        </label>
        <div className="mt-[14px] flex items-center justify-between gap-[12px]">
          <div role="tablist" className="flex h-[40px] rounded-[12px] border border-[#e4e4e4] bg-[#e4e4e4]/[.27] p-[2px]">
            {(
              [
                ['ALL', 'All'],
                ['SPLIT_TO_WALLET', 'Wallets'],
                ['SPLIT_TO_BENEFICIARY', 'Transfer'],
              ] as const
            ).map(([v, l]) => (
              <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)} className={clsx('min-w-[44px] rounded-[10px] px-[6px] text-[14px] text-black', tab === v && 'bg-white')}>
                {l}
              </button>
            ))}
          </div>
          <a href="/api/statements?format=csv" download className="flex h-[40px] items-center gap-[8px] rounded-[10px] bg-[#33a7f5] px-[16px] text-[14px] text-white">
            <Image src="/figma/export-16.svg" alt="" width={16} height={16} /> Export
          </a>
        </div>
      </div>
      {error ? (
        <div className="flex flex-col items-center gap-[8px] px-[16px] py-[80px] text-center">
          <p className="text-[14px] text-[#171918]">{errorMessage(error)}</p>
          <button onClick={() => mutate()} className="h-[44px] rounded-[12px] border border-[#e4e4e4] bg-white px-[16px] text-[14px]">
            Try again
          </button>
        </div>
      ) : !data ? (
        <div className="space-y-[12px] p-[16px]" aria-busy>
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton h-[44px] rounded-[8px]" />
          ))}
        </div>
      ) : !items.length ? (
        <EmptyHistory text={search || tab !== 'ALL' ? 'Nothing matches' : 'No Transaction Yet'} />
      ) : (
        <>
          <MonthGroups items={items} />
          {more && (
            <div className="px-[16px] pb-[16px]">
              <button onClick={() => setSize(size + 1)} disabled={isValidating} className="h-[44px] w-full rounded-[12px] border border-[#e4e4e4] bg-white text-[14px] disabled:opacity-60">
                {isValidating ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

type Detail = Activity & { beneficiary: { bankName: string; accountLast4: string } | null; transfer: { failureReason: string | null } | null };
const TYPE: Record<string, string> = { PAY_IN: 'Salary', SPLIT_TO_WALLET: 'Wallet', SPLIT_TO_BENEFICIARY: 'Beneficiary', TRANSFER_REVERSAL: 'Reversal', WALLET_TO_SALARY: 'Wallet withdrawal' };

export function PhoneBack({ title, href, onBack }: { title: string; href?: string; onBack?: () => void }) {
  const cls = 'flex size-[44px] items-center justify-center rounded-full bg-white shadow-[0_0_0_1px_#e4e4e4]';
  return (
    <div className="flex items-center gap-[16px] px-[16px] pb-[20px] pt-[24px]">
      {onBack ? (
        <button onClick={onBack} aria-label="Back" className={cls}>
          <Image src="/figma/arrow-left.svg" alt="" width={20} height={20} />
        </button>
      ) : (
        <Link href={href ?? '/dashboard'} aria-label="Back" className={cls}>
          <Image src="/figma/arrow-left.svg" alt="" width={20} height={20} />
        </Link>
      )}
      <h1 className="text-[20px] font-semibold text-black">{title}</h1>
    </div>
  );
}

export function PhoneTxDetail({ id }: { id: string }) {
  const { data: t, error, mutate } = useSWR<Detail>(`/transactions/${id}`, fetcher);
  const stamp = (iso: string) => {
    const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o }).format(new Date(iso));
    return `${f({ month: 'short', day: '2-digit', year: 'numeric' })} at ${f({ hour: '2-digit', minute: '2-digit', hour12: true })}`;
  };
  return (
    <div className="min-h-dvh bg-[#f5f5f5] md:hidden">
      <PhoneBack title="Details" href="/transactions" />
      <div className="mx-[16px] rounded-[12px] bg-white p-[10px]">
        {error ? (
          <div className="py-[24px] text-center text-[14px]">
            <p>{error instanceof ApiError && error.status === 404 ? 'We could not find this transaction.' : errorMessage(error)}</p>
            {!(error instanceof ApiError && error.status === 404) && (
              <button onClick={() => mutate()} className="mt-[12px] h-[44px] rounded-[12px] border border-[#e4e4e4] px-[16px]">
                Try again
              </button>
            )}
          </div>
        ) : !t ? (
          <div className="skeleton h-[220px] rounded-[8px]" aria-busy />
        ) : (
          <>
            <span className="inline-flex h-[27px] items-center rounded-[8px] border border-[#e4e4e4] bg-[#f9f9f9] px-[12px] text-[14px]">{catLabel(t.category)}</span>
            <p className="mt-[6px] flex items-center gap-[8px] border-b border-[#e4e4e4] pb-[10px]">
              <span className="text-[28px] font-semibold text-[#171918] tabular-nums">{naira(t.amountKobo)}</span>
              <StatusBadge status={t.status} />
            </p>
            <dl className="space-y-[16px] pt-[16px] text-[14px]">
              {(
                [
                  ['Settlement Reference', `Ref: ${t.reference}`],
                  [t.direction === 'in' ? 'Sender/Source' : 'Recipient/Destination', t.counterpartyName],
                  ['Time Stamp', stamp(t.createdAt)],
                  ['Destination Type', TYPE[t.kind] ?? t.kind],
                  ...(t.beneficiary ? [['Bank Account', `${t.beneficiary.bankName} •••• ${t.beneficiary.accountLast4}`]] : []),
                  ...(t.transfer?.failureReason ? [['Why it failed', t.transfer.failureReason]] : []),
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-[12px]">
                  <dt className="shrink-0 text-[#9e9e9e]">{k}</dt>
                  <dd className="break-all text-right text-[#171918]">{v}</dd>
                </div>
              ))}
            </dl>
            <a href={`/api/transactions/${id}/receipt.pdf`} className="mt-[16px] flex h-[44px] items-center justify-center gap-[8px] rounded-[10px] border border-[#e4e4e4] text-[14px] text-[#171918]">
              <Image src="/figma/export-16.svg" alt="" width={16} height={16} className="invert" /> Export receipt
            </a>
          </>
        )}
      </div>
    </div>
  );
}
