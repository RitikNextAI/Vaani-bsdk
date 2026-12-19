import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { PublicRuntimeConfig } from "../types/vaani";

let cachedClient: SupabaseClient | null = null;
let cachedConfig: PublicRuntimeConfig | null = null;

export async function fetchPublicConfig(): Promise<PublicRuntimeConfig> {
  if (cachedConfig) return cachedConfig;
  const res = await fetch("/api/config/public");
  if (!res.ok) {
    throw new Error("Unable to load server configuration.");
  }
  cachedConfig = (await res.json()) as PublicRuntimeConfig;
  return cachedConfig;
}

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  if (cachedClient) return cachedClient;
  const config = await fetchPublicConfig();
  if (!config.supabaseConfigured || !config.supabaseUrl || !config.supabaseAnonKey) {
    return null;
  }
  cachedClient = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return cachedClient;
}
