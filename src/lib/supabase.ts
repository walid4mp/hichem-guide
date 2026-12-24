import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

/** Null when no project is configured: the app then offers a local demo instead of accounts. */
export const supabase = url && key ? createClient(url, key) : null;
