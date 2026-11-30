import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./databaseTypes";
import { COMMUNITY_ENABLED } from "../config";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const canCreateBrowserSupabaseClient = typeof WebSocket !== "undefined";

// Olden Era Studio: the community catalog is off unless explicitly enabled (see src/config.ts).
export const isSupabaseConfigured = COMMUNITY_ENABLED && Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient<Database> | null = isSupabaseConfigured
  ? (canCreateBrowserSupabaseClient ? createClient<Database>(supabaseUrl!, supabaseAnonKey!) : null)
  : null;

export function requireSupabaseClient(client: SupabaseClient<Database> | null = supabase): SupabaseClient<Database> {
  if (!client) {
    throw new Error("Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  }

  return client;
}
