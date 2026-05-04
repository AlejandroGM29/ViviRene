let supabaseClient = null;

if (APP_CONFIG.DATA_MODE === "supabase") {
  if (!APP_CONFIG.SUPABASE_URL || !APP_CONFIG.SUPABASE_ANON_KEY) {
    throw new Error("Falta SUPABASE_URL o SUPABASE_ANON_KEY en config.js");
  }

  supabaseClient = window.supabase.createClient(
    APP_CONFIG.SUPABASE_URL,
    APP_CONFIG.SUPABASE_ANON_KEY
  );
}