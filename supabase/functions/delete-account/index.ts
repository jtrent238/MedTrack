import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigin = Deno.env.get("MEDTRACK_ALLOWED_ORIGIN") ?? "";
const corsHeaders = {
  "Access-Control-Allow-Origin": allowedOrigin,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function respond(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  if (req.method === "OPTIONS") {
    return origin && origin === allowedOrigin
      ? new Response("ok", { headers: corsHeaders })
      : new Response("Origin not allowed", { status: 403 });
  }
  if (req.method !== "POST") return respond({ error: "Method not allowed" }, 405);
  if (!allowedOrigin || origin !== allowedOrigin) return respond({ error: "Origin not allowed" }, 403);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return respond({ error: "Missing bearer token" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anonKey || !serviceKey) {
    console.error("Account deletion configuration is incomplete.");
    return respond({ error: "Account deletion is not configured." }, 500);
  }

  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return respond({ error: "Invalid or expired session" }, 401);

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // One RPC call means all known app-table deletes commit or roll back together.
  const { error: cleanupError } = await admin.rpc("delete_medtrack_user_data", {
    target_user_id: userData.user.id,
  });
  if (cleanupError) {
    console.error("Transactional data cleanup failed:", cleanupError.message);
    return respond({ error: "App data cleanup failed; review function logs before retrying.", stage: "data_cleanup" }, 500);
  }

  // Supabase Auth Admin is a separate service; this step is not part of the SQL transaction.
  const { error: authError } = await admin.auth.admin.deleteUser(userData.user.id);
  if (authError) {
    console.error("Auth deletion failed after app data cleanup:", authError.message);
    return respond({
      error: "App data was deleted, but Auth account deletion failed. Contact support; the account may still exist.",
      stage: "auth_deletion",
      app_data_deleted: true,
    }, 500);
  }
  return respond({ deleted: true });
});
