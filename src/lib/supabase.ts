import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";
import type { Database } from "./database.types";

// "Keep me signed in" (the default): the session lives in localStorage and survives closing the
// browser; the access token refreshes itself, so you stay signed in until you sign out.
// Unticked: the session lives in sessionStorage and ends when the browser is closed.
const REMEMBER_KEY = "jt.keep-signed-in";

const safe = <T>(fn: () => T, fallback: T): T => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

export const getRemember = () => safe(() => localStorage.getItem(REMEMBER_KEY) !== "false", true);
export const setRemember = (v: boolean) =>
  safe(() => localStorage.setItem(REMEMBER_KEY, String(v)), undefined);

const authStorage = {
  getItem: (k: string) =>
    safe(() => localStorage.getItem(k) ?? sessionStorage.getItem(k), null as string | null),
  setItem: (k: string, v: string) =>
    safe(() => {
      if (getRemember()) {
        localStorage.setItem(k, v);
        sessionStorage.removeItem(k);
      } else {
        sessionStorage.setItem(k, v);
        localStorage.removeItem(k);
      }
    }, undefined),
  removeItem: (k: string) =>
    safe(() => {
      localStorage.removeItem(k);
      sessionStorage.removeItem(k);
    }, undefined),
};

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: authStorage,
  },
});
