import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// ============================================================================
// KONFIGURASI SUPABASE (GRATIS TANPA KARTU KREDIT — SAMA SEPERTI INSTA-LITE)
// 1. Buat project gratis di https://supabase.com
// 2. Jalankan file backend/supabase_schema.sql di SQL Editor -> Run
// 3. Tempel Project URL dan anon/publishable key di bawah (atau lewat Form Setup di web):
// ============================================================================
export const SUPABASE_CONFIG = {
  url: "",
  anonKey: "",
  storageBucket: "parfum-media"
};

const STORAGE_KEY = "parfum_pos_supabase_cfg";

export function getResolvedConfig() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    saved = {};
  }
  const url = (SUPABASE_CONFIG.url || saved.url || "").trim().replace(/\/+$/, "");
  const anonKey = (SUPABASE_CONFIG.anonKey || saved.anonKey || "").trim();
  return {
    url,
    anonKey,
    storageBucket: SUPABASE_CONFIG.storageBucket || "parfum-media"
  };
}

export function saveLocalSupabaseConfig(url, anonKey) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      url: String(url || "").trim().replace(/\/+$/, ""),
      anonKey: String(anonKey || "").trim()
    })
  );
}

export function clearLocalSupabaseConfig() {
  localStorage.removeItem(STORAGE_KEY);
}

export function hasSupabaseConfig() {
  const cfg = getResolvedConfig();
  return cfg.url.startsWith("https://") && cfg.anonKey.length > 20;
}

export const supabase = hasSupabaseConfig()
  ? createClient(getResolvedConfig().url, getResolvedConfig().anonKey)
  : null;
