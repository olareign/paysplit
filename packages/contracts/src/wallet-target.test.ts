import { describe, expect, it } from 'vitest';
import { walletTargetKobo } from './money';
import { walletSchema } from './schemas';

const base = { name: 'Mom', category: 'EDUCATION' as const, color: 'GREEN' as const };

describe('wallet target', () => {
  it('"No Targeted Amount" ticked gives no target and the wallet is valid, even with text left in the box', () => {
    expect(walletTargetKobo(true, '')).toBeNull();
    expect(walletTargetKobo(true, '1,500,000')).toBeNull();
    expect(walletSchema.safeParse({ ...base, targetKobo: walletTargetKobo(true, '') }).success).toBe(true);
  });

  it('a blank box with the tick off also means no target', () => {
    expect(walletTargetKobo(false, '   ')).toBeNull();
  });

  it('a typed amount becomes kobo', () => {
    expect(walletTargetKobo(false, '1,500,000')).toBe(150_000_000);
    expect(walletTargetKobo(false, '₦2,500.50')).toBe(250_050);
  });

  it('an unreadable amount is refused in plain words, not "expected number, received NaN"', () => {
    const r = walletSchema.safeParse({ ...base, targetKobo: walletTargetKobo(false, '1.2.3') });
    expect(r.success).toBe(false);
    expect(r.error!.issues[0]!.message).toBe('Enter the target in naira, for example 1,500,000, or tick No Targeted Amount.');
  });

  it('a zero target is refused with its own message', () => {
    const r = walletSchema.safeParse({ ...base, targetKobo: walletTargetKobo(false, '0') });
    expect(r.error!.issues[0]!.message).toBe('The target must be more than ₦0.');
  });
});
