'use client';
import { formatNaira } from '@paysplit/contracts';
import clsx from 'clsx';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import useSWR from 'swr';
import { errorMessage, fetcher } from '@/lib/api';
import { catLabel } from '@/lib/categories';
import type { Activity, Beneficiary, Page, Wallet } from '@/lib/types';
import { WALLET_TONE, walletIcon } from '@/lib/wallet-tone';
import { EmptyHistory, MonthGroups } from './phone-history';
import { Progress } from './wallet-screens';

/** Phone board Destination: Wallet 6330:11220, Beneficiary 6676:10078, empty 6490:14702. Shown below 768px. */
const naira = (k: number) => formatNaira(k).replace(/\.00$/, '');
const TZ = 'Africa/Lagos';
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o }).format(new Date(iso));
const blue = 'flex h-[40px] items-center justify-center gap-[8px] rounded-[10px] bg-[#33a7f5] px-[24px] text-[16px] text-white';

export function PhoneDestinations({ tab, go }: { tab: 'wallets' | 'beneficiary'; go: (q: Record<string, string>) => void }) {
  return (
    <div className="min-h-dvh bg-[#f5f5f5] md:hidden">
      <h1 className="bg-white pb-[16px] pt-[24px] text-center text-[16px] font-medium text-black">Destination</h1>
      <div className="flex justify-center pt-[20px]">
        <div role="tablist" className="flex h-[54px] rounded-[16px] bg-white p-[6px]">
          {(
            [
              ['wallets', 'Wallet'],
              ['beneficiary', 'Beneficiary'],
            ] as const
          ).map(([v, l]) => (
            <button key={v} role="tab" aria-selected={tab === v} onClick={() => go(v === 'wallets' ? {} : { tab: v })} className={clsx('w-[111px] rounded-[10px] text-[16px]', tab === v ? 'bg-[#33a7f5] text-white' : 'text-[#171918]')}>
              {l}
            </button>
          ))}
        </div>
      </div>
      {tab === 'wallets' ? <Wallets onCreate={() => go({ new: 'wallet' })} /> : <Beneficiaries onAdd={() => go({ tab: 'beneficiary', new: 'beneficiary' })} />}
    </div>
  );
}

function Wallets({ onCreate }: { onCreate: () => void }) {
  const { data, error, mutate } = useSWR<Wallet[]>('/wallets', fetcher);
  const { data: act } = useSWR<Page<Activity>>('/transactions?kind=SPLIT_TO_WALLET&pageSize=6', fetcher);
  const [slide, setSlide] = useState(0);
  if (error) return <Retry msg={errorMessage(error)} retry={() => mutate()} />;
  if (!data) return <div className="skeleton mx-[16px] mt-[20px] h-[166px] rounded-[16px]" aria-busy />;
  return (
    <>
      {data.length ? (
        <>
          <div className="mt-[20px] flex snap-x snap-mandatory gap-[12px] overflow-x-auto px-[16px] [scrollbar-width:none]" onScroll={(e) => setSlide(Math.round(e.currentTarget.scrollLeft / 352))}>
            {data.map((w) => {
              const t = WALLET_TONE[w.color ?? 'GREEN'];
              const pct = w.targetKobo ? Math.min(100, Math.round((w.balanceKobo / w.targetKobo) * 100)) : null;
              return (
                <article key={w.id} className="w-[340px] shrink-0 snap-center rounded-[16px] p-[12px]" style={{ background: `linear-gradient(180deg, ${t.soft}, #fff)` }}>
                  <div className="flex items-start gap-[8px]">
                    <span className="flex size-[32px] shrink-0 items-center justify-center rounded-[6px]" style={{ background: t.tile }}>
                      <Image src={walletIcon(w.category)} alt="" width={20} height={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-medium text-[#171918]">{w.name}</span>
                      <span className="block text-[12px] text-[#555653]">{catLabel(w.category)}</span>
                    </span>
                    <span className="shrink-0 text-[18px] text-[#171918] tabular-nums">{naira(w.balanceKobo)}</span>
                  </div>
                  <div className="mt-[22px] h-[46px]">
                    {pct !== null ? (
                      <>
                        <p className="mb-[6px] flex justify-between text-[12px]">
                          <span className="text-[#555653]">Target: {naira(w.targetKobo!)}</span>
                          <span className="font-semibold text-black">{pct}%</span>
                        </p>
                        <Progress pct={pct} />
                      </>
                    ) : (
                      <p className="pt-[16px] text-[12px] text-[#555653]">No target set</p>
                    )}
                  </div>
                  <div className="mt-[12px] flex items-center justify-between border-t border-dashed border-[#e4e4e4] pt-[4px] text-[12px]">
                    <span className="text-[#7c7c7c]">Created:&nbsp; {fmt(w.createdAt, { month: 'short', day: 'numeric', year: 'numeric' }).replace(',', '')}</span>
                    <Link href={`/destinations/wallets/${w.id}`} className="flex min-h-[44px] items-center gap-[6px] font-medium text-black">
                      View wallet <Image src="/figma/arrow-right.svg" alt="" width={14} height={14} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          {data.length > 1 && (
            <div className="mt-[12px] flex justify-center gap-[2px]" aria-hidden>
              {data.map((w, k) => (
                <span key={w.id} className={clsx('h-[4px] rounded-full', k === slide ? 'w-[30px] bg-black' : 'w-[10px] bg-[#e4e4e4]')} />
              ))}
            </div>
          )}
        </>
      ) : (
        <p className="px-[24px] pt-[32px] text-center text-[14px] text-[#555653]">No wallets yet. Create one for a goal and point a split rule at it.</p>
      )}
      <div className="flex justify-center pt-[24px]">
        <button onClick={onCreate} className={blue}>
          <Image src="/figma/plus-16.svg" alt="" width={16} height={16} /> Create Wallet
        </button>
      </div>
      <div className="flex items-center justify-between px-[16px] pb-[12px] pt-[28px]">
        <h2 className="text-[16px] font-medium text-[#171918]">Recent Activity</h2>
        <Link href="/transactions" className="flex min-h-[44px] items-center text-[16px] text-[#33a7f5]">
          See all
        </Link>
      </div>
      <div className="mx-[16px] overflow-hidden rounded-[16px] bg-white">
        {!act ? <div className="skeleton h-[200px]" aria-busy /> : act.items.length ? <MonthGroups items={act.items} /> : <EmptyHistory text="No wallet activity yet" />}
      </div>
    </>
  );
}

function Beneficiaries({ onAdd }: { onAdd: () => void }) {
  const { data, error, mutate } = useSWR<Beneficiary[]>('/beneficiaries', fetcher);
  const { data: rules } = useSWR<{ destinationId: string; status: string }[]>('/rules', fetcher);
  const { data: dash } = useSWR<{ nextSalaryDate: string | null }>('/dashboard', fetcher);
  if (error) return <Retry msg={errorMessage(error)} retry={() => mutate()} />;
  if (!data) return <div className="skeleton mx-[16px] mt-[20px] h-[300px] rounded-[12px]" aria-busy />;
  const next = dash?.nextSalaryDate ? fmt(dash.nextSalaryDate, { month: 'short', day: 'numeric' }) : null;
  return (
    <>
      {data.length ? (
        <ul className="flex flex-col gap-[12px] px-[16px] pt-[20px]">
          {data.map((b) => {
            const on = !!rules?.some((r) => r.destinationId === b.id && r.status === 'ACTIVE');
            return (
              <li key={b.id}>
                <Link href={`/destinations/beneficiaries/${b.id}`} className="flex h-[78px] items-center gap-[8px] rounded-[12px] bg-white px-[10px]">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] text-[#171918]">{b.name}</span>
                    <span className="block truncate text-[12px] text-[#7c7c7c]">{b.bankName}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-[4px]">
                    <span className={clsx('text-[14px] font-medium', on ? 'text-[#c65948]' : 'text-[#7c7c7c]')}>{on ? 'Next Split' : 'No active rule'}</span>
                    {on && next && <span className="rounded-[20px] bg-[#eef5f0] px-[6px] py-[2px] text-[12px] text-[#589e67]">{next}</span>}
                  </span>
                  <Image src="/figma/chev-right-18.svg" alt="" width={18} height={18} className="opacity-40" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyHistory text="No Beneficiary Yet" />
      )}
      <div className="flex justify-center pt-[32px]">
        <button onClick={onAdd} className={blue}>
          <Image src="/figma/plus-16.svg" alt="" width={16} height={16} /> Add Beneficiary
        </button>
      </div>
    </>
  );
}

function Retry({ msg, retry }: { msg: string; retry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-[8px] px-[16px] py-[60px] text-center text-[14px]">
      <p>{msg}</p>
      <button onClick={retry} className="h-[44px] rounded-[12px] border border-[#e4e4e4] bg-white px-[16px]">
        Try again
      </button>
    </div>
  );
}
