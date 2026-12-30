import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const allowedOrigin = Deno.env.get("MEDTRACK_ALLOWED_ORIGIN") ?? "";
const bucket = "medication-note-attachments";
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

// List every page in one folder. A hard ceiling prevents an unexpectedly large
// account from causing an unbounded function run; on failure, account deletion stops.
async function listAll(
  admin: ReturnType<typeof createClient>,
  folder: string,
) {
  const entries: Array<{ name: string; id?: string | null; metadata?: unknown }> = [];
  const pageSize = 500;
  for (let offset = 0; offset < 10000; offset += pageSize) {
    const { data, error } = await admin.storage.from(bucket).list(folder, {
      limit: pageSize,
      offset,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) throw new Error(`Could not list private attachments: ${error.message}`);
    const page = data ?? [];
    entries.push(...page);
    if (page.length < pageSize) return entries;
  }
  throw new Error("Attachment listing exceeded the safety limit; account deletion was stopped.");
}

async function removeUserAttachments(
  admin: ReturnType<typeof createClient>,
  userId: string,
) {
  // Each user's objects are stored as user UUID / medication UUID / file.
  // List the user's top-level folder, then remove files from each medication folder.
  const medicationFolders = await listAll(admin, userId);
  const paths: string[] = [];
  for (const entry of medicationFolders) {
    // Supabase Storage represents folders as entries with a null id.
    if (entry.id !== null) continue;
    const folder = `${userId}/${entry.name}`;
    const files = await listAll(admin, folder);
    for (const file of files) {
      if (file.id !== null) paths.push(`${folder}/${file.name}`);
    }
  }

  // Storage deletion is not part of the PostgreSQL transaction. Use batches and
  // stop on the first error; the user's DB/Auth records remain for support/retry.
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
    if (error) throw new Error(`Could not remove private attachment objects: ${error.message}`);
  }
  return paths.length;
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

  let attachmentCount = 0;
  try {
    attachmentCount = await removeUserAttachments(admin, userData.user.id);
  } catch (error) {
    console.error("Private Storage cleanup failed:", error instanceof Error ? error.message : error);
    return respond({
      error: "Private attachment cleanup failed. App data and Auth account were left in place; review function logs and retry.",
      stage: "storage_cleanup",
    }, 500);
  }

  // This SQL function also removes attachment metadata in the same transaction
  // as the other app tables. Storage object deletion above is a separate service.
  const { error: cleanupError } = await admin.rpc("delete_medtrack_user_data", {
    target_user_id: userData.user.id,
  });
  if (cleanupError) {
    console.error("Transactional data cleanup failed after Storage cleanup:", cleanupError.message);
    return respond({
      error: "Private files were removed, but app data cleanup failed. The account remains; review function logs before retrying.",
      stage: "data_cleanup",
      attachment_objects_deleted: attachmentCount,
    }, 500);
  }

  // Supabase Auth Admin is a separate service; this step is not part of the SQL transaction.
  const { error: authError } = await admin.auth.admin.deleteUser(userData.user.id);
  if (authError) {
    console.error("Auth deletion failed after app data cleanup:", authError.message);
    return respond({
      error: "App data and private files were deleted, but Auth account deletion failed. Contact support; the account may still exist.",
      stage: "auth_deletion",
      app_data_deleted: true,
      attachment_objects_deleted: attachmentCount,
    }, 500);
  }
  return respond({ deleted: true, attachment_objects_deleted: attachmentCount });
});
