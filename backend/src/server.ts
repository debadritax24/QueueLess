import { createApp } from './app';
import { loadEnv } from './config/env';
import { createSupabaseClients } from './lib/supabase';
import { SupabaseDataStore } from './repositories/supabaseDataStore';

const env = loadEnv();
const { supabaseAdmin } = createSupabaseClients(env);
const store = new SupabaseDataStore(supabaseAdmin);

const app = createApp({ env, store });

if (!process.env.VERCEL) {
  app.listen(env.PORT, () => {
    console.log(`[QueueLess API] Listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });
}

export default app;
