import { createApp } from './app';
import { loadEnv } from './config/env';
import { createSupabaseClients } from './lib/supabase';
import { SupabaseDataStore } from './repositories/supabaseDataStore';

const env = loadEnv();
const { supabaseAdmin } = createSupabaseClients(env);
const store = new SupabaseDataStore(supabaseAdmin);

const app = createApp({ env, store });

const isServerlessRuntime = Boolean(
  process.env.VERCEL ||
    process.env.VERCEL_ENV ||
    process.env.NOW_REGION ||
    process.env.AWS_LAMBDA_FUNCTION_NAME
);

if (!isServerlessRuntime) {
  app.listen(env.PORT, () => {
    console.log(`[QueueLess API] Listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });
}

export default app;
