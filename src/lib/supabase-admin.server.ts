// External Supabase admin client (service role) — server only.
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

function build() {
  const url =
    process.env.EXTERNAL_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL;
  const key =
    process.env.EXTERNAL_SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase URL or service role key is not configured. " +
        "Set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your .env file.",
    );
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

let _client: ReturnType<typeof build> | undefined;
export const supabaseAdmin = new Proxy({} as ReturnType<typeof build>, {
  get(_, prop, receiver) {
    if (!_client) _client = build();
    return Reflect.get(_client, prop, receiver);
  },
});
