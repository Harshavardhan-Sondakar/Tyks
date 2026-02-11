import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { getApiUrl } from "./query-client";

let supabaseInstance: SupabaseClient | null = null;
let initPromise: Promise<SupabaseClient> | null = null;

async function fetchConfig(): Promise<{ url: string; anonKey: string }> {
  const apiUrl = getApiUrl();
  const response = await fetch(`${apiUrl}/api/config/supabase`);
  if (!response.ok) {
    throw new Error("Failed to fetch Supabase config");
  }
  return response.json();
}

export async function initSupabase(): Promise<SupabaseClient> {
  if (supabaseInstance) {
    return supabaseInstance;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const config = await fetchConfig();
    supabaseInstance = createClient(config.url, config.anonKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
    return supabaseInstance;
  })();

  return initPromise;
}

export function getSupabase(): SupabaseClient | null {
  return supabaseInstance;
}
