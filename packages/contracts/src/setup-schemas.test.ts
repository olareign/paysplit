import { describe, expect, it } from 'vitest';
import { profileSchema, walletSchema } from './schemas';

describe('setup checklist fields', () => {
  it('accepts employer and monthly salary on the profile', () => {
    const r = profileSchema.parse({ employerName: '  Talent Nation ', monthlySalaryKobo: 85_000_000, expectedSalaryDay: 28 });
    expect(r).toMatchObject({ employerName: 'Talent Nation', monthlySalaryKobo: 85_000_000, expectedSalaryDay: 28 });
  });
  it('lets both be cleared with null', () => {
    expect(profileSchema.parse({ employerName: null, monthlySalaryKobo: null })).toEqual({ employerName: null, monthlySalaryKobo: null });
  });
  it.each([0, -5, 1.5])('rejects a monthly salary of %s kobo', (v) => {
    expect(profileSchema.safeParse({ monthlySalaryKobo: v }).success).toBe(false);
  });
  it('rejects a one-letter employer', () => {
    expect(profileSchema.safeParse({ employerName: 'X' }).success).toBe(false);
  });
  it('accepts a known wallet colour and rejects others', () => {
    expect(walletSchema.parse({ name: 'Rent', category: 'RENT', color: 'GREEN' }).color).toBe('GREEN');
    expect(walletSchema.safeParse({ name: 'Rent', category: 'RENT', color: 'PINK' }).success).toBe(false);
  });
  it('keeps colour optional', () => {
    expect(walletSchema.parse({ name: 'Rent', category: 'RENT' }).color).toBeUndefined();
  });
});
