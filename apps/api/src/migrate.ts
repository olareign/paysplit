import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { loadEnv } from './config/env';
import { dataSourceOptions } from './database/data-source';

/** Runs pending forward-only migrations. Executed before the server starts on deploy. */
async function main() {
  const env = loadEnv();
  const ds = new DataSource(dataSourceOptions(env.DATABASE_URL, env.DATABASE_SSL));
  await ds.initialize();
  const ran = await ds.runMigrations();
  console.log(ran.length ? `Applied: ${ran.map((m) => m.name).join(', ')}` : 'No pending migrations');
  await ds.destroy();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
