import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cfg=window.MEDTRACK_CONFIG||{},configured=cfg.supabaseUrl?.startsWith("https://")&&cfg.supabasePublishableKey&&!cfg.supabasePublishableKey.includes("PASTE_YOUR");
const $=id=>document.getElementById(id);let supabase=null,currentUser=null,medications=[],calendarMonth=new Date(),selectedDate=localDate();
let monthLogs=[],logsByDate=new Map(),todayTaken=new Set(),editingMedicationId=null;

function applyTheme(theme) {
  const dark = theme === "dark";
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#111827" : "#f4f7fb");
  const toggle = $("theme-toggle");
  if (toggle) {
    toggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    toggle.setAttribute("aria-pressed", String(dark));
    toggle.querySelector(".theme-icon").textContent = dark ? "☀" : "☾";
    toggle.querySelector(".theme-label").textContent = dark ? "Light" : "Dark";
  }
}
const initialTheme = document.documentElement.dataset.theme || "light";
applyTheme(initialTheme);
$("theme-toggle")?.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
  try { localStorage.setItem("medtrack-theme", next); } catch (_) {}
});
function localDate(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function msg(id,text,error=false){const e=$(id);e.textContent=text;e.classList.toggle("error",error)}
function dateLabel(s){return new Date(`${s}T12:00:00`).toLocaleDateString(undefined,{weekday:"long",year:"numeric",month:"long",day:"numeric"})}
function setMode(m){$("show-login").classList.toggle("active",m==="login");$("show-signup").classList.toggle("active",m==="signup");$("auth-title").textContent=m==="login"?"Welcome back":"Create your account";$("auth-description").textContent=m==="login"?"Sign in to view your private medication list.":"Create an account to keep your list private to you.";$("auth-submit").textContent=m==="login"?"Sign in":"Create account";$("auth-form").dataset.mode=m;msg("auth-message","")}
$("show-login").onclick=()=>setMode("login");$("show-signup").onclick=()=>setMode("signup");
async function showSession(user){currentUser=user||null;const ok=!!user;$("auth-panel").classList.toggle("hidden",ok);$("app-panel").classList.toggle("hidden",!ok);$("account-area").classList.toggle("hidden",!ok);if(ok){$("user-email").textContent=user.email||"Signed in";$("profile-email").textContent=user.email||"—";await loadAll();await loadProfile()}else{$("user-email").textContent="";$("profile-email").textContent="";medications=[]}}
if(!configured){$("setup-warning").classList.remove("hidden");$("auth-submit").disabled=true;msg("auth-message","Add your Supabase URL and publishable key in config.js.",true)}
else{supabase=createClient(cfg.supabaseUrl,cfg.supabasePublishableKey);const {data:{session}}=await supabase.auth.getSession();await showSession(session?.user);supabase.auth.onAuthStateChange((_e,s)=>queueMicrotask(()=>showSession(s?.user||null)))}
$("auth-form").addEventListener("submit",async e=>{e.preventDefault();if(!supabase)return;const email=$("auth-email").value.trim(),password=$("auth-password").value,mode=e.currentTarget.dataset.mode||"login";$("auth-submit").disabled=true;try{const r=mode==="login"?await supabase.auth.signInWithPassword({email,password}):await supabase.auth.signUp({email,password,options:{emailRedirectTo:location.origin}});if(r.error)throw r.error;if(mode==="signup"&&!r.data.session)msg("auth-message","Account created. Check your email, then sign in.");else await showSession(r.data.user)}catch(err){msg("auth-message",err.message,true)}finally{$("auth-submit").disabled=false}});
$("sign-out").onclick=async()=>{const {error}=await supabase.auth.signOut();if(error)msg("med-message",error.message,true);else await showSession(null)};
async function loadAll(){await loadMeds();await loadReminders();await loadHistoryAndStats();renderRefills()}
async function loadMeds(){
 if(!currentUser)return;
 const {data,error}=await supabase.from("medications").select("id,name,dose,schedule,usual_time,quantity_remaining,refill_threshold,refill_by,created_at").eq("user_id",currentUser.id).order("created_at");
 if(error){msg("med-message",error.message,true);return}
 medications=data||[];
 const {data:logs,error:le}=await supabase.from("medication_logs").select("medication_id,taken_on").eq("user_id",currentUser.id).eq("taken_on",localDate());
 if(le){msg("med-message",le.message,true);return}
 todayTaken=new Set((logs||[]).map(x=>x.medication_id));
 $("daily-summary").textContent=`${todayTaken.size} of ${medications.length} marked taken today`;
 $("reminder-medication").innerHTML='<option value="">Choose a medication</option>'+medications.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join("");
 const historyFilter=$("history-medication-filter");
 if(historyFilter){
  const prior=historyFilter.value;
  historyFilter.innerHTML='<option value="all">All medications</option>'+medications.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join("");
  historyFilter.value=medications.some(m=>m.id===prior)?prior:"all";
 }
 $("stat-med-count").textContent=medications.length;
 renderMedicationList();
}
function renderMedicationList(){
 const query=($("med-search")?.value||"").trim().toLowerCase(),filter=$("med-filter")?.value||"all";
 const shown=medications.filter(m=>{
  const hay=[m.name,m.dose,m.schedule].filter(Boolean).join(" ").toLowerCase();
  return (!query||hay.includes(query))&&(filter==="all"||(filter==="done"&&todayTaken.has(m.id))||(filter==="pending"&&!todayTaken.has(m.id)));
 });
 $("med-list").innerHTML=shown.length?shown.map(m=>`<article class="med-row"><div><h3>${esc(m.name)}</h3><p class="med-details">${esc([m.dose,m.schedule,m.usual_time?`Usual time: ${String(m.usual_time).slice(0,5)}`:""].filter(Boolean).join(" · ")||"No additional details")}</p>${todayTaken.has(m.id)?'<span class="taken">Marked taken today</span>':'<span class="muted">Not marked taken today</span>'}</div><div class="med-actions"><button class="button ${todayTaken.has(m.id)?"secondary":"primary"}" data-action="toggle" data-id="${m.id}">${todayTaken.has(m.id)?"Undo":"Mark taken"}</button><button class="button secondary" data-action="edit" data-id="${m.id}">Edit</button><button class="button secondary" data-action="delete" data-id="${m.id}">Remove</button></div></article>`).join(""):medications.length?'<p class="empty">No medications match these filters.</p>':'<p class="empty">No medications yet.</p>';
}
function openMedicationEditor(id){
 const m=medications.find(x=>x.id===id);if(!m)return;
 editingMedicationId=id;
 $("edit-name").value=m.name||"";$("edit-dose").value=m.dose||"";$("edit-schedule").value=m.schedule||"";
 $("edit-time").value=String(m.usual_time||"").slice(0,5);
 $("edit-quantity").value=m.quantity_remaining??"";$("edit-threshold").value=m.refill_threshold??"";
 $("edit-refill-date").value=m.refill_by||"";
 $("med-editor-title").textContent=`Edit ${m.name}`;
 msg("med-edit-message","");
 $("med-editor").classList.remove("hidden");
 $("med-editor").scrollIntoView({behavior:"smooth",block:"nearest"});
}
function closeMedicationEditor(){editingMedicationId=null;$("med-editor").classList.add("hidden");$("med-edit-form").reset();msg("med-edit-message","")}
function refillState(m){const today=localDate();if(m.quantity_remaining!==null&&m.refill_threshold!==null&&Number(m.quantity_remaining)<=Number(m.refill_threshold))return {label:"Low quantity",cls:"status-overdue"};if(m.refill_by&&m.refill_by<=today)return {label:"Refill date reached",cls:"status-overdue"};if(m.refill_by){const diff=Math.ceil((new Date(m.refill_by+"T00:00:00")-new Date(today+"T00:00:00"))/86400000);if(diff<=7)return {label:"Refill coming up",cls:"status-soon"}}return {label:"On your list",cls:"status-neutral"}}
function renderRefills(){const items=medications.filter(m=>m.quantity_remaining!==null||m.refill_by);const review=items.filter(m=>["status-overdue","status-soon"].includes(refillState(m).cls)).length;$("stat-refills").textContent=review;if(!items.length){$("refill-list").innerHTML='<p class="empty">Add quantity or refill-date details when adding or editing a medication.</p>';return}$("refill-list").innerHTML=items.map(m=>{const st=refillState(m);const meta=[m.quantity_remaining!==null?`Remaining: ${esc(m.quantity_remaining)}`:"",m.refill_threshold!==null?`Alert threshold: ${esc(m.refill_threshold)}`:"",m.refill_by?`Refill by: ${esc(m.refill_by)}`:""].filter(Boolean).join(" · ");return `<article class="refill-row"><div><h3>${esc(m.name)}</h3><p class="refill-meta">${meta}</p></div><span class="status-pill ${st.cls}">${st.label}</span></article>`}).join("")}
async function loadReminders(){if(!currentUser)return;const {data,error}=await supabase.from("medication_reminders").select("id,medication_id,reminder_time,timezone,enabled").eq("user_id",currentUser.id).order("reminder_time");if(error){$("reminder-list").innerHTML='<p class="empty">Reminder setup is not complete. Apply the Milestone 5 SQL migration.</p>';msg("reminder-message",error.message,true);return}const byId=new Map(medications.map(m=>[m.id,m]));$("reminder-list").innerHTML=data?.length?data.map(r=>`<article class="reminder-row"><div><h3>${esc(byId.get(r.medication_id)?.name||"Medication")}</h3><p class="med-details">${esc(String(r.reminder_time).slice(0,5))} · ${esc(r.timezone)} · ${r.enabled?"Enabled":"Paused"}</p></div><div class="med-actions"><button class="button secondary" data-rem-action="toggle" data-id="${r.id}" data-enabled="${r.enabled}">${r.enabled?"Pause":"Enable"}</button><button class="button secondary" data-rem-action="delete" data-id="${r.id}">Delete</button></div></article>`).join(""):'<p class="empty">No reminder schedules yet.</p>'}
async function loadHistoryAndStats(){if(!currentUser)return;const start=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),1),end=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,0);const from=localDate(start),to=localDate(end);const {data,error}=await supabase.from("medication_logs").select("medication_id,taken_on").eq("user_id",currentUser.id).gte("taken_on",from).lte("taken_on",to);if(error){msg("med-message",error.message,true);return}monthLogs=data||[];logsByDate=new Map();for(const log of monthLogs){if(!logsByDate.has(log.taken_on))logsByDate.set(log.taken_on,[]);logsByDate.get(log.taken_on).push(log)}renderCalendar();renderSelectedDay();const since=new Date();since.setDate(since.getDate()-29);const {data:recent,error:re}=await supabase.from("medication_logs").select("medication_id,taken_on").eq("user_id",currentUser.id).gte("taken_on",localDate(since)).lte("taken_on",localDate());if(re){msg("med-message",re.message,true);return}const rows=recent||[];$("stat-checkoffs").textContent=rows.length;$("stat-active-days").textContent=new Set(rows.map(x=>x.taken_on)).size}
function filteredHistoryLogs(){
 const medicationId=$("history-medication-filter")?.value||"all";
 const query=($("history-search")?.value||"").trim().toLowerCase();
 return monthLogs.filter(log=>{
  if(medicationId!=="all"&&log.medication_id!==medicationId)return false;
  const med=medications.find(m=>m.id===log.medication_id);
  if(!query)return true;
  const hay=[med?.name,med?.dose,med?.schedule].filter(Boolean).join(" ").toLowerCase();
  return hay.includes(query);
 });
}
function renderCalendar(){
 const year=calendarMonth.getFullYear(),month=calendarMonth.getMonth();
 $("month-label").textContent=calendarMonth.toLocaleDateString(undefined,{month:"long",year:"numeric"});
 const filtered=filteredHistoryLogs(),dates=new Set(filtered.map(x=>x.taken_on));
 const first=new Date(year,month,1),days=new Date(year,month+1,0).getDate(),offset=first.getDay();
 let html=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>`<div class="calendar-head">${d}</div>`).join("");
 for(let i=0;i<offset;i++)html+='<div></div>';
 for(let d=1;d<=days;d++){
  const date=localDate(new Date(year,month,d)),has=dates.has(date),sel=date===selectedDate,today=date===localDate();
  html+=`<button type="button" class="calendar-day ${sel?"selected":""} ${today?"today":""}" data-date="${date}" aria-label="${date}${has?", has matching check-offs":""}"><span class="day-num">${d}</span>${has?'<span class="dot"></span>':'<span style="height:6px"></span>'}</button>`;
 }
 $("calendar").innerHTML=html;
 $("history-filter-summary").textContent=`Showing ${filtered.length} check-off${filtered.length===1?"":"s"} in this month.`;
}
function renderSelectedDay(){
 const logs=filteredHistoryLogs().filter(log=>log.taken_on===selectedDate);
 $("selected-date-label").textContent=dateLabel(selectedDate);
 if(!logs.length){$("selected-day-logs").textContent="No matching check-offs recorded for this date.";return}
 const byId=new Map(medications.map(m=>[m.id,m]));
 $("selected-day-logs").innerHTML=logs.map(log=>{
  const med=byId.get(log.medication_id);
  const details=[med?.dose,med?.schedule].filter(Boolean).join(" · ");
  return `<div class="history-entry"><strong>✓ ${esc(med?.name||"Medication")}</strong>${details?`<span class="history-entry-detail">${esc(details)}</span>`:""}</div>`;
 }).join("");
}
function renderHistoryFilters(){renderCalendar();renderSelectedDay();}
$("calendar").addEventListener("click",e=>{const b=e.target.closest("button[data-date]");if(!b)return;selectedDate=b.dataset.date;renderCalendar();renderSelectedDay()});
$("prev-month").onclick=async()=>{calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1);await loadHistoryAndStats()};
$("next-month").onclick=async()=>{calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1);await loadHistoryAndStats()};
$("refresh").onclick=loadAll;
$("med-form").addEventListener("submit",async e=>{e.preventDefault();const p={user_id:currentUser.id,name:$("med-name").value.trim(),dose:$("med-dose").value.trim()||null,schedule:$("med-schedule").value.trim()||null,usual_time:$("med-time").value||null,quantity_remaining:$("med-quantity").value===""?null:Number($("med-quantity").value),refill_threshold:$("med-threshold").value===""?null:Number($("med-threshold").value),refill_by:$("med-refill-date").value||null};const {error}=await supabase.from("medications").insert(p);if(error)msg("med-message",error.message,true);else{e.target.reset();msg("med-message","Medication added.");await loadAll()}});
$("med-list").addEventListener("click",async e=>{const b=e.target.closest("button[data-action]");if(!b)return;const id=b.dataset.id;let error=null;if(b.dataset.action==="toggle"){const {data:x,error:re}=await supabase.from("medication_logs").select("id").eq("medication_id",id).eq("user_id",currentUser.id).eq("taken_on",localDate()).maybeSingle();error=re;if(!error&&x)({error}=await supabase.from("medication_logs").delete().eq("id",x.id).eq("user_id",currentUser.id));else if(!error)({error}=await supabase.from("medication_logs").insert({medication_id:id,user_id:currentUser.id,taken_on:localDate()}))}else if(b.dataset.action==="delete"){if(!confirm("Remove this medication and its history and reminders?"))return;({error}=await supabase.from("medications").delete().eq("id",id).eq("user_id",currentUser.id))}else if(b.dataset.action==="edit"){openMedicationEditor(id);return}if(error)msg("med-message",error.message,true);else{msg("med-message","Updated.");await loadAll()}});
$("reminder-form").addEventListener("submit",async e=>{e.preventDefault();const medication_id=$("reminder-medication").value,reminder_time=$("reminder-time").value,timezone=$("reminder-timezone").value;if(!medication_id){msg("reminder-message","Choose a medication.",true);return}const {error}=await supabase.from("medication_reminders").insert({user_id:currentUser.id,medication_id,reminder_time,timezone});if(error)msg("reminder-message",error.message,true);else{msg("reminder-message","Reminder schedule added.");e.target.reset();await loadReminders()}});
$("reminder-list").addEventListener("click",async e=>{const b=e.target.closest("button[data-rem-action]");if(!b)return;let error=null;if(b.dataset.remAction==="toggle")({error}=await supabase.from("medication_reminders").update({enabled:b.dataset.enabled!=="true"}).eq("id",b.dataset.id).eq("user_id",currentUser.id));else if(b.dataset.remAction==="delete")({error}=await supabase.from("medication_reminders").delete().eq("id",b.dataset.id).eq("user_id",currentUser.id));if(error)msg("reminder-message",error.message,true);else await loadReminders()});


// Milestone 7: private profile and account preferences.
async function loadProfile(){
  if(!currentUser)return;
  const {data,error}=await supabase.from("profiles").select("display_name,timezone").eq("id",currentUser.id).maybeSingle();
  if(error){msg("profile-message","Profile setup is not complete. Apply the Milestone 7 SQL migration.",true);return}
  $("profile-name").value=data?.display_name||"";
  $("profile-timezone").value=data?.timezone||"UTC";
  msg("profile-message",data?"Preferences loaded.":"Set your preferences, then save them.");
}
$("profile-form").addEventListener("submit",async e=>{
  e.preventDefault();if(!currentUser)return;
  const display_name=$("profile-name").value.trim(),timezone=$("profile-timezone").value;
  const {error}=await supabase.from("profiles").upsert(
    {id:currentUser.id,display_name,timezone,updated_at:new Date().toISOString()},
    {onConflict:"id"}
  );
  if(error)msg("profile-message",error.message,true);
  else msg("profile-message","Your preferences were saved.");
});
$("password-reset").addEventListener("click",async()=>{
  if(!currentUser?.email)return;
  const {error}=await supabase.auth.resetPasswordForEmail(currentUser.email,{redirectTo:location.origin});
  if(error)msg("profile-message",error.message,true);
  else msg("profile-message","Password reset email requested. Check your inbox and follow the secure link.");
});

$("password-update").addEventListener("click",async()=>{
  const password=$("new-password").value;
  if(password.length<8){msg("profile-message","Enter a new password with at least 8 characters.",true);return}
  const {error}=await supabase.auth.updateUser({password});
  if(error)msg("profile-message",error.message,true);
  else{$("new-password").value="";msg("profile-message","Password updated successfully.");}
});

$("med-search").addEventListener("input",renderMedicationList);
$("med-filter").addEventListener("change",renderMedicationList);
$("cancel-med-edit").addEventListener("click",closeMedicationEditor);
$("med-edit-form").addEventListener("submit",async e=>{
 e.preventDefault();if(!currentUser||!editingMedicationId)return;
 const num=id=>$(id).value.trim()===""?null:Number($(id).value);
 const name=$("edit-name").value.trim();
 if(!name){msg("med-edit-message","Medication name is required.",true);return}
 const quantity=num("edit-quantity"),threshold=num("edit-threshold");
 if((quantity!==null&&(!Number.isFinite(quantity)||quantity<0))||(threshold!==null&&(!Number.isFinite(threshold)||threshold<0))){
  msg("med-edit-message","Quantity and refill threshold must be zero or greater.",true);return;
 }
 const id=editingMedicationId;
 const {error}=await supabase.from("medications").update({
  name,dose:$("edit-dose").value.trim()||null,schedule:$("edit-schedule").value.trim()||null,
  usual_time:$("edit-time").value||null,quantity_remaining:quantity,refill_threshold:threshold,
  refill_by:$("edit-refill-date").value||null
 }).eq("id",id).eq("user_id",currentUser.id);
 if(error){msg("med-edit-message",error.message,true);return}
 closeMedicationEditor();msg("med-message","Medication updated.");await loadAll();
});


/* Milestone 12: user-controlled JSON data export. */
$("export-data").addEventListener("click", async () => {
  if (!supabase || !currentUser) {
    msg("export-message", "Sign in before exporting your data.", true);
    return;
  }
  const button = $("export-data");
  button.disabled = true;
  msg("export-message", "Preparing your export…");
  try {
    // Explicit user_id filters provide defense in depth; database RLS remains essential.
    const [meds, logs, reminders, profile] = await Promise.all([
      supabase.from("medications")
        .select("id,name,dose,schedule,usual_time,quantity_remaining,refill_threshold,refill_by,created_at")
        .eq("user_id", currentUser.id),
      supabase.from("medication_logs")
        .select("id,medication_id,taken_on")
        .eq("user_id", currentUser.id),
      supabase.from("medication_reminders")
        .select("id,medication_id,reminder_time,timezone,enabled")
        .eq("user_id", currentUser.id),
      supabase.from("profiles")
        .select("id,display_name,timezone,updated_at")
        .eq("id", currentUser.id)
        .maybeSingle()
    ]);
    for (const result of [meds, logs, reminders, profile]) {
      if (result.error) throw result.error;
    }
    const payload = {
      product: "MedTrack",
      exportVersion: 1,
      exportedAt: new Date().toISOString(),
      account: { email: currentUser.email || null, userId: currentUser.id },
      profile: profile.data || null,
      medications: meds.data || [],
      medicationCheckoffs: logs.data || [],
      reminderSchedules: reminders.data || [],
      note: "Check-offs are user-reported records and do not verify that a dose was taken. This export is not medical advice."
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `medtrack-export-${localDate()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    msg("export-message", "Export prepared. Store the downloaded file somewhere private and secure.");
  } catch (error) {
    msg("export-message", `Export failed: ${error.message || "Unable to retrieve account data."}`, true);
  } finally {
    button.disabled = false;
  }
});


// Account deletion: reauthenticate the signed-in email/password user before invoking
// the server-side function. Never put the service-role key in browser code.
const deleteAccountForm = $("delete-account-form");
if (deleteAccountForm) {
  deleteAccountForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = $("delete-account-message");
    const submit = $("delete-account-submit");
    const passwordField = $("delete-account-password");
    const confirmationField = $("delete-account-confirmation");

    if (!supabase || !currentUser || !currentUser.email) {
      message.textContent = "Please sign in again before deleting your account.";
      return;
    }
    if (confirmationField.value !== "DELETE") {
      message.textContent = 'Type DELETE exactly as shown to confirm.';
      confirmationField.focus();
      return;
    }
    if (!passwordField.value) {
      message.textContent = "Enter your current password to continue.";
      passwordField.focus();
      return;
    }

    submit.disabled = true;
    message.textContent = "Verifying your password…";
    try {
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: currentUser.email,
        password: passwordField.value
      });
      if (reauthError) throw new Error("Password verification failed. Check your password and try again.");

      message.textContent = "Deleting your account…";
      const { data, error } = await supabase.functions.invoke("delete-account", {
        method: "POST"
      });
      if (error) throw error;
      if (!data || data.deleted !== true) {
        throw new Error("The server did not confirm account deletion. Check the function logs before retrying.");
      }

      passwordField.value = "";
      confirmationField.value = "";
      message.textContent = "Your account deletion was confirmed. Signing out…";
      await supabase.auth.signOut();
      const authMessage = $("auth-message");
      if (authMessage) authMessage.textContent = "Your MedTrack account has been deleted.";
    } catch (error) {
      message.textContent = error?.message || "Account deletion could not be completed. Check the function logs and account state.";
    } finally {
      submit.disabled = false;
    }
  });
}


/* Milestone 15: searchable, medication-filtered history. */
$("history-medication-filter").addEventListener("change", renderHistoryFilters);
$("history-search").addEventListener("input", renderHistoryFilters);
$("clear-history-filters").addEventListener("click", () => {
  $("history-medication-filter").value = "all";
  $("history-search").value = "";
  renderHistoryFilters();
});
