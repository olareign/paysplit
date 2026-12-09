import 'reflect-metadata';
import { hash } from '@node-rs/argon2';
import { DataSource } from 'typeorm';
import { loadEnv } from '../config/env';
import { dataSourceOptions } from '../database/data-source';
import { User } from '../entities';

/** Creates or updates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD. Admins cannot self-register. */
async function main() {
  const env = loadEnv();
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters)');
  const ds = await new DataSource(dataSourceOptions(env.DATABASE_URL, env.DATABASE_SSL)).initialize();
  const repo = ds.getRepository(User);
  const passwordHash = await hash(env.ADMIN_PASSWORD, { memoryCost: 19_456, timeCost: 2, parallelism: 1 });
  const email = env.ADMIN_EMAIL.toLowerCase();
  const existing = await repo.findOneBy({ email });
  if (existing) await repo.update({ id: existing.id }, { passwordHash, role: 'ADMIN', emailVerifiedAt: existing.emailVerifiedAt ?? new Date() });
  else await repo.insert({ email, passwordHash, role: 'ADMIN', firstName: 'PaySplit', lastName: 'Admin', emailVerifiedAt: new Date(), kycStatus: 'NOT_STARTED' });
  console.log(`Admin ready: ${email.replace(/(^.).*(@.*$)/, '$1***$2')}`);
  await ds.destroy();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
