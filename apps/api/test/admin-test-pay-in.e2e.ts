import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AuditLog, CollectionAccount, LedgerTransaction, ProviderEvent, SalaryPayment, SplitRun, User } from '../src/entities';
import { accountCode, LedgerService } from '../src/core/ledger.service';
import { AdminService } from '../src/modules/admin/admin.service';
import { EventsService } from '../src/modules/splits/events.service';
import { api, bootApp, chargeSuccess, createUser, type Harness, postWebhook, type TestUser } from './helpers/app';

/**
 * Admin test pay-in (FR-31) credits a user by id, so a demo works before Paystack has assigned the
 * user a dedicated account number. It must still go through the stored event, the split and the
 * ledger exactly like a bank credit, and stay refused in production and with live payment keys.
 */
let h: Harness;
let admin: TestUser;

beforeAll(async () => {
  h = await bootApp();
  admin = await createUser(h);
  await h.ds.getRepository(User).update({ id: admin.user.id }, { role: 'ADMIN' });
  admin.user.role = 'ADMIN';
}, 120_000);
afterAll(async () => {
  await h?.close();
});

const balance = (code: string) => h.app.get(LedgerService).balance(h.ds.manager, code);
const paymentsOf = (userId: string) => h.ds.getRepository(SalaryPayment).find({ where: { userId }, order: { createdAt: 'ASC' } });
const adminTestEvents = () => h.ds.getRepository(ProviderEvent).count({ where: { provider: 'admin-test' } });
const payIn = (body: object) => api(h, admin).post('/admin/test-pay-in', body);

/** A verified user whose salary account has not been assigned yet (no account number, no customer code). */
async function userWithoutAccount() {
  const u = await createUser(h);
  await h.ds.getRepository(CollectionAccount).delete({ userId: u.user.id });
  return u;
}

async function walletWithRule(u: TestUser, kobo: number) {
  const w = await api(h, u).post('/wallets', { name: 'Savings pot', category: 'SAVINGS' });
  expect(w.status, JSON.stringify(w.body)).toBe(201);
  const r = await api(h, u).post('/rules', { name: 'Save', destinationType: 'WALLET', destinationId: w.body.id, method: 'FIXED', value: kobo, priority: 1 });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  const a = await api(h, u).post(`/rules/${r.body.id}/activate`);
  expect(a.status, JSON.stringify(a.body)).toBe(200);
  return w.body.id as string;
}

describe('admin test pay-in by user id', () => {
  it('credits a user with no salary account through the same event, split and ledger pipeline', async () => {
    const u = await userWithoutAccount();
    const wallet = await walletWithRule(u, 150_000_00);

    const r = await payIn({ userId: u.user.id, amountKobo: 500_000_00, narration: 'Acme Ltd December salary' });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.eventId).toBeTruthy();

    const evt = await h.ds.getRepository(ProviderEvent).findOneByOrFail({ id: r.body.eventId });
    expect(evt.provider).toBe('admin-test');
    expect(evt.type).toBe('collection.received');
    expect(evt.processedAt).not.toBeNull();
    expect(evt.error).toBeNull();

    const payments = await paymentsOf(u.user.id);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ source: 'ADMIN_TEST', amountKobo: 500_000_00, senderName: 'Acme Ltd December salary', providerEventId: evt.id });

    const tx = await h.ds.getRepository(LedgerTransaction).findOneByOrFail({ salaryPaymentId: payments[0]!.id });
    expect(tx).toMatchObject({ kind: 'PAY_IN', amountKobo: 500_000_00, memo: 'Test pay-in started by an admin' });

    const runs = await h.ds.getRepository(SplitRun).find({ where: { salaryPaymentId: payments[0]!.id } });
    expect(runs).toHaveLength(1);
    expect(runs[0]!.allocatedKobo).toBe(150_000_00);
    expect(await balance(accountCode.wallet(u.user.id, wallet))).toBe(150_000_00);
    expect(await balance(accountCode.salary(u.user.id))).toBe(350_000_00);

    const audit = await h.ds.getRepository(AuditLog).findOneByOrFail({ action: 'admin.test_pay_in', userId: u.user.id });
    expect(audit.actorId).toBe(admin.user.id);
  });

  it('processing the same stored event again books nothing more (one payment, one split run)', async () => {
    const u = await userWithoutAccount();
    await walletWithRule(u, 10_000);
    const r = await payIn({ userId: u.user.id, amountKobo: 50_000 });
    expect(r.status, JSON.stringify(r.body)).toBe(200);

    const events = h.app.get(EventsService);
    await Promise.all([events.process(r.body.eventId), events.process(r.body.eventId), events.process(r.body.eventId)]);

    const payments = await paymentsOf(u.user.id);
    expect(payments).toHaveLength(1);
    expect(await h.ds.getRepository(SplitRun).count({ where: { salaryPaymentId: payments[0]!.id } })).toBe(1);
    expect(await h.ds.getRepository(LedgerTransaction).count({ where: { userId: u.user.id, kind: 'PAY_IN' } })).toBe(1);
  });

  it('a user who already has a salary account is credited by id too', async () => {
    const u = await createUser(h);
    const r = await payIn({ userId: u.user.id, amountKobo: 70_000 });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const payments = await paymentsOf(u.user.id);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ source: 'ADMIN_TEST', amountKobo: 70_000, senderName: 'Test employer (admin pay-in)' });
    expect(await balance(accountCode.salary(u.user.id))).toBe(70_000);
  });

  it('an unknown user id, or an admin id, is refused with 404 and stores no event', async () => {
    const before = await adminTestEvents();
    const unknown = await payIn({ userId: randomUUID(), amountKobo: 50_000 });
    expect(unknown.status).toBe(404);
    const notAUser = await payIn({ userId: admin.user.id, amountKobo: 50_000 });
    expect(notAUser.status).toBe(404);
    expect(await adminTestEvents()).toBe(before);
  });

  it('bad input is refused with 422', async () => {
    const u = await userWithoutAccount();
    expect((await payIn({ userId: 'not-a-uuid', amountKobo: 50_000 })).status).toBe(422);
    expect((await payIn({ userId: u.user.id, amountKobo: 0 })).status).toBe(422);
    expect((await payIn({ userId: u.user.id, amountKobo: -100 })).status).toBe(422);
    expect(await paymentsOf(u.user.id)).toHaveLength(0);
  });

  it('a non-admin cannot use it', async () => {
    const u = await userWithoutAccount();
    const r = await api(h, u).post('/admin/test-pay-in', { userId: u.user.id, amountKobo: 50_000 });
    expect(r.status).toBe(404);
    expect(await paymentsOf(u.user.id)).toHaveLength(0);
  });
});

describe('admin test pay-in stays off where it could mint real money', () => {
  it('refused in production mode (HTTP), nothing stored or credited', async () => {
    const u = await userWithoutAccount();
    const before = await adminTestEvents();
    const saved = h.env.APP_ENV;
    try {
      (h.env as { APP_ENV: string }).APP_ENV = 'production';
      const r = await payIn({ userId: u.user.id, amountKobo: 50_000 });
      expect(r.status).toBe(403);
      expect(r.body.code).toBe('NOT_ALLOWED');
    } finally {
      (h.env as { APP_ENV: string }).APP_ENV = saved;
    }
    expect(await adminTestEvents()).toBe(before);
    expect(await paymentsOf(u.user.id)).toHaveLength(0);
  });

  it('refused while live Paystack keys are configured (HTTP), nothing stored or credited', async () => {
    const u = await userWithoutAccount();
    const before = await adminTestEvents();
    const saved = h.env.PAYSTACK_SECRET_KEY;
    try {
      (h.env as { PAYSTACK_SECRET_KEY?: string }).PAYSTACK_SECRET_KEY = 'sk_live_not_a_real_key';
      const r = await payIn({ userId: u.user.id, amountKobo: 50_000 });
      expect(r.status).toBe(403);
      expect(r.body.code).toBe('NOT_ALLOWED');
    } finally {
      (h.env as { PAYSTACK_SECRET_KEY?: string }).PAYSTACK_SECRET_KEY = saved;
    }
    expect(await adminTestEvents()).toBe(before);
    expect(await paymentsOf(u.user.id)).toHaveLength(0);
  });

  it('the service itself refuses production and live keys, before any lookup', async () => {
    const svc = h.app.get(AdminService);
    const u = await userWithoutAccount();
    await expect(svc.testPayIn(admin.user, { userId: u.user.id, amountKobo: 50_000 }, 'production', null, false)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
    await expect(svc.testPayIn(admin.user, { userId: u.user.id, amountKobo: 50_000 }, 'staging', null, true)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
    // Production refuses even for an id that does not exist: the mode check comes first.
    await expect(svc.testPayIn(admin.user, { userId: randomUUID(), amountKobo: 50_000 }, 'production', null, false)).rejects.toMatchObject({ code: 'NOT_ALLOWED' });
    expect(await paymentsOf(u.user.id)).toHaveLength(0);
  });
});

describe('bank credits still match by account', () => {
  it('a signed Paystack credit is matched to the user by their account customer code', async () => {
    const u = await createUser(h);
    const r = await postWebhook(h, chargeSuccess(u.customerCode, 120_000));
    expect(r.status).toBe(200);
    const payments = await paymentsOf(u.user.id);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ source: 'PROVIDER', amountKobo: 120_000 });
  });

  it('a signed webhook cannot pick a user by id: a userId in its payload is ignored', async () => {
    const victim = await userWithoutAccount();
    const raw = JSON.parse(chargeSuccess('CUS_nobody_has_this', 90_000));
    raw.userId = victim.user.id;
    raw.data.userId = victim.user.id;
    const r = await postWebhook(h, JSON.stringify(raw));
    expect(r.status).toBe(200);
    expect(await paymentsOf(victim.user.id)).toHaveLength(0);
    const evt = await h.ds.getRepository(ProviderEvent).findOneByOrFail({ provider: 'paystack', eventKey: `charge:${raw.data.id}` });
    expect(evt.error).toBe('No collection account for customer CUS_nobody_has_this');
  });

  it('an admin test event stored before this change (customer code, no user id) still books', async () => {
    const u = await createUser(h);
    const key = `admin-test:${randomUUID()}`;
    await h.app.get(EventsService).store('admin-test', key, 'collection.received', {
      type: 'collection.received',
      eventKey: key,
      customerRef: u.customerCode,
      amountKobo: 40_000,
      senderName: 'Older test pay-in',
      occurredAt: new Date().toISOString(),
    });
    const payments = await paymentsOf(u.user.id);
    expect(payments).toHaveLength(1);
    expect(payments[0]).toMatchObject({ source: 'ADMIN_TEST', amountKobo: 40_000 });
  });

  it('an admin test event naming a user that does not exist books nothing and records why', async () => {
    const key = `admin-test:${randomUUID()}`;
    const ghost = randomUUID();
    const id = await h.app.get(EventsService).store('admin-test', key, 'collection.received', {
      type: 'collection.received',
      eventKey: key,
      userId: ghost,
      amountKobo: 40_000,
      senderName: null,
      occurredAt: new Date().toISOString(),
    });
    const evt = await h.ds.getRepository(ProviderEvent).findOneByOrFail({ id });
    expect(evt.processedAt).not.toBeNull();
    expect(evt.error).toBe(`No user ${ghost}`);
    expect(await paymentsOf(ghost)).toHaveLength(0);
  });
});
