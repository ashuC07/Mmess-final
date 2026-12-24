let busy = false, members = [], live;

function beep(ok){ try { const a = beep.ctx || (beep.ctx = new AudioContext()), o = a.createOscillator(), g = a.createGain();
  o.frequency.value = ok ? 880 : 220; g.gain.value = .15; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + (ok?.15:.5)); } catch {} }
function show(r){
  $("#result").className = r.ok ? "ok" : "no";
  $("#mark").textContent = r.ok ? "✔" : "✖";
  $("#rTitle").textContent = r.ok ? "Allowed" : "Not allowed";
  $("#rName").textContent = r.name || "";
  $("#rInfo").textContent = r.ok ? `${r.slot === "lunch" ? "Lunch" : "Dinner"}. ${[r.roll, r.tag].filter(Boolean).join(", ")}. Valid till ${r.valid_till}` : r.reason;
  beep(r.ok); if (navigator.vibrate) navigator.vibrate(r.ok ? 150 : [200,100,200]);
  counts();
}
async function run(job){
  if (busy) return; busy = true;
  try { show(await job()); } catch (e) { show({ok:false, reason:"Not checked. " + e.message}); }
}
const onScan = text => run(async () => text.startsWith("MESS:") ? API.scan(text.slice(5)) : {ok:false, reason:"Not a mess QR"});
$("#next").onclick = () => { $("#result").className = "hidden"; busy = false; };

async function counts(){
  const t = API.day(), s = await API.scans(t);
  $("#nL").textContent = s.filter(x => x.slot==="lunch").length; $("#nD").textContent = s.filter(x => x.slot==="dinner").length;
}
function find(){
  const q = $("#find").value.trim().toLowerCase();
  const list = q ? members.filter(m => (m.name+" "+(m.roll_no||"")+" "+(m.tag||"")).toLowerCase().includes(q)).slice(0,6) : API.demo ? members : [];
  $("#found").innerHTML = list.map(m => `<li><span>${esc(m.name)}<br><small>${esc([m.roll_no, m.tag].filter(Boolean).join(", "))}</small></span><button class="small" data-id="${m.id}">${API.demo?"Scan":"Mark meal"}</button></li>`).join("") || (q ? "<li><small>No student found.</small></li>" : "");
}
$("#find").oninput = find;
$("#found").onclick = async e => {
  const m = members.find(x => x.id === e.target.dataset.id); if (!m) return;
  if (API.demo) return run(() => API.scan(m.qr_token));
  if (await ask({title:"Mark meal for "+m.name+"?", text:"Check that this is the right student.", ok:"Mark meal"})) run(() => API.markMeal(m.id));
};
$("#camera").onclick = async () => {
  if (!window.Html5Qrcode) return toast("Scanner could not load. Check your internet.");
  if (live) return;
  live = new Html5Qrcode("reader");
  try { await live.start({facingMode:"environment"}, {fps:10, qrbox:230}, onScan); $("#camera").classList.add("hidden"); $("#hint").textContent = "Point at the student's QR"; }
  catch (e) { live = null; $("#hint").textContent = "Camera not available here. Open this page on https and allow the camera, or choose a photo."; }
};
$("#photo").onchange = async e => {
  const f = e.target.files[0]; if (!f || !window.Html5Qrcode) return;
  try { onScan(await new Html5Qrcode("photoBox").scanFile(f, false)); } catch { toast("No QR found in that photo"); }
  e.target.value = "";
};
if (API.demo) $("#pretend").onchange = e => API.pretend(e.target.value);

async function start(){
  const ok = await API.isAdmin();
  $("#login").classList.toggle("hidden", ok); $("#app").classList.toggle("hidden", !ok);
  $("#logout").classList.toggle("hidden", !ok || API.demo);
  $("#demo").classList.toggle("hidden", !API.demo); $("#demoBox").classList.toggle("hidden", !API.demo);
  if (!ok) return;
  members = await API.members(); find(); counts();
  setInterval(async () => { members = await API.members(); counts(); }, 60000);
}
$("#login").onsubmit = async e => { e.preventDefault(); $("#msg").textContent="";
  try { await API.login($("#email").value, $("#password").value); await start(); } catch (err) { $("#msg").textContent = err.message; } };
$("#logout").onclick = async () => { await API.logout(); location.reload(); };
start();
