'use client';
import { changePasswordSchema } from '@paysplit/contracts';
import { UserAvatar } from '@/components/user-avatar';

import { useState } from 'react';
import { AdminTitle } from '@/components/admin-ui';
import { useToast } from '@/components/feedback';
import { SignOutDialog } from '@/components/sign-out-dialog';
import { PasswordInput } from '@/components/ui';
import { api } from '@/lib/api';
import { useMe } from '@/lib/session';
import { useForm } from '@/lib/use-form';

/** Board Admin Setting 6464:20118. Name, email and phone are read-only for admins; only the password changes here. */
const field = 'h-[60px] w-full rounded-[12px] border border-[#d0d5dd] bg-[#f9fafb] px-[14px] text-[16px] text-[#667085]';
const lbl = 'mb-[8px] block text-[14px] font-medium text-[#344054]';
const TZ = 'Africa/Lagos';

export default function AdminSettings() {
  const { me } = useMe();
  const toast = useToast();
  const f = useForm(changePasswordSchema);
  const [v, setV] = useState({ currentPassword: '', newPassword: '', again: '' });
  const [mismatch, setMismatch] = useState('');
  const created = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(me.memberSince));

  const [signingOut, setSigningOut] = useState(false);

  return (
    <div className="pb-[24px]">
      <AdminTitle title="Setting" crumbs={[{ label: 'Dashboard', href: '/admin' }, { label: 'Setting' }]} />
      <div className="mx-[8px] grid gap-[16px] rounded-[32px] border border-[#e4e4e4] bg-white p-[8px] md:mx-[20px] md:p-[16px] lg:grid-cols-[420px_1fr]">
        <div className="self-start rounded-[20px] p-[20px]" style={{ background: 'linear-gradient(180deg,#eaf6ff,rgba(234,246,255,0))' }}>
          <div className="flex items-center gap-[20px] border-b border-[#e4e4e4] pb-[24px]">
            <UserAvatar me={me} size={76} className="border-[3px] border-white shadow" />
            <div>
              <p className="text-[28px] text-[#171918]">{me.firstName} {me.lastName}</p>
              <p className="text-[14px] text-[#7c7c7c]">Admin</p>
            </div>
          </div>
          <p className="mt-[20px] flex justify-between gap-[12px] text-[14px] text-[#7c7c7c]">Account ID: <span className="truncate text-[16px] text-[#171918]">{me.email}</span></p>
          <p className="mt-[12px] flex justify-between text-[14px] text-[#7c7c7c]">Created: <span className="text-[16px] text-[#171918]">{created}</span></p>
          <button onClick={() => setSigningOut(true)} className="mt-[24px] h-[60px] w-full rounded-[12px] border border-[#33a7f5] text-[16px] text-[#33a7f5]">Sign Out</button>
        </div>
        <section className="flex flex-col gap-[10px] rounded-[24px] border border-[#e4e4e4] bg-[#f9f9f9] p-[8px]">
          <h2 className="px-[16px] pt-[12px] text-[18px] text-[#171918]">Personal details</h2>
          <div className="grid gap-[16px] rounded-[20px] border border-[#e4e4e4] bg-white p-[14px] md:grid-cols-2">
            <div><label className={lbl} htmlFor="a-first">First name</label><input id="a-first" readOnly className={field} value={me.firstName} placeholder="First name" /></div>
            <div><label className={lbl} htmlFor="a-last">Last name</label><input id="a-last" readOnly className={field} value={me.lastName} placeholder="Last name" /></div>
            <div><label className={lbl} htmlFor="a-email">Email address</label><input id="a-email" readOnly className={field} value={me.email} placeholder="Email" /></div>
            <div><label className={lbl} htmlFor="a-phone">Phone Number</label><input id="a-phone" readOnly className={field} value={me.phoneNumber ?? ''} placeholder="Not set" /></div>
          </div>
          <h2 className="px-[16px] pt-[12px] text-[18px] text-[#171918]">Security</h2>
          <form
            noValidate
            className="flex flex-col gap-[16px] rounded-[20px] border border-[#e4e4e4] bg-white p-[14px]"
            onSubmit={async (e) => {
              e.preventDefault();
              if (v.newPassword !== v.again) return setMismatch('The two new passwords do not match.');
              const ok = await f.submit({ currentPassword: v.currentPassword, newPassword: v.newPassword }, (d) => api('/auth/change-password', { method: 'POST', body: d }));
              if (ok !== undefined) {
                toast('ok', 'Password changed. Other devices were signed out.');
                setV({ currentPassword: '', newPassword: '', again: '' });
              }
            }}
          >
            <div>
              <p className="text-[16px] text-[#171918]">Password</p>
              <p className="text-[14px] text-[#7c7c7c]">Changing it signs out your other devices.</p>
            </div>
            {f.error && <p role="alert" className="rounded-[12px] border border-[#fda29b] bg-[#fef3f2] px-[14px] py-[10px] text-[14px] text-[#b42318]">{f.error}</p>}
            <PasswordInput label="Current Password" placeholder="Enter current password" autoComplete="current-password" value={v.currentPassword} onChange={(e) => setV({ ...v, currentPassword: e.target.value })} error={f.fieldErrors.currentPassword} />
            <div className="grid gap-[16px] md:grid-cols-2">
              <PasswordInput label="New Password" placeholder="Enter new password" autoComplete="new-password" value={v.newPassword} onChange={(e) => (setV({ ...v, newPassword: e.target.value }), setMismatch(''))} error={f.fieldErrors.newPassword} />
              <PasswordInput label="Confirm New Password" placeholder="Re-enter new password" autoComplete="new-password" value={v.again} onChange={(e) => (setV({ ...v, again: e.target.value }), setMismatch(''))} error={mismatch || undefined} />
            </div>
            <button type="submit" disabled={f.busy} className="h-[40px] self-start rounded-[10px] border border-[#33a7f5] px-[22px] text-[14px] text-[#33a7f5] disabled:opacity-60">{f.busy ? 'Saving…' : 'Change password'}</button>
          </form>
        </section>
      </div>
      {signingOut && <SignOutDialog onCancel={() => setSigningOut(false)} to="/admin/sign-in" what="the console" />}
    </div>
  );
}
