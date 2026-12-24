// Small helpers shared by admin, card and scanner
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nice = d => new Date(d+"T00:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
const clock = t => { const [h,m] = t.split(":").map(Number); return `${h%12||12}:${String(m).padStart(2,"0")} ${h<12?"AM":"PM"}`; };
let toastTimer;
function toast(msg){ let t = $("#toast"); if (!t){ t = document.createElement("div"); t.id="toast"; t.setAttribute("role","status"); document.body.append(t); }
  t.textContent = msg; t.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("show"), 2800); }
addEventListener("unhandledrejection", e => toast(e.reason && e.reason.message || "Something went wrong. Try again."));
// dialog with optional fields. Resolves to the values, or null if cancelled.
function ask({title, text="", fields=[], ok="Save"}){
  return new Promise(done => {
    const d = document.createElement("dialog");
    d.innerHTML = `<form><h2>${esc(title)}</h2>${text?`<p>${esc(text)}</p>`:""}${fields.map(f => `<label>${esc(f.label)}${f.options
      ? `<select name="${f.id}">${f.options.map(o => `<option>${esc(o)}</option>`).join("")}</select>`
      : `<input name="${f.id}" type="${f.type||"text"}" value="${esc(f.value)}" ${f.type==="number"?'min="0" step="any"':""} ${f.required?"required":""}>`}</label>`).join("")}
      <div class="row"><button>${esc(ok)}</button><button type="button" class="light">Cancel</button></div></form>`;
    const close = v => { d.close(); d.remove(); done(v); };
    d.querySelector("form").onsubmit = e => { e.preventDefault(); close(Object.fromEntries(new FormData(e.target))); };
    d.querySelector(".light").onclick = () => close(null);
    d.oncancel = e => { e.preventDefault(); close(null); };
    document.body.append(d); d.showModal();
  });
}
function drawQR(box, text, size){ box.innerHTML = ""; if (window.QRCode) new QRCode(box, {text, width:size, height:size, colorDark:"#17080f"}); else box.textContent = "QR could not load. Check your internet."; }
