/**
 * Olden Era Studio feature flags.
 *
 * The community catalog (browse / share / sign-in) depends on the original project's Supabase backend.
 * It is disabled by default so the studio runs fully offline without credentials. To turn it back on,
 * set VITE_ENABLE_COMMUNITY=true together with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
 */
export const COMMUNITY_ENABLED: boolean = import.meta.env.VITE_ENABLE_COMMUNITY === "true";
