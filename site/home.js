const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
let holidayToday = null;
const NS = "http://www.w3.org/2000/svg";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const animate = !reduce && window.gsap && window.ScrollTrigger;
const fine = matchMedia("(pointer: fine)").matches;

/* ---------- content ---------- */
let times = {lunch: MESS.lunch, dinner: MESS.dinner};
const nice = t => { let [h,m] = t.split(":").map(Number); return `${h%12||12}:${String(m).padStart(2,"0")} ${h<12?"AM":"PM"}`; };
const ist = opt => new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",...opt}).format(new Date());
function showTimes(){
  $("#tLunch").textContent = times.lunch.map(nice).join(" to ");
  $("#tDinner").textContent = times.dinner.map(nice).join(" to ");
  const now = ist({hour:"2-digit",minute:"2-digit",hour12:false});
  const inside = ([a,b]) => now >= a && now < b;
  let text = inside(times.lunch) ? "Lunch is being served now" : inside(times.dinner) ? "Dinner is being served now"
    : now < times.lunch[0] ? "Lunch opens at " + nice(times.lunch[0])
    : now < times.dinner[0] ? "Dinner opens at " + nice(times.dinner[0])
    : "Closed. Lunch opens at " + nice(times.lunch[0]);
  $("#status span").textContent = holidayToday ? "Mess holiday today. " + holidayToday.note : text;
  $("#status").classList.toggle("open", !holidayToday && (inside(times.lunch) || inside(times.dinner)));
}
showTimes(); setInterval(showTimes, 30000);
const weekday = ist({weekday:"long"});
function el(tag, text, parent, cls){ const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; parent.append(e); return e; }
function drawMenu(saved){
  $("#track").innerHTML = "";
  const list = t => t.split(",").map(x => x.trim()).filter(Boolean);
  MESS.menu.forEach(([day, l, d], i) => {
    const row = saved.find(x => x.day === i);
    const c = el("article", "", $("#track"), "daycard" + (day === weekday ? " today" : ""));
    el("h3", day, c);
    [["Lunch", row ? list(row.lunch) : l], ["Dinner", row ? list(row.dinner) : d]].forEach(([n,items]) => { el("h4",n,c); const u = el("ul","",c); items.forEach(x => el("li",x,u)); });
  });
  $("#sample").textContent = !saved.length && MESS.menuIsSample ? "Sample menu. The real dishes can change." : "";
}
drawMenu([]);
// live data set by the admin (or demo data)
API.publicInfo().then(info => {
  if (!info) return;
  times = {lunch:info.lunch, dinner:info.dinner};
  holidayToday = info.holidays.find(h => h.day === API.day()) || null;
  showTimes();
  if (info.menu.length) drawMenu(info.menu);
  info.notices.slice(0,2).forEach(n => el("div", n, $("#notice"), "notice"));
  if (window.ScrollTrigger) ScrollTrigger.refresh();
}).catch(() => {});
MESS.plans.forEach(p => {
  const c = el("div","",$("#cards"),"plan"); el("h3",p.name,c);
  el("div", p.price || "Ask at the counter", c, "price");
  const u = el("ul","",c); p.points.forEach(x => el("li",x,u));
});
$("#marq").innerHTML += $("#marq").innerHTML;

/* ---------- thali ---------- */
const svg = $("#plate svg");
function node(tag, attrs, parent){ const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.append(e); return e; }
svg.innerHTML = `<defs>
 <radialGradient id="steel" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#fff6d8"/><stop offset=".55" stop-color="#c9a45c"/><stop offset=".8" stop-color="#ecd9a4"/><stop offset="1" stop-color="#7d5c28"/></radialGradient>
 <radialGradient id="shine" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></radialGradient></defs>`;
const spin = node("g", {}, svg);
node("circle",{r:250,fill:"url(#steel)"},spin);
node("circle",{r:222,fill:"none",stroke:"#7d5c28","stroke-width":3},spin);
node("circle",{r:214,fill:"none",stroke:"#fff3cc","stroke-width":3,opacity:.7},spin);

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function scatter(g, n, radius, colors, rx, ry){
  for (let i = 0; i < n; i++){
    const a = rnd()*7, r = Math.sqrt(rnd())*radius, x = Math.cos(a)*r, y = Math.sin(a)*r;
    node("ellipse",{cx:x,cy:y,rx,ry,fill:colors[i%colors.length],transform:`rotate(${rnd()*180} ${x} ${y})`},g);
  }
}
function item(name, x, y){
  const pos = node("g",{transform:`translate(${x} ${y})`},spin);
  const g = node("g",{class:"k",tabindex:0,role:"button","aria-label":name},pos);
  const pick = () => { $("#dish").textContent = name; if (animate) gsap.fromTo(g,{scale:1.18},{scale:1,duration:.8,ease:"elastic.out(1,.4)",svgOrigin:"0 0"}); };
  g.addEventListener("click", pick); g.addEventListener("keydown", e => e.key === "Enter" && pick());
  return g;
}
function bowl(name, angle, color, bits){
  const a = angle*Math.PI/180, g = item(name, Math.cos(a)*152, Math.sin(a)*152);
  node("circle",{r:56,fill:"url(#steel)",stroke:"#7d5c28","stroke-width":2},g);
  node("circle",{r:45,fill:color},g);
  scatter(g, 16, 34, bits, 6, 4);
  node("circle",{r:45,fill:"url(#shine)"},g);
}
bowl("वरण · Varan", -150, "#e8a90c", ["#f5c542","#c98500","#2f6b2a"]);
bowl("भाजी · Bhaji", -95, "#8a5a18", ["#d99a2b","#4f7d2c","#e8c45a"]);
bowl("आमटी · Amti", -40, "#a5341c", ["#d65a2c","#7c1f12","#3f7030"]);
bowl("दही · Dahi", 12, "#f6f4ea", ["#ffffff","#ebe8da"]);
const rice = item("भात · Bhaat", 35, 70);
node("ellipse",{rx:74,ry:66,fill:"#f3f1e6"},rice);
scatter(rice, 230, 62, ["#ffffff","#fffdf2","#e6e2d0"], 7, 2.6);
node("circle",{cx:-6,cy:-8,r:17,fill:"#eab018",opacity:.92},rice);
const roti = item("पोळी · Chapati", -105, 62);
[[10,12],[0,0],[-8,-13]].forEach(([x,y]) => {
  node("circle",{cx:x,cy:y,r:74,fill:"#e3b469",stroke:"#b98438","stroke-width":2},roti);
});
for (let i = 0; i < 22; i++) node("ellipse",{cx:-8+(rnd()-.5)*105,cy:-13+(rnd()-.5)*105,rx:3+rnd()*7,ry:2+rnd()*5,fill:"#8d551f",opacity:.55},roti);
const lemon = item("लिंबू · Limbu", -25, -40);
node("circle",{r:27,fill:"#f3d21f"},lemon); node("circle",{r:22,fill:"#fbeb83"},lemon);
for (let i = 0; i < 8; i++) node("line",{x2:21*Math.cos(i*.785),y2:21*Math.sin(i*.785),stroke:"#fffbe0","stroke-width":2.5},lemon);
const pickle = item("लोणचं · Lonche", 135, 68);
scatter(pickle, 26, 20, ["#a8231a","#c9431c","#8b1a12","#d9a02a"], 11, 8);

/* drag to spin */
let angle = 0, speed = reduce ? 0 : .06, lastX = null, scrollTurn = 0;
const plate = $("#plate");
plate.addEventListener("pointerdown", e => lastX = e.clientX);
addEventListener("pointerup", () => lastX = null); addEventListener("pointercancel", () => lastX = null);
addEventListener("pointermove", e => { if (lastX !== null){ speed = (e.clientX - lastX)*.35; angle += speed; lastX = e.clientX; } });

/* steam */
const cv = $("#steam"), cx = cv.getContext("2d");
let puffs = [], seen = true;
new IntersectionObserver(([e]) => seen = e.isIntersecting).observe(plate);
function frame(){
  if (lastX === null) speed += ((reduce ? 0 : .06) - speed) * .04, angle += speed;
  spin.setAttribute("transform", `rotate(${angle + scrollTurn})`);
  if (seen && !reduce){
    const w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== w || cv.height !== h) cv.width = w, cv.height = h;
    cx.clearRect(0,0,w,h);
    if (puffs.length < 34 && Math.random() < .2) puffs.push({x:w*(.42+Math.random()*.2), y:h*(.55+Math.random()*.12), t:0});
    puffs = puffs.filter(p => p.t < 1);
    for (const p of puffs){
      p.t += .005; p.y -= .9; p.x += Math.sin(p.t*9)*.5;
      const r = 8 + p.t*38, g = cx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      g.addColorStop(0,`rgba(255,255,255,${.17*Math.sin(p.t*Math.PI)})`); g.addColorStop(1,"rgba(255,255,255,0)");
      cx.fillStyle = g; cx.fillRect(p.x-r,p.y-r,r*2,r*2);
    }
  }
  requestAnimationFrame(frame);
}
frame();

/* decorative QR pattern */
const q = $("#fakeqr");
for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++){
  const corner = [[0,0],[14,0],[0,14]].find(([a,b]) => x>=a-1 && x<a+8 && y>=b-1 && y<b+8);
  let on = rnd() > .52;
  if (corner){ const dx = x-corner[0], dy = y-corner[1], d = Math.max(Math.abs(dx-3), Math.abs(dy-3)); on = d <= 3 && d !== 2; }
  if (on) node("rect",{x,y,width:1.02,height:1.02,fill:"#17080f"},q);
}
function step(i){
  $$(".steps li").forEach((li,n) => li.classList.toggle("on", n === i));
  const p = $("#phone"); p.classList.toggle("scan", i === 1); p.classList.toggle("ok", i === 2);
  $("#pTitle").textContent = ["Your mess card","Scanning","Allowed"][i];
  $("#pText").textContent = ["Waiting for meal time","Hold steady","Enjoy your meal"][i];
}

addEventListener("scroll", () => $("nav").classList.toggle("solid", scrollY > 40), {passive:true});

/* ---------- motion ---------- */
if (animate){
  document.documentElement.classList.add("anim");
  gsap.registerPlugin(ScrollTrigger);

  if (window.Lenis){
    const lenis = new Lenis({anchors:{offset:0}});
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t*1000)); gsap.ticker.lagSmoothing(0);
  }

  const h = $("#headline");
  h.setAttribute("aria-label", h.textContent);
  h.innerHTML = h.textContent.split(" ").map(w => `<span class="w" aria-hidden="true"><i>${w}</i></span>`).join(" ");
  gsap.timeline()
    .from("#loader span",{yPercent:60,opacity:0,duration:.6,ease:"power3.out"})
    .to("#loader",{yPercent:-100,duration:.8,ease:"expo.inOut"},"+=.25")
    .set("#loader",{display:"none"})
    .from("#headline i",{yPercent:110,duration:1,stagger:.09,ease:"expo.out"},"-=.3")
    .from("#plate",{scale:.6,rotate:-60,opacity:0,duration:1.4,ease:"expo.out"},"<")
    .from(".k",{scale:0,svgOrigin:"0 0",duration:.7,stagger:.07,ease:"back.out(1.8)"},"<.3");

  ScrollTrigger.create({trigger:".hero",start:"top top",end:"bottom top",onUpdate:s => scrollTurn = s.progress*140});

  const marq = gsap.to("#marq",{xPercent:-50,duration:28,ease:"none",repeat:-1});
  ScrollTrigger.create({onUpdate:s => gsap.fromTo(marq,{timeScale:1+Math.min(Math.abs(s.getVelocity())/300,5)},{timeScale:1,duration:.8,overwrite:true})});

  /* lunch turns into dinner */
  gsap.timeline({scrollTrigger:{trigger:".day",start:"top top",end:"+=130%",pin:true,scrub:1}})
    .fromTo("#sun",{x:() => -innerWidth*.42, y:() => innerHeight*.1},{x:0,y:() => -innerHeight*.34,ease:"sine.out"},0)
    .to("#sun",{x:() => innerWidth*.42,y:() => innerHeight*.1,ease:"sine.in"},.5)
    .to(".day",{backgroundColor:"#17080f",color:"#f5efe3",duration:.3},.55)
    .to("#sun",{backgroundColor:"#e8ecff",boxShadow:"0 0 70px 20px rgba(200,210,255,.45)",duration:.3},.55);

  const mm = gsap.matchMedia();
  mm.add("(min-width: 861px)", () => {
    const track = $("#track"), week = $("#week");
    week.classList.add("pinned");
    const dist = () => Math.max(0, track.scrollWidth - innerWidth);
    gsap.to(track,{x:() => -dist(),ease:"none",scrollTrigger:{trigger:week,start:"top top",end:() => "+=" + dist(),pin:true,scrub:1,invalidateOnRefresh:true}});
    return () => week.classList.remove("pinned");
  });

  $$(".steps li").forEach((li,i) => ScrollTrigger.create({trigger:li,start:"top 62%",end:"bottom 62%",onToggle:s => s.isActive && step(i)}));
  gsap.from(".plan",{y:90,rotateX:-35,opacity:0,stagger:.15,duration:1,ease:"power3.out",scrollTrigger:{trigger:"#cards",start:"top 85%"}});
  gsap.from("#big",{yPercent:80,ease:"none",scrollTrigger:{trigger:"footer",start:"top bottom",end:"bottom bottom",scrub:true}});

  if (fine){
    const cur = $("#cursor"); cur.style.display = "block";
    const x = gsap.quickTo(cur,"x",{duration:.25}), y = gsap.quickTo(cur,"y",{duration:.25});
    addEventListener("pointermove", e => { cur.style.opacity = 1; x(e.clientX); y(e.clientY);
      gsap.to(cur,{scale:e.target.closest("a,.k,.plan") ? 1.7 : 1,duration:.2,overwrite:"auto"}); });
    $$(".magnetic").forEach(b => {
      b.addEventListener("pointermove", e => { const r = b.getBoundingClientRect();
        gsap.to(b,{x:(e.clientX-r.left-r.width/2)*.3,y:(e.clientY-r.top-r.height/2)*.5,duration:.3}); });
      b.addEventListener("pointerleave", () => gsap.to(b,{x:0,y:0,duration:.7,ease:"elastic.out(1,.35)"}));
    });
    $$(".plan").forEach(c => {
      c.addEventListener("pointermove", e => { const r = c.getBoundingClientRect(), px = e.clientX-r.left, py = e.clientY-r.top;
        c.style.setProperty("--x",px+"px"); c.style.setProperty("--y",py+"px");
        gsap.to(c,{rotateY:(px/r.width-.5)*14,rotateX:(.5-py/r.height)*14,duration:.4}); });
      c.addEventListener("pointerleave", () => { c.style.setProperty("--x","-300px"); gsap.to(c,{rotateX:0,rotateY:0,duration:.6}); });
    });
  }
  document.fonts.ready.then(() => ScrollTrigger.refresh());
}
