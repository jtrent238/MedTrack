import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const cfg=window.MEDTRACK_CONFIG||{},configured=cfg.supabaseUrl?.startsWith("https://")&&cfg.supabasePublishableKey&&!cfg.supabasePublishableKey.includes("PASTE_YOUR");
const $=id=>document.getElementById(id);let supabase=null,currentUser=null,medications=[],calendarMonth=new Date(),selectedDate=localDate();
let monthLogs=[],logsByDate=new Map(),todayTaken=new Set(),editingMedicationId=null;
function localDate(d=new Date()){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function msg(id,text,error=false){const e=$(id);e.textContent=text;e.classList.toggle("error",error)}
function dateLabel(s){return new Date(`${s}T12:00:00`).toLocaleDateString(undefined,{weekday:"long",year:"numeric",month:"long",day:"numeric"})}
function setMode(m){$("show-login").classList.toggle("active",m==="login");$("show-signup").classList.toggle("active",m==="signup");$("auth-title").textContent=m==="login"?"Welcome back":"Create your account";$("auth-description").textContent=m==="login"?"Sign in to view your private medication list.":"Create an account to keep your list private to you.";$("auth-submit").textContent=m==="login"?"Sign in":"Create account";$("auth-form").dataset.mode=m;msg("auth-message","")}
$("show-login").onclick=()=>setMode("login");$("show-signup").onclick=()=>setMode("signup");
async function showSession(user){currentUser=user||null;const ok=!!user;$("auth-panel").classList.toggle("hidden",ok);$("app-panel").classList.toggle("hidden",!ok);$("account-area").classList.toggle("hidden",!ok);if(ok){$("user-email").textContent=user.email||"Signed in";$("profile-email").textContent=user.email||"—";await loadAll();await loadProfile();await loadPrivacySecurityDashboard()}else{$("user-email").textContent="";$("profile-email").textContent="";medications=[]}}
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
 const {data:logs,error:le}=await supabase.from("medication_logs").select("medication_id,taken_on,medication_name_snapshot,dose_snapshot,schedule_snapshot").eq("user_id",currentUser.id).eq("taken_on",localDate());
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
 const changeFilter=$("change-history-medication");
 if(changeFilter){
  const priorChange=changeFilter.value;
  changeFilter.innerHTML='<option value="all">All medications</option>'+medications.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join("");
  changeFilter.value=medications.some(m=>m.id===priorChange)?priorChange:"all";
 }
 const reportFilter=$("history-report-medication");
 if(reportFilter){
  const priorReport=reportFilter.value;
  reportFilter.innerHTML='<option value="all">All medications</option>'+medications.map(m=>`<option value="${m.id}">${esc(m.name)}</option>`).join("");
  reportFilter.value=medications.some(m=>m.id===priorReport)?priorReport:"all";
 }
 $("stat-med-count").textContent=medications.length;
 renderMedicationList();
 await loadMedicationNotesOverview();
}
function renderMedicationList(){
 const query=($("med-search")?.value||"").trim().toLowerCase(),filter=$("med-filter")?.value||"all";
 const shown=medications.filter(m=>{
  const hay=[m.name,m.dose,m.schedule].filter(Boolean).join(" ").toLowerCase();
  return (!query||hay.includes(query))&&(filter==="all"||(filter==="done"&&todayTaken.has(m.id))||(filter==="pending"&&!todayTaken.has(m.id)));
 });
 $("med-list").innerHTML=shown.length?shown.map(m=>`<article class="med-row"><div><h3>${esc(m.name)}</h3><p class="med-details">${esc([m.dose,m.schedule,m.usual_time?`Usual time: ${String(m.usual_time).slice(0,5)}`:""].filter(Boolean).join(" · ")||"No additional details")}</p>${todayTaken.has(m.id)?'<span class="taken">Marked taken today</span>':'<span class="muted">Not marked taken today</span>'}</div><div class="med-actions"><button class="button ${todayTaken.has(m.id)?"secondary":"primary"}" data-action="toggle" data-id="${m.id}">${todayTaken.has(m.id)?"Undo":"Mark taken"}</button><button class="button secondary" data-action="edit" data-id="${m.id}">Edit</button><button class="button secondary" data-action="notes" data-id="${m.id}">Notes</button><button class="button secondary" data-action="delete" data-id="${m.id}">Remove</button></div></article>`).join(""):medications.length?'<p class="empty">No medications match these filters.</p>':'<p class="empty">No medications yet.</p>';
}
function openMedicationEditor(id){
 const m=medications.find(x=>x.id===id);if(!m)return;
 editingMedicationId=id;
 $("edit-name").value=m.name||"";$("edit-dose").value=m.dose||"";$("edit-schedule").value=m.schedule||"";
 $("edit-time").value=String(m.usual_time||"").slice(0,5);
 $("edit-quantity").value=m.quantity_remaining??"";$("edit-threshold").value=m.refill_threshold??"";
 $("edit-refill-date").value=m.refill_by||"";
 $("edit-change-reason").value="";
 $("med-editor-title").textContent=`Edit ${m.name}`;
 msg("med-edit-message","");
 $("med-editor").classList.remove("hidden");
 $("med-editor").scrollIntoView({behavior:"smooth",block:"nearest"});
}
function closeMedicationEditor(){editingMedicationId=null;$("med-editor").classList.add("hidden");$("med-edit-form").reset();msg("med-edit-message","")}
let editingNotesMedicationId=null;
async function openMedicationNotes(id){
 const medication=medications.find(m=>m.id===id);if(!medication||!currentUser)return;
 editingNotesMedicationId=id;
 $("med-notes-title").textContent=`Notes for ${medication.name}`;
 $("med-notes-subtitle").textContent="Saved independently from medication details and the medication change timeline.";
 $("med-notes-text").value="";
 $("med-notes-text").disabled=true;
 $("save-med-notes").disabled=true;
 msg("med-notes-message","Loading notes…");
 $("med-notes-editor").classList.remove("hidden");
 $("med-notes-editor").scrollIntoView({behavior:"smooth",block:"nearest"});
 const {data,error}=await supabase.from("medication_notes").select("notes,category,is_pinned").eq("medication_id",id).eq("user_id",currentUser.id).maybeSingle();
 if(editingNotesMedicationId!==id)return;
 if(error){msg("med-notes-message",error.message,true);return}
 $("med-notes-text").value=data?.notes||"";
 $("med-notes-category").value=data?.category||"General";
 $("med-notes-pinned").checked=Boolean(data?.is_pinned);
 $("med-notes-text").disabled=false;
 $("save-med-notes").disabled=false;
 msg("med-notes-message",data?"Existing notes loaded.":"No notes saved yet.");
 $("med-notes-text").focus();
 await loadMedicationNoteAttachments(id);
}

const NOTE_ATTACHMENT_BUCKET="medication-note-attachments";
const NOTE_ATTACHMENT_MAX_BYTES=5*1024*1024;
const NOTE_ATTACHMENT_TYPES=new Set(["application/pdf","image/png","image/jpeg","text/plain"]);
function safeAttachmentName(name){
 return String(name||"attachment").normalize("NFKC").replace(/[^a-zA-Z0-9._-]+/g,"_").replace(/^\.+/,"").slice(-100)||"attachment";
}
async function loadMedicationNoteAttachments(medicationId){
 const list=$("med-note-attachments-list"),status=$("med-note-attachments-status");
 list.innerHTML="";status.textContent="Loading attachments…";
 const {data,error}=await supabase.from("medication_note_attachments")
  .select("id,file_name,mime_type,file_size,created_at,storage_path")
  .eq("user_id",currentUser.id).eq("medication_id",medicationId).order("created_at",{ascending:false});
 if(editingNotesMedicationId!==medicationId)return;
 if(error){status.textContent=`Could not load attachments: ${error.message}`;return}
 const rows=data||[];
 status.textContent=rows.length?`${rows.length} attachment${rows.length===1?"":"s"}.`:"No attachments yet.";
 list.innerHTML=rows.map(row=>`<article class="note-attachment-row">
  <div><strong>${esc(row.file_name)}</strong><span class="muted">${esc((Number(row.file_size)/1024).toFixed(1))} KB · ${esc(formatNoteTimestamp(row.created_at))}</span></div>
  <div class="med-actions"><button class="button secondary" type="button" data-download-note-attachment="${esc(row.id)}">Download</button><button class="button secondary" type="button" data-delete-note-attachment="${esc(row.id)}">Delete</button></div>
 </article>`).join("");
}
async function uploadMedicationNoteAttachment(){
 const id=editingNotesMedicationId,file=$("med-note-file").files?.[0];
 if(!id||!currentUser)return;
 if(!file){msg("med-note-attachments-status","Choose a file first.",true);return}
 if(file.size>NOTE_ATTACHMENT_MAX_BYTES){msg("med-note-attachments-status","This file exceeds the 5 MB limit.",true);return}
 if(!NOTE_ATTACHMENT_TYPES.has(file.type)){msg("med-note-attachments-status","Only PDF, PNG, JPEG, and plain-text files are allowed.",true);return}
 const button=$("upload-med-note-file");button.disabled=true;msg("med-note-attachments-status","Uploading…");
 const path=`${currentUser.id}/${id}/${crypto.randomUUID()}_${safeAttachmentName(file.name)}`;
 try{
  const {error:uploadError}=await supabase.storage.from(NOTE_ATTACHMENT_BUCKET).upload(path,file,{upsert:false,contentType:file.type});
  if(uploadError)throw uploadError;
  const {error:metaError}=await supabase.from("medication_note_attachments").insert({
   user_id:currentUser.id,medication_id:id,storage_path:path,file_name:file.name.slice(0,255),
   mime_type:file.type,file_size:file.size
  });
  if(metaError){await supabase.storage.from(NOTE_ATTACHMENT_BUCKET).remove([path]);throw metaError}
  $("med-note-file").value="";
  msg("med-note-attachments-status","Attachment uploaded.");
  await loadMedicationNoteAttachments(id);
 }catch(error){msg("med-note-attachments-status",`Upload failed: ${error.message}`,true)}
 finally{button.disabled=false}
}
async function downloadMedicationNoteAttachment(attachmentId){
 const {data:row,error:lookupError}=await supabase.from("medication_note_attachments")
  .select("storage_path,file_name").eq("id",attachmentId).eq("user_id",currentUser.id).maybeSingle();
 if(lookupError||!row){msg("med-note-attachments-status",lookupError?.message||"Attachment not found.",true);return}
 const {data,error}=await supabase.storage.from(NOTE_ATTACHMENT_BUCKET).download(row.storage_path);
 if(error){msg("med-note-attachments-status",`Download failed: ${error.message}`,true);return}
 const url=URL.createObjectURL(data),a=document.createElement("a");a.href=url;a.download=row.file_name;
 document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
async function deleteMedicationNoteAttachment(attachmentId){
 if(!confirm("Delete this attachment permanently?"))return;
 const {data:row,error:lookupError}=await supabase.from("medication_note_attachments")
  .select("id,storage_path").eq("id",attachmentId).eq("user_id",currentUser.id).maybeSingle();
 if(lookupError||!row){msg("med-note-attachments-status",lookupError?.message||"Attachment not found.",true);return}
 const {error:storageError}=await supabase.storage.from(NOTE_ATTACHMENT_BUCKET).remove([row.storage_path]);
 if(storageError){msg("med-note-attachments-status",`File deletion failed: ${storageError.message}`,true);return}
 const {error}=await supabase.from("medication_note_attachments").delete().eq("id",attachmentId).eq("user_id",currentUser.id);
 if(error){msg("med-note-attachments-status",`File removed, but metadata cleanup failed: ${error.message}`,true);return}
 await loadMedicationNoteAttachments(editingNotesMedicationId);
}

function closeMedicationNotes(){
 editingNotesMedicationId=null;
 $("med-notes-editor").classList.add("hidden");
 $("med-notes-form").reset();
 $("med-notes-text").disabled=false;
 $("save-med-notes").disabled=false;
 msg("med-notes-message","");
}
let medicationNotesCache=[];
function formatNoteTimestamp(value){
 if(!value)return "Update time unavailable";
 const date=new Date(value);
 if(Number.isNaN(date.getTime()))return "Update time unavailable";
 return date.toLocaleString([], {dateStyle:"medium",timeStyle:"short"});
}
function renderMedicationNotesOverview(){
 const query=($("medication-notes-search")?.value||"").trim().toLowerCase();
 const category=$("medication-notes-category-filter")?.value||"all";
 const matches=medicationNotesCache.filter(note=>{
  const medication=medications.find(m=>m.id===note.medication_id);
  const hay=[medication?.name,note.notes,note.category].filter(Boolean).join(" ").toLowerCase();
  return (!query||hay.includes(query))&&(category==="all"||(note.category||"General")===category);
 }).sort((a,b)=>Number(Boolean(b.is_pinned))-Number(Boolean(a.is_pinned))||
  new Date(b.updated_at||0)-new Date(a.updated_at||0));
 $("medication-notes-overview-status").textContent=query||category!=="all"
  ? `${matches.length} of ${medicationNotesCache.length} notes match your filters.`
  : `${matches.length} saved ${matches.length===1?"note":"notes"}; pinned notes appear first.`;
 $("medication-notes-overview-results").innerHTML=matches.length?matches.map(note=>{
  const medication=medications.find(m=>m.id===note.medication_id);
  const preview=(note.notes||"").replace(/\\s+/g," ").trim();
  return `<article class="note-overview-row">
   <div class="note-overview-copy"><div class="note-overview-title"><h3>${esc(medication?.name||"Medication no longer listed")}</h3>${note.is_pinned?'<span class="note-pin-badge">Pinned</span>':""}</div>
   <p class="note-category">${esc(note.category||"General")}</p>
   <p>${esc(preview||"Empty note")}</p><span class="muted">Updated ${esc(formatNoteTimestamp(note.updated_at))}</span></div>
   ${medication?`<button class="button secondary" type="button" data-open-medication-note="${esc(note.medication_id)}">Open note</button>`:""}
  </article>`;
 }).join(""):'<p class="empty">No saved notes match these filters.</p>';
}
async function loadMedicationNotesOverview(){
 if(!currentUser)return;
 $("medication-notes-overview-status").textContent="Loading notes…";
 const {data,error}=await supabase.from("medication_notes")
  .select("id,medication_id,notes,category,is_pinned,updated_at")
  .eq("user_id",currentUser.id).order("updated_at",{ascending:false}).limit(500);
 if(error){$("medication-notes-overview-status").textContent=error.message;return}
 medicationNotesCache=data||[];
 renderMedicationNotesOverview();
}
function refillState(m){const today=localDate();if(m.quantity_remaining!==null&&m.refill_threshold!==null&&Number(m.quantity_remaining)<=Number(m.refill_threshold))return {label:"Low quantity",cls:"status-overdue"};if(m.refill_by&&m.refill_by<=today)return {label:"Refill date reached",cls:"status-overdue"};if(m.refill_by){const diff=Math.ceil((new Date(m.refill_by+"T00:00:00")-new Date(today+"T00:00:00"))/86400000);if(diff<=7)return {label:"Refill coming up",cls:"status-soon"}}return {label:"On your list",cls:"status-neutral"}}
function renderRefills(){const items=medications.filter(m=>m.quantity_remaining!==null||m.refill_by);const review=items.filter(m=>["status-overdue","status-soon"].includes(refillState(m).cls)).length;$("stat-refills").textContent=review;if(!items.length){$("refill-list").innerHTML='<p class="empty">Add quantity or refill-date details when adding or editing a medication.</p>';return}$("refill-list").innerHTML=items.map(m=>{const st=refillState(m);const meta=[m.quantity_remaining!==null?`Remaining: ${esc(m.quantity_remaining)}`:"",m.refill_threshold!==null?`Alert threshold: ${esc(m.refill_threshold)}`:"",m.refill_by?`Refill by: ${esc(m.refill_by)}`:""].filter(Boolean).join(" · ");return `<article class="refill-row"><div><h3>${esc(m.name)}</h3><p class="refill-meta">${meta}</p></div><span class="status-pill ${st.cls}">${st.label}</span></article>`}).join("")}
async function loadReminders(){if(!currentUser)return;const {data,error}=await supabase.from("medication_reminders").select("id,medication_id,reminder_time,timezone,enabled").eq("user_id",currentUser.id).order("reminder_time");if(error){$("reminder-list").innerHTML='<p class="empty">Reminder setup is not complete. Apply the Milestone 5 SQL migration.</p>';msg("reminder-message",error.message,true);return}const byId=new Map(medications.map(m=>[m.id,m]));$("reminder-list").innerHTML=data?.length?data.map(r=>`<article class="reminder-row"><div><h3>${esc(byId.get(r.medication_id)?.name||"Medication")}</h3><p class="med-details">${esc(String(r.reminder_time).slice(0,5))} · ${esc(r.timezone)} · ${r.enabled?"Enabled":"Paused"}</p></div><div class="med-actions"><button class="button secondary" data-rem-action="toggle" data-id="${r.id}" data-enabled="${r.enabled}">${r.enabled?"Pause":"Enable"}</button><button class="button secondary" data-rem-action="delete" data-id="${r.id}">Delete</button></div></article>`).join(""):'<p class="empty">No reminder schedules yet.</p>'}
async function loadHistoryAndStats(){if(!currentUser)return;const start=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),1),end=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,0);const from=localDate(start),to=localDate(end);const {data,error}=await supabase.from("medication_logs").select("medication_id,taken_on,medication_name_snapshot,dose_snapshot,schedule_snapshot").eq("user_id",currentUser.id).gte("taken_on",from).lte("taken_on",to);if(error){msg("med-message",error.message,true);return}monthLogs=data||[];logsByDate=new Map();for(const log of monthLogs){if(!logsByDate.has(log.taken_on))logsByDate.set(log.taken_on,[]);logsByDate.get(log.taken_on).push(log)}renderCalendar();renderSelectedDay();const since=new Date();since.setDate(since.getDate()-29);const {data:recent,error:re}=await supabase.from("medication_logs").select("medication_id,taken_on,medication_name_snapshot,dose_snapshot,schedule_snapshot").eq("user_id",currentUser.id).gte("taken_on",localDate(since)).lte("taken_on",localDate());if(re){msg("med-message",re.message,true);return}const rows=recent||[];$("stat-checkoffs").textContent=rows.length;$("stat-active-days").textContent=new Set(rows.map(x=>x.taken_on)).size}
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
$("med-list").addEventListener("click",async e=>{const b=e.target.closest("button[data-action]");if(!b)return;const id=b.dataset.id;let error=null;if(b.dataset.action==="toggle"){const {data:x,error:re}=await supabase.from("medication_logs").select("id").eq("medication_id",id).eq("user_id",currentUser.id).eq("taken_on",localDate()).maybeSingle();error=re;if(!error&&x)({error}=await supabase.from("medication_logs").delete().eq("id",x.id).eq("user_id",currentUser.id));else if(!error)({error}=await supabase.from("medication_logs").insert({medication_id:id,user_id:currentUser.id,taken_on:localDate(),medication_name_snapshot:medications.find(m=>m.id===id)?.name||null,dose_snapshot:medications.find(m=>m.id===id)?.dose||null,schedule_snapshot:medications.find(m=>m.id===id)?.schedule||null}))}else if(b.dataset.action==="delete"){if(!confirm("Remove this medication, its history, reminders, notes, and attachments?"))return;
 const {data:attachments,error:attachmentLookupError}=await supabase.from("medication_note_attachments").select("id,storage_path").eq("medication_id",id).eq("user_id",currentUser.id);
 if(attachmentLookupError){msg("med-message",attachmentLookupError.message,true);return}
 if(attachments?.length){const {error:storageError}=await supabase.storage.from(NOTE_ATTACHMENT_BUCKET).remove(attachments.map(x=>x.storage_path));if(storageError){msg("med-message",`Could not remove attachments; medication was not deleted: ${storageError.message}`,true);return}}
 ({error}=await supabase.from("medications").delete().eq("id",id).eq("user_id",currentUser.id))}else if(b.dataset.action==="edit"){openMedicationEditor(id);return}else if(b.dataset.action==="notes"){await openMedicationNotes(id);return}if(error)msg("med-message",error.message,true);else{msg("med-message","Updated.");await loadAll()}});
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

async function loadPrivacySecurityDashboard(){
 if(!supabase||!currentUser)return;
 const status=$("privacy-dashboard-status");
 status.textContent="Checking account details and saved-data counts…";
 const user=currentUser;
 const verified=!!(user.email_confirmed_at||user.confirmed_at);
 $("privacy-email-status").textContent=verified?"Verified":"Not verified";
 $("privacy-email-detail").textContent=user.email||"No email address returned";
 const providers=[...new Set([...(user.app_metadata?.providers||[]),...(user.identities||[]).map(x=>x.provider).filter(Boolean)])];
 $("privacy-provider-status").textContent=providers.length?providers.join(", "):"Not reported";
 $("privacy-provider-detail").textContent="Authentication methods reported by Supabase";
 $("privacy-last-signin").textContent=user.last_sign_in_at?new Date(user.last_sign_in_at).toLocaleString():"Not reported";
 $("privacy-mfa-status").textContent="Checking…";
 $("privacy-mfa-detail").textContent="";
 try{
  if(typeof supabase.auth.mfa?.listFactors!=="function")throw new Error("MFA status is not available in this client.");
  const {data,error}=await supabase.auth.mfa.listFactors();
  if(error)throw error;
  const factors=data?.all||[...(data?.totp||[]),...(data?.phone||[])];
  const verifiedFactors=factors.filter(f=>f.status==="verified");
  $("privacy-mfa-status").textContent=verifiedFactors.length?"Enabled":"No verified factors";
  $("privacy-mfa-detail").textContent=factors.length?`${verifiedFactors.length} verified of ${factors.length} enrolled factor(s)`:"No enrolled factors reported";
 }catch(error){
  $("privacy-mfa-status").textContent="Unavailable";
  $("privacy-mfa-detail").textContent=error?.message||"Could not read MFA status";
 }
 const checks=[
  ["medications","privacy-count-medications"],
  ["medication_logs","privacy-count-logs"],
  ["medication_reminders","privacy-count-reminders"],
  ["medication_notes","privacy-count-notes"],
  ["medication_note_attachments","privacy-count-attachments"]
 ];
 const results=await Promise.all(checks.map(async([table])=>{
  const {count,error}=await supabase.from(table).select("user_id",{count:"exact",head:true}).eq("user_id",user.id);
  return {table,count,error};
 }));
 let failed=[];
 for(let i=0;i<checks.length;i++){
  const [table,id]=checks[i],r=results[i];
  $(id).textContent=r.error?"—":String(r.count??0);
  if(r.error)failed.push(table);
 }
 status.textContent=failed.length
  ?`Some data counts could not be read (${failed.join(", ")}). Check the matching migrations and Row Level Security policies.`
  :"Account checks refreshed. Counts reflect rows visible to this signed-in account.";
}
$("refresh-privacy-dashboard").addEventListener("click",loadPrivacySecurityDashboard);


/* Milestone 27: user-controlled retention for medication check-off history. */
let historyCleanupPreview=null;
function resetHistoryCleanupPreview(message="Choose a cutoff date and preview the matching records first."){
 historyCleanupPreview=null;
 $("delete-old-history").disabled=true;
 $("history-retention-preview").textContent=message;
}
async function previewOldHistory(){
 const cutoff=$("history-retention-cutoff").value;
 resetHistoryCleanupPreview("Checking matching check-offs…");
 if(!currentUser||!supabase){resetHistoryCleanupPreview("Sign in to review your history.");return}
 if(!cutoff||!/^\d{4}-\d{2}-\d{2}$/.test(cutoff)){resetHistoryCleanupPreview("Choose a valid cutoff date.");return}
 if(cutoff>=localDate()){resetHistoryCleanupPreview("Choose a date before today. This tool only targets older history.");return}
 try{
  const {count,error}=await supabase.from("medication_logs")
   .select("taken_on",{count:"exact",head:true})
   .eq("user_id",currentUser.id).lt("taken_on",cutoff);
  if(error)throw error;
  historyCleanupPreview={cutoff,count:count??0,userId:currentUser.id};
  $("history-retention-preview").textContent=`${count??0} check-off record(s) dated before ${cutoff} will be deleted. Your medications, notes, reminders, and attachments will remain.`;
  $("delete-old-history").disabled=(count??0)===0||$("history-retention-confirm").value!=="DELETE HISTORY";
 }catch(error){
  resetHistoryCleanupPreview(`Could not preview records: ${error?.message||"Unknown error"}`);
 }
}
async function deleteOldHistory(){
 const preview=historyCleanupPreview;
 if(!preview||!currentUser||preview.userId!==currentUser.id)return;
 if($("history-retention-confirm").value!=="DELETE HISTORY"){
  $("history-retention-preview").textContent="Type DELETE HISTORY exactly to confirm.";
  $("delete-old-history").disabled=true;return;
 }
 const button=$("delete-old-history");
 button.disabled=true;
 $("history-retention-preview").textContent="Deleting the matching check-off records…";
 try{
  const {count,error}=await supabase.from("medication_logs")
   .delete({count:"exact"})
   .eq("user_id",currentUser.id).lt("taken_on",preview.cutoff);
  if(error)throw error;
  $("history-retention-confirm").value="";
  historyCleanupPreview=null;
  $("history-retention-preview").textContent=`Deleted ${count??0} older check-off record(s). Your medication list and other account data were not changed.`;
  await loadHistoryAndStats();
  await loadPrivacySecurityDashboard();
  // Refresh the dashboard's exact count and invalidate any report based on removed rows.
  if($("history-report-results"))$("history-report-results").innerHTML="";
  if($("history-report-status"))$("history-report-status").textContent="History changed. Run the report again to refresh it.";
  if($("export-history-csv"))$("export-history-csv").disabled=true;
  button.disabled=true;
 }catch(error){
  $("history-retention-preview").textContent=`History cleanup failed: ${error?.message||"Unknown error"}. No success is assumed; preview again before retrying.`;
  historyCleanupPreview=null;
  button.disabled=true;
 }
}
$("preview-history-cleanup").addEventListener("click",previewOldHistory);
$("delete-old-history").addEventListener("click",deleteOldHistory);
$("history-retention-cutoff").addEventListener("change",()=>{
 $("history-retention-confirm").value="";
 resetHistoryCleanupPreview("Cutoff changed. Preview the matching records again.");
});
$("history-retention-confirm").addEventListener("input",()=>{
 $("delete-old-history").disabled=!(historyCleanupPreview&&historyCleanupPreview.count>0&&historyCleanupPreview.userId===currentUser?.id&&$("history-retention-confirm").value==="DELETE HISTORY");
});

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
  refill_by:$("edit-refill-date").value||null,
  last_change_reason:$("edit-change-reason").value.trim()||null
 }).eq("id",id).eq("user_id",currentUser.id);
 if(error){msg("med-edit-message",error.message,true);return}
 closeMedicationEditor();msg("med-message","Medication updated.");await loadAll();
});


/* Milestone 24: export the user's records and private note attachments as one ZIP. */
function zipCrc32(bytes){
 let crc=0xffffffff;
 for(const byte of bytes){crc^=byte;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
 return (crc^0xffffffff)>>>0;
}
function makeStoredZip(entries){
 const encoder=new TextEncoder(),localParts=[],centralParts=[];let offset=0;
 const now=new Date(),year=Math.max(1980,now.getFullYear()),dosTime=(now.getHours()<<11)|(now.getMinutes()<<5)|(Math.floor(now.getSeconds()/2)),dosDate=((year-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
 for(const entry of entries){
  const name=encoder.encode(entry.name),data=entry.data instanceof Uint8Array?entry.data:new Uint8Array(entry.data),crc=zipCrc32(data);
  const local=new Uint8Array(30+name.length),lv=new DataView(local.buffer);
  lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint16(8,0,true);lv.setUint16(10,dosTime,true);lv.setUint16(12,dosDate,true);lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,name.length,true);lv.setUint16(28,0,true);local.set(name,30);
  localParts.push(local,data);
  const central=new Uint8Array(46+name.length),cv=new DataView(central.buffer);
  cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint16(10,0,true);cv.setUint16(12,dosTime,true);cv.setUint16(14,dosDate,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,name.length,true);cv.setUint16(30,0,true);cv.setUint16(32,0,true);cv.setUint16(34,0,true);cv.setUint16(36,0,true);cv.setUint32(38,0,true);cv.setUint32(42,offset,true);central.set(name,46);centralParts.push(central);
  offset+=local.length+data.length;
 }
 const centralSize=centralParts.reduce((n,x)=>n+x.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);
 ev.setUint32(0,0x06054b50,true);ev.setUint16(4,0,true);ev.setUint16(6,0,true);ev.setUint16(8,entries.length,true);ev.setUint16(10,entries.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);ev.setUint16(20,0,true);
 return new Blob([...localParts,...centralParts,end],{type:'application/zip'});
}
async function fetchAllRows(table,columns){
 const rows=[],pageSize=1000;
 for(let from=0; ; from+=pageSize){
  const {data,error}=await supabase.from(table).select(columns).eq('user_id',currentUser.id).range(from,from+pageSize-1);
  if(error)throw error;rows.push(...(data||[]));if(!data||data.length<pageSize)break;
 }
 return rows;
}
function exportSafePath(value){return String(value||'item').normalize('NFKC').replace(/[^a-zA-Z0-9._-]+/g,'_').replace(/^\.+/,'').slice(0,80)||'item'}
$('export-data').addEventListener('click', async () => {
  if (!supabase || !currentUser) { msg('export-message','Sign in before exporting your data.',true); return; }
  const button=$('export-data');button.disabled=true;msg('export-message','Collecting account records and private attachments…');
  try {
    const [meds,logs,reminders,notes,attachments,profile]=await Promise.all([
      fetchAllRows('medications','id,name,dose,schedule,usual_time,quantity_remaining,refill_threshold,refill_by,created_at'),
      fetchAllRows('medication_logs','id,medication_id,taken_on,medication_name_snapshot,dose_snapshot,schedule_snapshot'),
      fetchAllRows('medication_reminders','id,medication_id,reminder_time,timezone,enabled'),
      fetchAllRows('medication_notes','id,medication_id,notes,category,is_pinned,updated_at'),
      fetchAllRows('medication_note_attachments','id,medication_id,file_name,mime_type,file_size,created_at,storage_path'),
      supabase.from('profiles').select('id,display_name,timezone,updated_at').eq('id',currentUser.id).maybeSingle()
    ]);
    if(profile.error)throw profile.error;
    if(attachments.length>200)throw new Error('This export contains more than 200 attachments. Export fewer attachments first or contact support.');
    const totalBytes=attachments.reduce((n,x)=>n+Number(x.file_size||0),0);
    if(totalBytes>50*1024*1024)throw new Error('Attachments exceed the 50 MB export limit. Remove or export some attachments separately, then try again.');
    const medicationById=new Map(meds.map(m=>[m.id,m]));
    const entries=[],attachmentManifest=[];let downloadedBytes=0;
    for(let i=0;i<attachments.length;i++){
      const item=attachments[i];msg('export-message',`Downloading private attachment ${i+1} of ${attachments.length}…`);
      const {data,error}=await supabase.storage.from(NOTE_ATTACHMENT_BUCKET).download(item.storage_path);
      if(error)throw new Error(`Could not download ${item.file_name}: ${error.message}`);
      const bytes=new Uint8Array(await data.arrayBuffer());downloadedBytes+=bytes.length;
      if(downloadedBytes>50*1024*1024)throw new Error('Downloaded attachments exceed the 50 MB export limit.');
      const medication=medicationById.get(item.medication_id),folder=exportSafePath(medication?.name||item.medication_id);
      const archivePath=`attachments/${folder}/${item.id}_${exportSafePath(item.file_name)}`;
      entries.push({name:archivePath,data:bytes});
      attachmentManifest.push({id:item.id,medicationId:item.medication_id,fileName:item.file_name,mimeType:item.mime_type,fileSize:bytes.length,createdAt:item.created_at,archivePath});
    }
    const manifest={
      product:'MedTrack',exportVersion:2,exportedAt:new Date().toISOString(),
      account:{email:currentUser.email||null,userId:currentUser.id},profile:profile.data||null,
      medications:meds,medicationCheckoffs:logs,reminderSchedules:reminders,medicationNotes:notes,
      noteAttachments:attachmentManifest,
      note:'Check-offs are user-reported records and do not verify that a dose was taken. This export is not medical advice. Attachments are included as files under the attachments/ folder.'
    };
    entries.unshift({name:'manifest.json',data:new TextEncoder().encode(JSON.stringify(manifest,null,2))});
    const blob=makeStoredZip(entries),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download=`medtrack-export-${localDate()}.zip`;document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    msg('export-message',`Export ready: ${meds.length} medications, ${notes.length} notes, ${logs.length} check-offs, and ${attachments.length} attachments. Store the ZIP somewhere private and secure.`);
  } catch(error) {
    msg('export-message',`Export failed: ${error.message||'Unable to retrieve account data.'}`,true);
  } finally { button.disabled=false; }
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


/* Milestone 16: date-range history reports and CSV export. */
let historyReportRows=[];
function reportCsvCell(value){
 let s=String(value??"");
 // Guard spreadsheet formula injection before applying CSV quoting.
 if(/^[\s]*[=+\-@]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
function downloadHistoryCsv(){
 if(!historyReportRows.length){msg("history-report-status","Run a report with matching records before exporting.",true);return}
 const byId=new Map(medications.map(m=>[m.id,m]));
 const rows=[["date","medication_name","dose","schedule","medication_id"]];
 for(const log of historyReportRows){
  const med=byId.get(log.medication_id);
  rows.push([log.taken_on,log.medication_name_snapshot||med?.name||"Medication",log.dose_snapshot||med?.dose||"",log.schedule_snapshot||med?.schedule||"",log.medication_id||""]);
 }
 const csv="\uFEFF"+rows.map(row=>row.map(reportCsvCell).join(",")).join("\r\n");
 const blob=new Blob([csv],{type:"text/csv;charset=utf-8"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=`medtrack-history-${$("history-report-start").value}-to-${$("history-report-end").value}.csv`;
 document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
}
async function runHistoryReport(){
 const start=$("history-report-start").value,end=$("history-report-end").value,medicationId=$("history-report-medication").value||"all";
 const status=$("history-report-status"),results=$("history-report-results"),exportButton=$("export-history-csv"),runButton=$("run-history-report");
 historyReportRows=[];exportButton.disabled=true;results.innerHTML="";
 if(!supabase||!currentUser){status.textContent="Sign in to run a history report.";return}
 if(!start||!end||!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)){status.textContent="Enter a valid start and end date.";return}
 if(start>end){status.textContent="The start date must be on or before the end date.";return}
 runButton.disabled=true;status.textContent="Loading matching check-offs…";
 try{
  const pageSize=1000;let offset=0,all=[];
  while(true){
   let query=supabase.from("medication_logs").select("medication_id,taken_on,medication_name_snapshot,dose_snapshot,schedule_snapshot")
    .eq("user_id",currentUser.id).gte("taken_on",start).lte("taken_on",end)
    .order("taken_on",{ascending:true}).range(offset,offset+pageSize-1);
   if(medicationId!=="all")query=query.eq("medication_id",medicationId);
   const {data,error}=await query;
   if(error)throw error;
   const page=data||[];all=all.concat(page);
   if(page.length<pageSize)break;
   offset+=pageSize;
  }
  historyReportRows=all;
  const byId=new Map(medications.map(m=>[m.id,m]));
  status.textContent=`${all.length} check-off${all.length===1?"":"s"} found from ${start} through ${end}.`;
  if(!all.length){results.innerHTML='<p class="empty">No matching check-offs in this date range.</p>';return}
  const counts=new Map();
  for(const log of all){const med=byId.get(log.medication_id);const key=med?.name||"Medication";counts.set(key,(counts.get(key)||0)+1)}
  results.innerHTML='<ul class="history-report-list">'+[...counts.entries()].sort((a,b)=>a[0].localeCompare(b[0])).map(([name,count])=>`<li><strong>${esc(name)}</strong><span>${count} check-off${count===1?"":"s"}</span></li>`).join("")+'</ul>';
  exportButton.disabled=false;
 }catch(error){
  historyReportRows=[];status.textContent=error?.message||"The report could not be loaded.";results.innerHTML="";
 }finally{runButton.disabled=false}
}
(function initHistoryReport(){
 const today=localDate(),start=new Date();start.setDate(start.getDate()-29);
 $("history-report-start").value=localDate(start);
 $("history-report-end").value=today;
 $("run-history-report").addEventListener("click",runHistoryReport);
 $("export-history-csv").addEventListener("click",downloadHistoryCsv);
 for(const id of ["history-report-start","history-report-end","history-report-medication"]){
  $(id).addEventListener("change",()=>{historyReportRows=[];$("export-history-csv").disabled=true;$("history-report-results").innerHTML="";$("history-report-status").textContent="Filters changed. Run the report again to refresh results."});
 }
})();


/* Milestone 18: medication change timeline. The database trigger writes audit rows. */
async function loadMedicationChangeTimeline(){
 const status=$("change-history-status"),results=$("change-history-results"),button=$("load-change-history");
 if(!supabase||!currentUser){status.textContent="Sign in to view medication changes.";return}
 const medicationId=$("change-history-medication").value||"all";
 button.disabled=true;status.textContent="Loading saved changes…";results.innerHTML="";
 try{
  let query=supabase.from("medication_change_history")
   .select("id,medication_id,changed_at,old_name,new_name,old_dose,new_dose,old_schedule,new_schedule,old_usual_time,new_usual_time,change_reason")
   .eq("user_id",currentUser.id).order("changed_at",{ascending:false}).limit(500);
  if(medicationId!=="all")query=query.eq("medication_id",medicationId);
  const {data,error}=await query;
  if(error)throw error;
  const rows=data||[];
  if(!rows.length){status.textContent="No medication changes found for this selection.";return}
  status.textContent=`Showing ${rows.length} recent change${rows.length===1?"":"s"}.`;
  results.innerHTML=rows.map(row=>{
   const when=new Date(row.changed_at).toLocaleString();
   const items=[
    ["Name",row.old_name,row.new_name],
    ["Dose",row.old_dose,row.new_dose],
    ["Schedule",row.old_schedule,row.new_schedule],
    ["Usual time",row.old_usual_time,row.new_usual_time]
   ].filter(([,before,after])=>before!==after)
    .map(([label,before,after])=>`<li><span class="muted">${label}:</span> ${esc(before||"—")} → ${esc(after||"—")}</li>`).join("");
   return `<article class="history-report-row"><h4>${esc(row.new_name||row.old_name||"Medication")} <span class="muted">· ${esc(when)}</span></h4><ul>${items||"<li>Medication record updated.</li>"}</ul>${row.change_reason?`<p class="change-reason"><strong>Reason:</strong> ${esc(row.change_reason)}</p>`:""}</article>`;
  }).join("");
 }catch(error){status.textContent=`Could not load timeline: ${error.message}`;}
 finally{button.disabled=false;}
}
$("load-change-history").addEventListener("click",loadMedicationChangeTimeline);
$("change-history-medication").addEventListener("change",()=>{ $("change-history-results").innerHTML=""; $("change-history-status").textContent="Selection changed. Load the timeline to refresh."; });

$("med-notes-form").addEventListener("submit",async e=>{
 e.preventDefault();
 if(!currentUser||!editingNotesMedicationId)return;
 const id=editingNotesMedicationId;
 const notes=$("med-notes-text").value.trim();
 $("save-med-notes").disabled=true;
 msg("med-notes-message","Saving…");
 const {error}=await supabase.from("medication_notes").upsert(
  {user_id:currentUser.id,medication_id:id,notes,
   category:$("med-notes-category").value,
   is_pinned:$("med-notes-pinned").checked},
  {onConflict:"medication_id"}
 );
 $("save-med-notes").disabled=false;
 if(error){msg("med-notes-message",error.message,true);return}
 msg("med-notes-message","Notes saved.");
 await loadMedicationNotesOverview();
});
$("cancel-med-notes").addEventListener("click",closeMedicationNotes);
$("upload-med-note-file").addEventListener("click",uploadMedicationNoteAttachment);
$("med-note-attachments-list").addEventListener("click",async e=>{
 const download=e.target.closest("button[data-download-note-attachment]");
 const remove=e.target.closest("button[data-delete-note-attachment]");
 if(download)await downloadMedicationNoteAttachment(download.dataset.downloadNoteAttachment);
 if(remove)await deleteMedicationNoteAttachment(remove.dataset.deleteNoteAttachment);
});
$("refresh-medication-notes").addEventListener("click",loadMedicationNotesOverview);
$("medication-notes-search").addEventListener("input",renderMedicationNotesOverview);\n$("medication-notes-category-filter").addEventListener("change",renderMedicationNotesOverview);
$("medication-notes-overview-results").addEventListener("click",async e=>{
 const b=e.target.closest("button[data-open-medication-note]");
 if(b)await openMedicationNotes(b.dataset.openMedicationNote);
});

