import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { Client } from 'pg';

const rootEnvPath = path.resolve(__dirname, '../../../.env');
if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

function parsePgConnectionConfig(rawUrl: string) {
  // Handle unescaped '@' inside password by splitting on the LAST '@' after '://'
  const schemeEnd = rawUrl.indexOf('://');
  if (schemeEnd === -1) {
    throw new Error('Invalid DATABASE_URL: missing protocol (postgresql://)');
  }
  const rest = rawUrl.slice(schemeEnd + 3);
  const lastAt = rest.lastIndexOf('@');
  if (lastAt === -1) {
    return { connectionString: rawUrl };
  }

  const credentials = rest.slice(0, lastAt);
  const hostPart = rest.slice(lastAt + 1);
  const firstColon = credentials.indexOf(':');
  const user = firstColon === -1 ? credentials : credentials.slice(0, firstColon);
  const rawPassword = firstColon === -1 ? '' : credentials.slice(firstColon + 1);
  let password = rawPassword;
  try {
    password = decodeURIComponent(rawPassword);
  } catch {
    password = rawPassword;
  }

  const slashIdx = hostPart.indexOf('/');
  const hostPort = slashIdx === -1 ? hostPart : hostPart.slice(0, slashIdx);
  const dbAndQuery = slashIdx === -1 ? 'postgres' : hostPart.slice(slashIdx + 1);
  const database = dbAndQuery.split('?')[0] || 'postgres';

  const portColon = hostPort.lastIndexOf(':');
  const host = portColon === -1 ? hostPort : hostPort.slice(0, portColon);
  const port = portColon === -1 ? 5432 : Number(hostPort.slice(portColon + 1));

  return {
    host,
    port: Number.isNaN(port) ? 5432 : port,
    user: decodeURIComponent(user),
    password,
    database,
    ssl: { rejectUnauthorized: false },
  };
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || databaseUrl.includes('YOUR_DB_PASSWORD')) {
    throw new Error('DATABASE_URL is missing or still uses placeholder in root .env');
  }

  const migrationsDir = path.resolve(__dirname, '../../../supabase/migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  if (files.length === 0) {
    throw new Error(`No .sql migration files found in ${migrationsDir}`);
  }

  const config = parsePgConnectionConfig(databaseUrl);
  const client = new Client(config);

  console.log(`Connecting to PostgreSQL host=${'host' in config ? config.host : 'uri'}...`);
  await client.connect();

  try {
    for (const file of files) {
      const fullPath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(fullPath, 'utf8');
      console.log(`Applying migration: ${file}...`);
      await client.query(sql);
      console.log(`Applied ${file} successfully.`);
    }

    const { rows: tables } = await client.query<{ tablename: string }>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;`
    );
    const { rows: rpcs } = await client.query<{ proname: string }>(
      `SELECT proname FROM pg_proc p
       JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public'
         AND p.proname IN ('create_appointment_atomic', 'reschedule_appointment_atomic', 'transition_appointment_status_atomic')
       ORDER BY proname;`
    );

    console.log('Public tables verified:', tables.map((t) => t.tablename).join(', '));
    console.log('Atomic RPCs verified:', rpcs.map((r) => r.proname).join(', '));
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Schema push failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
