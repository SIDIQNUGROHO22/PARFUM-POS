import { supabase } from "./supabaseClient.js";

function requireClient() {
  if (!supabase) throw new Error("Konfigurasi Supabase belum diisi.");
  return supabase;
}

export async function signIn(email, password) {
  const client = requireClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signUp({ email, password, fullName, username }) {
  const client = requireClient();
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        username: username
      }
    }
  });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const client = requireClient();
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

export async function getCurrentSessionProfile() {
  if (!supabase) return null;
  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr || !sessionData?.session?.user) return null;

  const client = requireClient();
  const user = sessionData.session.user;
  let { data: profile, error: profErr } = await client
    .from("pos_profiles")
    .select("*, store:stores(id, code, name, address, phone)")
    .eq("id", user.id)
    .maybeSingle();

  if (profErr) throw profErr;

  if (!profile) {
    const { error: ensureErr } = await client.rpc("ensure_pos_profile");
    if (ensureErr) throw ensureErr;
    const retry = await client
      .from("pos_profiles")
      .select("*, store:stores(id, code, name, address, phone)")
      .eq("id", user.id)
      .single();
    if (retry.error) throw retry.error;
    profile = retry.data;
  }

  if (profile.status !== "ACTIVE") {
    await supabase.auth.signOut();
    throw new Error("Akun Anda berstatus nonaktif. Hubungi Owner/Admin.");
  }
  return profile;
}

export async function listProfiles() {
  const client = requireClient();
  const { data, error } = await client
    .from("pos_profiles")
    .select("*, store:stores(id, code, name)")
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data || [];
}

export async function updateProfileAccess(profileId, { role, store_id, status }) {
  const client = requireClient();
  const { data, error } = await client
    .from("pos_profiles")
    .update({
      role,
      store_id: store_id ? Number(store_id) : null,
      status,
      updated_at: new Date().toISOString()
    })
    .eq("id", profileId)
    .select()
    .single();
  if (error) throw error;
  return data;
}
