import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-medtrack-cron-secret",
};

function localDateAndTime(timeZone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(now);
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}:00`
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const cronSecret = Deno.env.get("REMINDER_CRON_SECRET");
  const suppliedSecret = req.headers.get("x-medtrack-cron-secret");
  if (!cronSecret || !suppliedSecret || suppliedSecret !== cronSecret) {
    return new Response("Unauthorized", { status: 401 });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  const fromEmail = Deno.env.get("REMINDER_FROM_EMAIL");
  if (!supabaseUrl || !serviceRoleKey || !resendKey || !fromEmail) {
    return new Response("Server configuration incomplete", { status: 500 });
  }

  const db = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const { data: reminders, error } = await db
    .from("medication_reminders")
    .select("id,user_id,reminder_time,timezone,last_sent_on")
    .eq("enabled", true)
    .limit(500);

  if (error) return new Response("Unable to read reminder schedules", { status: 500 });

  let sent = 0;
  let failed = 0;
  for (const reminder of reminders ?? []) {
    let local;
    try {
      local = localDateAndTime(reminder.timezone, new Date());
    } catch {
      failed++;
      continue;
    }
    const scheduledMinute = local.time.slice(0, 5);
    const reminderMinute = String(reminder.reminder_time).slice(0, 5);
    if (scheduledMinute !== reminderMinute || reminder.last_sent_on === local.date) continue;

    const { data: userData, error: userError } = await db.auth.admin.getUserById(reminder.user_id);
    const email = userData?.user?.email;
    if (userError || !email) { failed++; continue; }

    // Keep the email generic: no medication names, doses, or condition details.
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${resendKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        subject: "Your MedTrack reminder",
        text: "You have a scheduled reminder in MedTrack. Sign in to review your personal schedule. This email is a convenience only and may be delayed or fail; follow your prescription label and care team's instructions.",
        html: "<p>You have a scheduled reminder in MedTrack.</p><p>Sign in to review your personal schedule. This email is a convenience only and may be delayed or fail; follow your prescription label and care team's instructions.</p>"
      })
    });

    if (!emailResponse.ok) { failed++; continue; }

    const { error: updateError } = await db.from("medication_reminders")
      .update({ last_sent_on: local.date })
      .eq("id", reminder.id);
    if (updateError) failed++;
    else sent++;
  }

  return new Response(JSON.stringify({ processed: reminders?.length ?? 0, sent, failed }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
    status: 200
  });
});
