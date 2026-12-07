import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });

  const authorization = req.headers.get("Authorization");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!authorization?.startsWith("Bearer ") || !supabaseUrl || !anonKey || !serviceRoleKey) {
    return new Response("Unauthorized or server configuration incomplete", { status: 401, headers: corsHeaders });
  }

  // Validate the caller's JWT with Supabase Auth before using the admin client.
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser();
  if (authError || !user) return new Response("Unauthorized", { status: 401, headers: corsHeaders });

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Remove known user-owned application rows before deleting the Auth identity.
  // Stop on any failure: do not delete the Auth account while app data remains.
  const steps = [
    () => admin.from("medication_logs").delete().eq("user_id", user.id),
    () => admin.from("medication_reminders").delete().eq("user_id", user.id),
    () => admin.from("medications").delete().eq("user_id", user.id),
    () => admin.from("profiles").delete().eq("id", user.id),
  ];
  for (const remove of steps) {
    const { error } = await remove();
    if (error) return new Response("Account data could not be fully removed. Contact support before retrying.", {
      status: 500, headers: corsHeaders,
    });
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) return new Response("Application data was removed, but the sign-in account could not be deleted. Contact support.", {
    status: 500, headers: corsHeaders,
  });

  return new Response(JSON.stringify({ deleted: true }), {
    status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
