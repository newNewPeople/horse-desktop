/**
 * @deprecated Local mode uses Drizzle + DATABASE_URL.
 * This module remains only to surface a clear error if anything still imports it.
 */
export function getSupabaseClient(_token?: string): never {
  throw new Error(
    "Supabase client is disabled. Configure DATABASE_URL and use Drizzle APIs instead."
  );
}
