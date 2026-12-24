const today = () => API.day();
const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const rupees = n => "₹" + Number(n).toLocaleString("en-IN");
let D = {requests:[],members:[],scans:[],payments:[],notices:[],holidays:[],ratings:[],menu:[]}, current;

let prices = {price_one:0, price_two:0, online_pay:false};
const paidTotal = m => D.payments.filter(p => p.member_id===m.id).reduce((a,p) => a+Number(p.amount), 0);
const due = m => Math.max(0, Number(m.fee||0) - paidTotal(m));
const price = meals => Number((meals===2 ? prices.price_two : prices.price_one) || 0);
const state = m => !m.active ? "Stopped" : m.end_date < today() ? "Expired" : m.start_date > today() ? "Upcoming" : "Active";
const planText = m => m.meals_per_day===2 ? "2 a day" : "1 a day, " + (m.one_meal_slot==="any" ? "either meal" : m.one_meal_slot+" only");
const tile = (label, value) => `<div class="card"><label>${label}</label><div class="stat">${value}</div></div>`;
const empty = t => `<li><small>${t}</small></li>`;
const paid = m => `${rupees(paidTotal(m))} of ${rupees(m.fee||0)}<br>`
  + (due(m) > 0 ? `<b class="bad">${rupees(due(m))} left</b><br><button class="small" data-a="collect" data-id="${m.id}">Collect</button>` : `<span class="good">Fully paid</span>`);
const chip = m => m.tag ? `<span class="tag label">${esc(m.tag)}</span>` : "";
const link = m => new URL("card.html#" + m.qr_token, location.href).href;

async function load(){
  const from = API.add(today(), -31);
  const [requests,members,scans,payments,notices,holidays,ratings,menu] = await Promise.all(
    [API.payRequests(), API.members(), API.scans(from), API.payments(), API.notices(), API.holidays(), API.ratings(), API.menu()]);
  D = {requests,members,scans,payments,notices,holidays,ratings,menu};
  render();
}

function render(){
  const t = today(), now = D.scans.filter(s => s.meal_date===t), by = Object.fromEntries(D.members.map(m => [m.id,m]));
  const month = D.payments.filter(p => p.paid_on.slice(0,7)===t.slice(0,7)).reduce((a,p) => a+Number(p.amount), 0);
  // who is expected today, by plan
  const active = D.members.filter(m => state(m)==="Active");
  const two = active.filter(m => m.meals_per_day===2), one = active.filter(m => m.meals_per_day===1);
  const only = k => one.filter(m => m.one_meal_slot===k).length;
  const holiday = D.holidays.some(h => h.day===t);
  const canEat = (m,k) => m.meals_per_day===2 || m.one_meal_slot===k || m.one_meal_slot==="any";
  $("#planStats").innerHTML = tile("Two-time students", two.length)
    + tile("One-time students", `${one.length}<br><small>${only("lunch")} lunch only, ${only("dinner")} dinner only, ${only("any")} either</small>`)
    + ["lunch","dinner"].map(k => tile(`Students for ${k}`, `${two.length + only(k)}<br><small>${only("any") ? `plus ${only("any")} who can pick either` : "as per their plans"}</small>`)).join("");

  // pending lists: an "either" student drops off both lists after eating once
  $("#holidayNote").classList.toggle("hidden", !holiday);
  for (const k of ["lunch","dinner"]){
    const left = holiday ? [] : active.filter(m => canEat(m,k) && !now.some(s => s.member_id===m.id && (s.slot===k || m.meals_per_day===1)));
    $(`#${k}LeftTitle`).textContent = `Not had ${k} today (${left.length})`;
    $(`#${k}Left`).innerHTML = left.map(m => `<li><span>${esc(m.name)} ${chip(m)}<br><small>${esc(m.roll_no)} ${esc(m.phone)}</small></span><small>${planText(m)}</small></li>`).join("")
      || empty(holiday ? "Mess holiday." : "No one is pending.");
  }

  $("#stats").innerHTML = tile("Active members", active.length) + tile("Lunch served today", now.filter(s => s.slot==="lunch").length)
    + tile("Dinner served today", now.filter(s => s.slot==="dinner").length) + tile("Collected this month", rupees(month)) + tile("Left to collect", rupees(D.members.reduce((a,m) => a+due(m), 0)));

  const days = Array.from({length:7}, (_,i) => API.add(t, i-6));
  const counts = days.map(d => ["lunch","dinner"].map(k => D.scans.filter(s => s.meal_date===d && s.slot===k).length));
  const max = Math.max(1, ...counts.flat()), wd = d => new Date(d+"T00:00:00Z").toLocaleDateString("en-GB",{weekday:"short",timeZone:"UTC"});
  $("#chart").innerHTML = days.map((d,i) => `<div title="${wd(d)}: lunch ${counts[i][0]}, dinner ${counts[i][1]}"><i class="lunch" style="height:${counts[i][0]/max*100}%"></i><i class="dinner" style="height:${counts[i][1]/max*100}%"></i></div>`).join("");
  $("#axis").innerHTML = days.map(d => `<span>${wd(d)}</span>`).join("");
  $("#chartTable").innerHTML = "<tr><th>Day</th><th>Lunch</th><th>Dinner</th></tr>" + days.map((d,i) => `<tr><td>${nice(d)}</td><td>${counts[i][0]}</td><td>${counts[i][1]}</td></tr>`).join("");

  const soon = D.members.filter(m => m.active && m.end_date <= API.add(t,5) && m.end_date >= API.add(t,-7)).sort((a,b) => a.end_date.localeCompare(b.end_date));
  $("#expiring").innerHTML = soon.map(m => `<li><span>${esc(m.name)}<br><small>${m.end_date<t?"Ended":"Ends"} ${nice(m.end_date)}</small></span><span><button class="small light" data-a="remind" data-id="${m.id}">Remind</button><button class="small" data-a="renew" data-id="${m.id}">Renew</button></span></li>`).join("") || empty("No plans ending in the next 5 days.");
  $("#recent").innerHTML = now.slice().sort((a,b) => b.scanned_at.localeCompare(a.scanned_at)).slice(0,6).map(s => `<li><span>${esc(by[s.member_id]?.name)}</span><small>${s.slot}${s.manual?", marked by hand":""}</small></li>`).join("") || empty("No meals served yet today.");

  // tags already in use: suggestions in the form and a filter with counts
  const tags = [...new Set(D.members.map(m => m.tag).filter(Boolean))].sort();
  const chosen = $("#tagFilter").value;
  $("#tagList").innerHTML = tags.map(x => `<option value="${esc(x)}">`).join("");
  $("#tagFilter").innerHTML = `<option value="">All tags</option>` + tags.map(x => `<option value="${esc(x)}">${esc(x)} (${D.members.filter(m => m.tag===x).length})</option>`).join("");
  $("#tagFilter").value = tags.includes(chosen) ? chosen : "";
  const tf = $("#tagFilter").value;
  const q = $("#search").value.toLowerCase(), f = $("#filter").value;
  $("#rows").innerHTML = D.members.filter(m => (f==="all" || (f==="Due" ? due(m)>0 : state(m)===f)) && (!tf||m.tag===tf) && [m.name,m.roll_no,m.phone,m.tag].join(" ").toLowerCase().includes(q)).map(m => {
    const ate = now.filter(s => s.member_id===m.id).map(s => s.slot).join(", ") || "-", st = state(m);
    return `<tr><td>${esc(m.name)} ${chip(m)}<br><small>${esc(m.roll_no)} ${esc(m.phone)}</small></td><td>${planText(m)}</td>
      <td>${nice(m.end_date)}<br><span class="tag ${st==="Active"?"good":"bad"}">${st}</span></td><td>${paid(m)}</td><td>${ate}</td>
      <td>${[["qr","QR"],["mark","Mark meal"],["renew","Renew"],["leave","Add leave"],["edit","Edit"],["toggle",m.active?"Stop":"Resume"],["newqr","New QR"],["del","Delete"]]
        .map(([a,l]) => `<button class="small light" data-a="${a}" data-id="${m.id}">${l}</button>`).join("")}</td></tr>`;
  }).join("") || `<tr><td colspan="6">No members to show. Add one above.</td></tr>`;

  const total = D.payments.reduce((a,p) => a+Number(p.amount), 0);
  $("#money").innerHTML = tile("This month", rupees(month)) + tile("All time", rupees(total)) + tile("Payments", D.payments.length);
  const waiting = D.requests.filter(r => r.status==="review");
  $("[data-tab=payments]").textContent = waiting.length ? `Payments (${waiting.length})` : "Payments";
  $("#requests").innerHTML = waiting.map(r => `<li><span>${esc(by[r.member_id]?.name)}, ${rupees(r.amount)}<br><small>UPI reference ${esc(r.utr)}</small></span><span><button class="small" data-a="approve" data-id="${r.id}">Approve</button><button class="small light" data-a="reject" data-id="${r.id}">Reject</button></span></li>`).join("") || empty("Nothing to check.");
  $("#payRows").innerHTML = D.payments.slice().sort((a,b) => b.paid_on.localeCompare(a.paid_on)).map(p => `<tr><td>${nice(p.paid_on)}</td><td>${esc(p.member_name)}</td><td>${rupees(p.amount)}</td><td>${esc(p.method)}</td></tr>`).join("") || `<tr><td colspan="4">No payments recorded yet.</td></tr>`;

  $("#notices").innerHTML = D.notices.map(n => `<li><span>${esc(n.message)}<br><small>until ${nice(n.until)}</small></span><button class="small light" data-a="delNotice" data-id="${n.id}">Remove</button></li>`).join("") || empty("No notices posted.");
  $("#holidays").innerHTML = D.holidays.filter(h => h.day>=t).sort((a,b) => a.day.localeCompare(b.day)).map(h => `<li><span>${nice(h.day)}<br><small>${esc(h.note)}</small></span><button class="small light" data-a="delHoliday" data-id="${h.day}">Remove</button></li>`).join("") || empty("No holidays coming up.");

  const avg = D.ratings.length ? (D.ratings.reduce((a,r) => a+r.stars,0)/D.ratings.length).toFixed(1) : "-";
  $("#rateStats").innerHTML = tile("Average rating", avg) + tile("Reviews", D.ratings.length);
  $("#reviews").innerHTML = D.ratings.slice().sort((a,b) => b.meal_date.localeCompare(a.meal_date)).map(r => `<li><span><span style="color:var(--brass2)">${"★".repeat(r.stars)}</span> ${esc(r.comment)}<br><small>${esc(by[r.member_id]?.name)}, ${r.slot}, ${nice(r.meal_date)}</small></span></li>`).join("") || empty("Reviews appear after students rate a meal on their card.");
}

/* the menu form is filled only when the data is first loaded, so typing is not overwritten */
function fillMenu(){
  $("#menuRows").innerHTML = DAYS.map((n,i) => { const r = D.menu.find(x => x.day===i) || {}, s = (MESS.menu[i]||[]);
    return `<div class="grid"><label>${n} lunch<input data-d="${i}" data-k="lunch" value="${esc(r.lunch ?? (s[1]||[]).join(", "))}"></label><label>${n} dinner<input data-d="${i}" data-k="dinner" value="${esc(r.dinner ?? (s[2]||[]).join(", "))}"></label></div>`; }).join("");
}

function tab(name){
  $$("[data-page]").forEach(p => p.classList.toggle("hidden", p.dataset.page!==name));
  $$("[data-tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.tab===name));
}
$$("[data-tab]").forEach(b => b.onclick = () => tab(b.dataset.tab));

function toggleBoxes(){ $("#slotBox").classList.toggle("hidden", $("#meals_per_day").value!=="1"); const editing = !!$("#id").value; $$(".paidBox").forEach(b => b.classList.toggle("hidden", editing)); showLeft(); }
function showLeft(){
  const editing = !!$("#id").value, upi = $("#method").value==="UPI", fee = Number($("#fee").value), amount = Number($("#amount").value);
  $("#amountLabel").textContent = upi ? "Amount to pay now by UPI (₹)" : "Amount paid now (₹)";
  $("#saveMember").textContent = editing ? "Save member" : upi && amount>0 ? "Save and pay by UPI" : "Save member";
  $("#left").innerHTML = editing ? "" : upi && !prices.online_pay ? `<span class="bad">UPI payment is off. Turn it on under Settings.</span>`
    : `Remaining to pay: <b>${rupees(Math.max(0, fee - (upi ? 0 : amount)))}</b>` + (upi && amount>0 ? ` <small>(goes down after you approve the UPI payment)</small>` : "");
}
function fillFee(){ const p = price(Number($("#meals_per_day").value)); $("#fee").value = p || ""; fillAmount(); }
function fillAmount(){ $("#amount").value = $("#fee").value; showLeft(); }
function resetForm(){ $("#memberForm").reset(); $("#id").value=""; $("#formTitle").textContent="Add member"; $("#start_date").value=today(); $("#end_date").value=API.monthEnd(today()); toggleBoxes(); fillFee(); }
$("#meals_per_day").onchange = () => { toggleBoxes(); if (!$("#id").value) fillFee(); };
$("#fee").oninput = () => $("#id").value ? showLeft() : fillAmount();
$("#amount").oninput = showLeft; $("#method").onchange = showLeft;
$("#start_date").onchange = e => { if (e.target.value) $("#end_date").value = API.monthEnd(e.target.value); };
$("#cancel").onclick = resetForm;
$("#search").oninput = render; $("#filter").onchange = render; $("#tagFilter").onchange = render;

function showQR(m){ current = m; $("#qrDue").innerHTML = due(m)>0 ? `<b class="bad">${rupees(due(m))} left to pay</b>` : `<span class="good">Fully paid</span>`; $("#qrUpi").classList.toggle("hidden", !(due(m)>0 && prices.online_pay)); $("#qrName").textContent = m.name; drawQR($("#dqr"), "MESS:"+m.qr_token, 220); $("#qrBox").showModal(); }
const whatsapp = (m, text) => { const a = document.createElement("a"); a.href = `https://wa.me/${m.phone?"91"+m.phone:""}?text=${encodeURIComponent(text)}`; a.target="_blank"; a.rel="noopener"; a.click(); };
$("#close").onclick = () => $("#qrBox").close();
$("#open").onclick = () => location.href = link(current);
$("#wa").onclick = () => whatsapp(current, "Your Matoshree Mess QR card (do not share): " + link(current));
$("#copy").onclick = async () => { try { await navigator.clipboard.writeText(link(current)); $("#copy").textContent = "Copied"; } catch { $("#copy").textContent = "Copy blocked"; } setTimeout(() => $("#copy").textContent="Copy link", 1500); };

const methods = ["Cash","UPI","Card","Bank transfer"];
let upiUrl = "", upiMember;
// opens the YouPI checkout for part or all of what is left to pay
async function payByUpi(m, amount){
  if (!prices.online_pay) return toast("Turn on online payment under Settings first");
  const r = await API.startPayment(m.qr_token, amount);
  if (r.demo){
    const v = await ask({title:`Demo: pay ${rupees(amount)} by UPI`, text:"On your real site a button opens the YouPI checkout with your UPI QR. Type any 12-digit number as the reference.", ok:"Submit reference", fields:[{id:"utr",label:"UPI reference number",required:true}]});
    if (v){ await API.demoReference(m.qr_token, v.utr.slice(0,35), amount); toast("Waiting for your approval under Payments"); await load(); }
    return;
  }
  if (!/^https:\/\//.test(r.url)) return toast("The payment link is not secure");
  upiUrl = r.url; upiMember = m;
  $("#upiTitle").textContent = `${m.name}: ${rupees(amount)}`;
  $("#upiPay").href = r.url; $("#upiPay").textContent = `Pay ${rupees(amount)} by UPI`;
  $("#upiBox").showModal();
}
$("#upiClose").onclick = () => $("#upiBox").close();
$("#upiWa").onclick = () => whatsapp(upiMember, "Matoshree Mess payment link: " + upiUrl);
$("#upiCopy").onclick = async () => { try { await navigator.clipboard.writeText(upiUrl); toast("Link copied"); } catch { toast("Copy blocked"); } };
$("#qrUpi").onclick = async () => { $("#qrBox").close(); await payByUpi(current, due(current)); };

async function collect(m){
  const v = await ask({title:"Collect from "+m.name, text:rupees(due(m))+" left to pay.", ok:"Continue",
    fields:[{id:"amount",label:"Amount (₹)",type:"number",value:due(m),required:true},{id:"method",label:"Paid by",options:methods}]});
  if (!v) return;
  const amount = Number(v.amount);
  if (!(amount>0 && amount<=due(m))) return toast("Enter an amount up to " + rupees(due(m)));
  if (v.method==="UPI") return payByUpi(m, amount);
  await API.addPayment({member_id:m.id, member_name:m.name, amount, method:v.method, paid_on:today()});
  toast(rupees(amount) + " recorded");
}
async function renew(m){
  const running = m.end_date >= today(), from = running ? API.add(m.end_date,1) : today(), to = API.monthEnd(from);
  const fee = price(m.meals_per_day) || "";
  const v = await ask({title:"Renew "+m.name, text:"New end date: "+nice(to)+(due(m)>0 ? `. ${rupees(due(m))} is still left from before.` : ""), ok:"Renew plan",
    fields:[{id:"fee",label:"Fee for this month (₹)",type:"number",value:fee,required:true},{id:"method",label:"Paid by",options:methods},{id:"amount",label:"Amount paid now (₹)",type:"number",value:fee,required:true}]});
  if (!v) return;
  const total = due(m) + Number(v.fee), amount = Number(v.amount);
  if (amount < 0 || amount > total) return toast("Amount can be at most " + rupees(total));
  if (v.method==="UPI" && amount>0 && !prices.online_pay) return toast("Turn on online payment under Settings first");
  // keep the old start date while the plan is running, so today's meals keep working
  await API.updateMember(m.id, {...(running ? {} : {start_date:from}), end_date:to, active:true, fee:Number(m.fee||0)+Number(v.fee)});
  if (amount > 0 && v.method!=="UPI") await API.addPayment({member_id:m.id, member_name:m.name, amount, method:v.method, paid_on:today()});
  await load(); toast("Plan renewed till " + nice(to));
  if (amount > 0 && v.method==="UPI") await payByUpi(D.members.find(x => x.id===m.id), amount);
}

document.body.addEventListener("click", async e => {
  const btn = e.target.closest("[data-a]"); if (!btn) return;
  const {a,id} = btn.dataset, m = D.members.find(x => x.id===id);
  if (a==="delNotice") await API.deleteNotice(id);
  else if (a==="delHoliday") await API.deleteHoliday(id);
  else if (a==="approve" || a==="reject"){
    const r = D.requests.find(x => x.id===id), who = D.members.find(x => x.id===r.member_id)?.name, yes = a==="approve";
    if (!await ask({title:(yes?"Approve ":"Reject ")+rupees(r.amount)+" from "+who+"?", text:yes ? `Check that reference ${r.utr} shows ${rupees(r.amount)} in your bank.${r.kind==="due"?"":" The plan extends by one month."}` : "The plan will not change.", ok:yes?"Money received":"Reject"})) return;
    if (yes){ const res = await API.approvePayment(id); toast(res.extended ? "Plan extended till " + nice(res.end_date) : "Payment recorded"); }
    else { await API.rejectPayment(id); toast("Payment rejected"); }
  }
  else if (a==="qr") return showQR(m);
  else if (a==="remind") return whatsapp(m, `Hello ${m.name}, your Matoshree Mess plan ${m.end_date<today()?"ended":"ends"} on ${nice(m.end_date)}. Please renew at the counter.${due(m)>0?` ${rupees(due(m))} is left to pay.`:""}`);
  else if (a==="renew") await renew(m);
  else if (a==="collect") await collect(m);
  else if (a==="edit"){
    for (const k of ["id","name","phone","roll_no","tag","fee","meals_per_day","one_meal_slot","start_date","end_date"]) $("#"+k).value = m[k] ?? "";
    $("#formTitle").textContent = "Edit " + m.name; toggleBoxes(); return $("#memberForm").scrollIntoView({behavior:"smooth", block:"center"});
  }
  else if (a==="mark"){ if (!await ask({title:"Mark meal for "+m.name, text:"Use this when the student has no phone. The same rules as scanning apply.", ok:"Mark meal"})) return;
    const r = await API.markMeal(id); toast(r.ok ? `${r.slot} marked for ${r.name}` : r.reason); }
  else if (a==="leave"){ const v = await ask({title:"Add leave for "+m.name, text:"The plan end date moves forward by these days.", fields:[{id:"days",label:"Days of leave",type:"number",required:true}], ok:"Extend plan"});
    const n = v && Math.floor(Number(v.days)); if (!(n>0 && n<=60)) return v && toast("Enter 1 to 60 days");
    await API.updateMember(id,{end_date:API.add(m.end_date,n)}); toast(`Plan extended by ${n} days`); }
  else if (a==="toggle") await API.updateMember(id,{active:!m.active});
  else if (a==="newqr"){ if (!await ask({title:"Make a new QR?", text:"The old QR and card link will stop working.", ok:"Make new QR"})) return;
    await API.updateMember(id,{qr_token:crypto.randomUUID().replace(/-/g,"")}); toast("New QR ready"); }
  else if (a==="del"){ if (!await ask({title:"Delete "+m.name+"?", text:"Meal history is removed. Payment records stay.", ok:"Delete"})) return;
    await API.deleteMember(id); toast("Member deleted"); }
  await load();
});

$("#memberForm").onsubmit = async e => {
  e.preventDefault();
  const row = {};
  for (const k of ["name","phone","roll_no","tag","one_meal_slot","start_date","end_date"]) row[k] = $("#"+k).value.trim();
  row.meals_per_day = Number($("#meals_per_day").value);
  if (row.end_date < row.start_date) return toast("End date is before start date");
  row.fee = Number($("#fee").value);
  const id = $("#id").value, amount = Number($("#amount").value), method = $("#method").value;
  if (id){ await API.updateMember(id,row); resetForm(); await load(); return toast("Member updated"); }
  if (amount < 0 || amount > row.fee) return toast("Amount paid cannot be more than the fee");
  if (method==="UPI" && amount>0 && !prices.online_pay) return toast("Turn on online payment under Settings first");
  const m = await API.addMember(row);
  resetForm();
  // UPI money is recorded only after the reference is approved
  if (amount > 0 && method!=="UPI") await API.addPayment({member_id:m.id, member_name:m.name, amount, method, paid_on:today()});
  await load(); toast("Member added");
  if (amount > 0 && method==="UPI") await payByUpi(m, amount); else showQR(m);
};
$("#menuForm").onsubmit = async e => { e.preventDefault();
  const rows = DAYS.map((_,day) => ({day, lunch:$(`[data-d="${day}"][data-k=lunch]`).value.trim(), dinner:$(`[data-d="${day}"][data-k=dinner]`).value.trim()}));
  await API.saveMenu(rows); await load(); toast("Menu saved"); };
$("#noticeForm").onsubmit = async e => { e.preventDefault(); await API.addNotice($("#nMsg").value.trim(), $("#nUntil").value); e.target.reset(); $("#nUntil").value = API.add(today(),7); await load(); toast("Notice posted"); };
$("#holidayForm").onsubmit = async e => { e.preventDefault(); await API.addHoliday($("#hDay").value, $("#hNote").value.trim()); e.target.reset(); await load(); toast("Holiday added"); };
$("#timeForm").onsubmit = async e => { e.preventDefault(); const s = {};
  for (const k of ["lunch_start","lunch_end","dinner_start","dinner_end"]) s[k] = $("#"+k).value;
  if (!(s.lunch_start<s.lunch_end && s.lunch_end<=s.dinner_start && s.dinner_start<s.dinner_end)) return toast("Lunch must end before dinner starts");
  await API.saveSettings(s); toast("Timings saved"); };

$("#payForm").onsubmit = async e => { e.preventDefault();
  prices = {online_pay:$("#online_pay").value==="true", price_one:Number($("#price_one").value), price_two:Number($("#price_two").value)};
  await API.saveSettings(prices); if (!$("#id").value) fillFee();
  toast("Payment settings saved"); };

// CSV: download on a normal website, copy when shown inside a preview frame
const cell = v => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'"+s; return `"${s.replace(/"/g,'""')}"`; };
$$("[data-csv]").forEach(b => b.onclick = async () => {
  const kind = b.dataset.csv, cols = kind==="members" ? ["name","phone","roll_no","tag","meals_per_day","start_date","end_date","active","fee","amount_paid","amount_left"] : ["paid_on","member_name","amount","method"];
  const text = [cols, ...D[kind].map(r => cols.map(c => c==="amount_paid" ? paidTotal(r) : c==="amount_left" ? due(r) : r[c]))].map(r => r.map(cell).join(",")).join("\n");
  if (window.top !== window) { try { await navigator.clipboard.writeText(text); toast("Copied. Paste into Excel or Sheets."); } catch { toast("Export works on your own website."); } return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff"+text],{type:"text/csv"})); a.download = `matoshree-${kind}.csv`; a.click();
});

async function start(){
  const ok = await API.isAdmin();
  $("#login").classList.toggle("hidden", ok); $("#app").classList.toggle("hidden", !ok);
  $("#logout").classList.toggle("hidden", !ok || API.demo); $("#demo").classList.toggle("hidden", !API.demo);
  if (!ok) return;
  const s = await API.settings();
  for (const k of ["lunch_start","lunch_end","dinner_start","dinner_end"]) $("#"+k).value = s[k].slice(0,5);
  prices = s; $("#online_pay").value = String(!!s.online_pay); $("#price_one").value = Number(s.price_one||0); $("#price_two").value = Number(s.price_two||0);
  resetForm(); tab("overview"); await load(); fillMenu(); $("#nUntil").value = API.add(today(),7);
  setInterval(() => load(), 30000);
}
$("#login").onsubmit = async e => { e.preventDefault(); $("#loginMsg").textContent="";
  try { await API.login($("#email").value, $("#password").value); await start(); } catch (err) { $("#loginMsg").textContent = err.message; } };
$("#logout").onclick = async () => { await API.logout(); location.reload(); };
$("#reset").onclick = async () => { if (await ask({title:"Reset demo data?", ok:"Reset"})){ API.reset(); await load(); fillMenu(); } };
start();
