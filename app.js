import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const config = window.MEDTRACK_CONFIG || {};
const configured = config.supabaseUrl?.startsWith("https://") &&
  config.supabasePublishableKey && !config.supabasePublishableKey.includes("PASTE_YOUR");
const $ = (id) => document.getElementById(id);
const setupWarning = $("setup-warning"), authPanel = $("auth-panel"), appPanel = $("app-panel"), accountArea = $("account-area");
let supabase = null, mode = "login", currentUser = null;
let calendarMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let calendarLogs = [], calendarMeds = [], selectedDate = null;

function message(id, text, error = false) {
  const el = $(id); el.textContent = text; el.classList.toggle("error", error);
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}
function localDateKey() { return dateKey(new Date()); }
function setMode(next) {
  mode = next;
  $("show-login").classList.toggle("active", mode === "login");
  $("show-signup").classList.toggle("active", mode === "signup");
  $("auth-title").textContent = mode === "login" ? "Welcome back" : "Create your account";
  $("auth-description").textContent = mode === "login" ? "Sign in to view your private medication list." : "Create an account to keep your list private to you.";
  $("auth-submit").textContent = mode === "login" ? "Sign in" : "Create account";
  $("auth-password").autocomplete = mode === "login" ? "current-password" : "new-password";
  message("auth-message", "");
}
$("show-login").addEventListener("click", () => setMode("login"));
$("show-signup").addEventListener("click", () => setMode("signup"));

async function showSession(user) {
  currentUser = user || null;
  const signedIn = Boolean(user);
  authPanel.classList.toggle("hidden", signedIn); appPanel.classList.toggle("hidden", !signedIn); accountArea.classList.toggle("hidden", !signedIn);
  if (signedIn) {
    $("user-email").textContent = user.email || "Signed in";
    await loadMedications(); await loadCalendar();
  } else {
    $("user-email").textContent = ""; $("med-list").innerHTML = ""; $("calendar-grid").innerHTML = "";
    $("edit-panel").classList.add("hidden");
  }
}

if (!configured) {
  setupWarning.classList.remove("hidden"); $("auth-submit").disabled = true;
  message("auth-message", "Add your Supabase URL and publishable key in config.js to enable accounts.", true);
} else {
  supabase = createClient(config.supabaseUrl, config.supabasePublishableKey);
  const { data: { session } } = await supabase.auth.getSession();
  await showSession(session?.user || null);
  supabase.auth.onAuthStateChange((_event, sessionNow) => queueMicrotask(() => showSession(sessionNow?.user || null)));
}

$("auth-form").addEventListener("submit", async (event) => {
  event.preventDefault(); if (!supabase) return;
  const email = $("auth-email").value.trim(), password = $("auth-password").value, submit = $("auth-submit");
  submit.disabled = true; message("auth-message", mode === "login" ? "Signing in…" : "Creating account…");
  try {
    const result = mode === "login" ? await supabase.auth.signInWithPassword({ email, password }) : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } });
    if (result.error) throw result.error;
    if (mode === "signup" && !result.data.session) message("auth-message", "Account created. Check your email for the confirmation link, then sign in.");
    else { message("auth-message", "Signed in."); await showSession(result.data.user); }
  } catch (err) { message("auth-message", err.message || "Unable to complete account action.", true); }
  finally { submit.disabled = false; }
});

$("sign-out").addEventListener("click", async () => {
  if (!supabase) return; const { error } = await supabase.auth.signOut();
  if (error) message("med-message", error.message, true); else await showSession(null);
});

async function loadMedications() {
  if (!currentUser) return;
  $("med-list").innerHTML = '<p class="empty">Loading your medications…</p>';
  const today = localDateKey();
  const { data: meds, error } = await supabase.from("medications").select("id,name,dose,schedule,usual_time,created_at").eq("user_id", currentUser.id).order("created_at", { ascending: true });
  if (error) { $("med-list").innerHTML = ""; message("med-message", error.message, true); return; }
  const { data: logs, error: logError } = await supabase.from("medication_logs").select("medication_id,taken_on").eq("user_id", currentUser.id).eq("taken_on", today);
  if (logError) { message("med-message", logError.message, true); return; }
  const takenIds = new Set((logs || []).map(row => row.medication_id));
  $("daily-summary").textContent = `${takenIds.size} of ${meds.length} marked taken today`;
  if (!meds.length) { $("med-list").innerHTML = '<p class="empty">No medications yet. Add your first one above.</p>'; return; }
  $("med-list").innerHTML = meds.map(m => {
    const isTaken = takenIds.has(m.id), details = [m.dose, m.schedule, m.usual_time ? `Usual time: ${m.usual_time}` : ""].filter(Boolean).join(" · ");
    return `<article class="med-row"><div><h3>${escapeHtml(m.name)}</h3><p class="med-details">${escapeHtml(details || "No additional details")}</p>${isTaken ? '<span class="taken">Marked taken today</span>' : '<span class="muted">Not marked taken today</span>'}</div><div class="med-actions"><button class="button secondary" data-action="edit" data-id="${m.id}">Edit</button><button class="button ${isTaken ? "secondary" : "primary"}" data-action="toggle" data-id="${m.id}">${isTaken ? "Undo" : "Mark taken"}</button><button class="button secondary" data-action="delete" data-id="${m.id}">Remove</button></div></article>`;
  }).join("");
}
$("refresh").addEventListener("click", async () => { await loadMedications(); await loadCalendar(); });

$("med-form").addEventListener("submit", async (event) => {
  event.preventDefault(); if (!currentUser) return;
  const payload = { user_id: currentUser.id, name: $("med-name").value.trim(), dose: $("med-dose").value.trim() || null, schedule: $("med-schedule").value.trim() || null, usual_time: $("med-time").value || null };
  if (!payload.name) return; const submit = event.submitter; submit.disabled = true; message("med-message", "Saving…");
  const { error } = await supabase.from("medications").insert(payload); submit.disabled = false;
  if (error) { message("med-message", error.message, true); return; }
  event.target.reset(); message("med-message", "Medication added."); await loadMedications();
});

function openEdit(med) {
  $("edit-id").value = med.id; $("edit-name").value = med.name || ""; $("edit-dose").value = med.dose || "";
  $("edit-schedule").value = med.schedule || ""; $("edit-time").value = med.usual_time || "";
  $("edit-panel").classList.remove("hidden"); $("edit-name").focus();
  $("edit-panel").scrollIntoView({ behavior: "smooth", block: "nearest" });
}
$("cancel-edit").addEventListener("click", () => { $("edit-panel").classList.add("hidden"); $("edit-form").reset(); });
$("edit-form").addEventListener("submit", async (event) => {
  event.preventDefault(); if (!currentUser) return;
  const id = $("edit-id").value;
  const updates = { name: $("edit-name").value.trim(), dose: $("edit-dose").value.trim() || null, schedule: $("edit-schedule").value.trim() || null, usual_time: $("edit-time").value || null };
  if (!updates.name) return;
  const submit = event.submitter; submit.disabled = true; message("edit-message", "Saving changes…");
  const { error } = await supabase.from("medications").update(updates).eq("id", id).eq("user_id", currentUser.id);
  submit.disabled = false;
  if (error) { message("edit-message", error.message, true); return; }
  message("edit-message", "Medication updated."); $("edit-panel").classList.add("hidden"); event.target.reset(); await loadMedications();
});

$("med-list").addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]"); if (!button || !currentUser) return;
  const id = button.dataset.id; button.disabled = true; let error = null;
  if (button.dataset.action === "edit") {
    const { data, error: fetchError } = await supabase.from("medications").select("id,name,dose,schedule,usual_time").eq("id", id).eq("user_id", currentUser.id).single();
    if (fetchError) message("med-message", fetchError.message, true); else openEdit(data);
    button.disabled = false; return;
  }
  if (button.dataset.action === "toggle") {
    const today = localDateKey();
    const { data: existing, error: readError } = await supabase.from("medication_logs").select("id").eq("medication_id", id).eq("user_id", currentUser.id).eq("taken_on", today).maybeSingle();
    error = readError;
    if (!error && existing) ({ error } = await supabase.from("medication_logs").delete().eq("id", existing.id).eq("user_id", currentUser.id));
    else if (!error) ({ error } = await supabase.from("medication_logs").insert({ medication_id: id, user_id: currentUser.id, taken_on: today }));
  } else if (button.dataset.action === "delete") {
    if (!confirm("Remove this medication and its check-off history?")) { button.disabled = false; return; }
    ({ error } = await supabase.from("medications").delete().eq("id", id).eq("user_id", currentUser.id));
  }
  if (error) message("med-message", error.message, true); else message("med-message", "Updated.");
  await loadMedications(); await loadCalendar();
});

async function loadCalendar() {
  if (!currentUser) return;
  const year = calendarMonth.getFullYear(), month = calendarMonth.getMonth();
  const first = new Date(year, month, 1), last = new Date(year, month + 1, 0);
  const start = dateKey(first), end = dateKey(last);
  $("month-label").textContent = calendarMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  $("calendar-grid").innerHTML = '<p class="empty">Loading history…</p>';
  const [{ data: logs, error: logError }, { data: meds, error: medError }] = await Promise.all([
    supabase.from("medication_logs").select("id,medication_id,taken_on").eq("user_id", currentUser.id).gte("taken_on", start).lte("taken_on", end),
    supabase.from("medications").select("id,name").eq("user_id", currentUser.id)
  ]);
  if (logError || medError) { $("calendar-grid").innerHTML = ""; message("med-message", (logError || medError).message, true); return; }
  calendarLogs = logs || []; calendarMeds = meds || [];
  const counts = new Map(); for (const log of calendarLogs) counts.set(log.taken_on, (counts.get(log.taken_on) || 0) + 1);
  const offset = first.getDay(), totalCells = Math.ceil((offset + last.getDate()) / 7) * 7;
  let html = "";
  for (let cell = 0; cell < totalCells; cell++) {
    const day = cell - offset + 1;
    if (day < 1 || day > last.getDate()) { html += '<div class="calendar-day" aria-hidden="true"></div>'; continue; }
    const date = dateKey(new Date(year, month, day)), count = counts.get(date) || 0;
    const isSelected = selectedDate === date;
    html += `<button type="button" class="calendar-day ${count ? "has-log" : ""} ${isSelected ? "selected" : ""}" data-date="${date}" aria-label="${date}: ${count} check-offs"><span>${day}</span>${count ? `<span class="day-count">${count} checked</span>` : ""}</button>`;
  }
  $("calendar-grid").innerHTML = html;
  const total = calendarLogs.length;
  $("history-summary").textContent = `${total} check-off${total === 1 ? "" : "s"} recorded this month`;
  if (selectedDate && selectedDate >= start && selectedDate <= end) renderSelectedDay(selectedDate);
  else { selectedDate = null; $("selected-day").textContent = "Select a highlighted date to see its check-offs."; }
}
function renderSelectedDay(date) {
  const entries = calendarLogs.filter(log => log.taken_on === date);
  const nameById = new Map(calendarMeds.map(m => [m.id, m.name]));
  if (!entries.length) { $("selected-day").textContent = `${date}: No medications marked taken.`; return; }
  $("selected-day").innerHTML = `<strong>${escapeHtml(date)}</strong><div>${entries.map(log => `<div class="history-entry">✓ ${escapeHtml(nameById.get(log.medication_id) || "Medication")}</div>`).join("")}</div>`;
}
$("calendar-grid").addEventListener("click", event => {
  const dayButton = event.target.closest("button[data-date]"); if (!dayButton) return;
  selectedDate = dayButton.dataset.date; renderSelectedDay(selectedDate);
  document.querySelectorAll(".calendar-day.selected").forEach(el => el.classList.remove("selected")); dayButton.classList.add("selected");
});
$("prev-month").addEventListener("click", async () => { calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1); selectedDate = null; await loadCalendar(); });
$("next-month").addEventListener("click", async () => { calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1); selectedDate = null; await loadCalendar(); });
