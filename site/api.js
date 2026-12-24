// Data layer. Real mode uses Supabase. Until config.js is filled in, DEMO mode
// keeps sample data in this browser only, so every screen can be tried.
window.API = (() => {
  const demo = SUPABASE_URL.includes("YOUR-PROJECT");
  const day = (d = new Date()) => d.toLocaleDateString("en-CA", {timeZone:"Asia/Kolkata"});
  const add = (s, n) => { const x = new Date(s+"T00:00:00Z"); x.setUTCDate(x.getUTCDate()+n); return x.toISOString().slice(0,10); };
  // last day of a one month plan starting on s
  const monthEnd = s => {
    const [y,m,d] = s.split("-").map(Number), last = new Date(Date.UTC(y,m+1,0)).getUTCDate();
    const x = new Date(Date.UTC(y,m,Math.min(d,last))); if (d <= last) x.setUTCDate(x.getUTCDate()-1);
    return x.toISOString().slice(0,10);
  };
  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,"0")).join("");
  const util = {demo, day, add, monthEnd};

  if (!demo) {
    const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    const q = r => { if (r.error) throw new Error(r.error.message); return r.data; };
    const all = async (t, order, filter) => {           // Supabase returns max 1000 rows per request
      let out = [];
      for (let i = 0;; i += 1000) {
        let r = db.from(t).select("*"); if (filter) r = filter(r);
        const rows = q(await r.order(order).range(i, i+999)); out = out.concat(rows);
        if (rows.length < 1000) return out;
      }
    };
    const rpc = async (n, a) => q(await db.rpc(n, a));
    return {...util,
      isAdmin: async () => !!(await db.auth.getSession()).data.session && (await rpc("is_admin")) === true,
      login: async (email, password) => { q(await db.auth.signInWithPassword({email,password}));
        if ((await rpc("is_admin")) !== true) { await db.auth.signOut(); throw new Error("This account is not an admin."); } },
      logout: () => db.auth.signOut(),
      settings: async () => q(await db.from("settings").select("*").eq("id",1).single()),
      saveSettings: async s => q(await db.from("settings").update(s).eq("id",1)),
      members: () => all("members","name"),
      addMember: async row => q(await db.from("members").insert(row).select().single()),
      updateMember: async (id, patch) => q(await db.from("members").update(patch).eq("id",id)),
      deleteMember: async id => q(await db.from("members").delete().eq("id",id)),
      scans: from => all("scans","id", r => r.gte("meal_date",from)),
      payments: () => all("payments","created_at"),
      addPayment: async p => q(await db.from("payments").insert(p)),
      menu: () => all("menu","day"),
      saveMenu: async rows => q(await db.from("menu").upsert(rows)),
      notices: () => all("notices","created_at"),
      addNotice: async (message, until) => q(await db.from("notices").insert({message,until})),
      deleteNotice: async id => q(await db.from("notices").delete().eq("id",id)),
      holidays: () => all("holidays","day"),
      addHoliday: async (d, note) => q(await db.from("holidays").upsert({day:d,note})),
      deleteHoliday: async d => q(await db.from("holidays").delete().eq("day",d)),
      ratings: () => all("ratings","meal_date"),
      scan: token => rpc("scan_qr", {p_token:token}),
      markMeal: id => rpc("mark_meal", {p_id:id}),
      card: token => rpc("get_card", {p_token:token}),
      rate: (token, slot, stars, comment) => rpc("rate_meal", {p_token:token,p_slot:slot,p_stars:stars,p_comment:comment}),
      publicInfo: () => rpc("public_info"),
      // returns the gateway checkout page to open
      startPayment: async (token, amount) => { const r = await db.functions.invoke("create-payment", {body: amount === undefined ? {token} : {token, amount}});
        if (r.error) { let msg = "Could not start the payment. Try again."; try { msg = (await r.error.context.json()).error || msg; } catch {} throw new Error(msg); }
        return r.data; },
      payRequests: () => all("pay_requests","created_at"),
      approvePayment: id => rpc("approve_payment", {p_id:id}),
      rejectPayment: id => rpc("reject_payment", {p_id:id})
    };
  }

  /* ---------- demo mode ---------- */
  const KEY = "matoshree-demo-v3";
  // same rule as the database function pay_quote
  const quote = (s, m) => { const x = s.settings, price = Number((m.meals_per_day===2 ? x.price_two : x.price_one) || 0);
    const balance = Math.max(0, Number(m.fee||0) - s.payments.filter(p => p.member_id===m.id).reduce((a,p) => a+Number(p.amount), 0));
    return {balance, kind: balance>0 ? "due" : "renew", amount: balance>0 ? balance : price, enabled: !!x.online_pay && (balance>0 || price>0)}; };
  let memory = null;
  function seed() {
    const t = day(), names = ["Aarav (demo)","Sneha (demo)","Omkar (demo)","Pooja (demo)","Rohit (demo)","Tanvi (demo)"];
    const members = names.map((name,i) => ({id:uid(), name, phone:"", roll_no:"D-"+(101+i), tag:["Demo College A","Demo College B","Working"][i%3], meals_per_day:i%3===2?1:2,
      one_meal_slot:i===5?"dinner":i===2?"lunch":"any", start_date:add(t,-20), end_date:add(t,[10,9,3,12,-2,25][i]), active:true, qr_token:uid()}));
    const scans = [], payments = [];
    for (let back = 6; back >= 1; back--) members.forEach((m,i) => ["lunch","dinner"].forEach((slot,k) => {
      if ((back+i+k)%4 && (m.meals_per_day===2 || k === (i===5?1:0)) && add(t,-back) <= m.end_date)
        scans.push({member_id:m.id, meal_date:add(t,-back), slot, scanned_at:add(t,-back)+"T08:00:00Z", manual:false});
    }));
    members.forEach((m,i) => { m.fee = m.meals_per_day===2?3000:1700; });
    members.forEach((m,i) => payments.push({id:uid(), member_id:m.id, member_name:m.name, amount:i===1?2000:m.fee, method:i%2?"UPI":"Cash", paid_on:add(t,-i)}));
    return {settings:{lunch_start:"11:30",lunch_end:"15:00",dinner_start:"19:00",dinner_end:"22:00", online_pay:true, price_one:1700, price_two:3000}, requests:[], members, scans, payments,
      menu:[], notices:[{id:uid(), message:"Demo notice: Sunday dinner will be special.", until:add(t,30)}], holidays:[],
      ratings:[{member_id:members[0].id, meal_date:add(t,-1), slot:"lunch", stars:5, comment:"Demo review: varan bhaat was good"}]};
  }
  const read = () => { try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s); } catch {} return memory || (memory = seed(), write(memory), memory); };
  function write(s) { memory = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
  const change = fn => { const s = read(), r = fn(s); write(s); return r; };
  const copy = v => JSON.parse(JSON.stringify(v));
  const get = k => async () => copy(read()[k]);

  // demo scanner may pretend it is lunch or dinner time
  let pretend = "";
  const slotNow = s => {
    if (pretend) return pretend;
    const t = new Date().toLocaleTimeString("en-GB",{timeZone:"Asia/Kolkata",hour:"2-digit",minute:"2-digit"});
    return t >= s.lunch_start && t < s.lunch_end ? "lunch" : t >= s.dinner_start && t < s.dinner_end ? "dinner" : "";
  };
  const nice = d => new Date(d+"T00:00:00Z").toLocaleDateString("en-GB",{day:"2-digit",month:"short",timeZone:"UTC"});
  // same rules as the database function _serve
  const serve = (find, manual) => change(s => {
    const m = s.members.find(find), t = day(), no = reason => ({ok:false, reason, name:m && m.name});
    if (!m) return no("Invalid QR code");
    if (!m.active) return no("Membership is stopped");
    if (t < m.start_date) return no("Plan starts on " + nice(m.start_date));
    if (t > m.end_date) return no("Plan expired on " + nice(m.end_date));
    if (s.holidays.some(h => h.day === t)) return no("Mess holiday today");
    const slot = slotNow(s.settings);
    if (!slot) return no("Mess is closed at this time");
    if (m.meals_per_day===1 && m.one_meal_slot!=="any" && m.one_meal_slot!==slot) return no(`Plan is for ${m.one_meal_slot} only`);
    const prev = s.scans.find(x => x.member_id===m.id && x.meal_date===t && (x.slot===slot || m.meals_per_day===1));
    if (prev) return no(`Already used for ${prev.slot} at ${new Date(prev.scanned_at).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",hour:"numeric",minute:"2-digit"})}`);
    s.scans.push({member_id:m.id, meal_date:t, slot, scanned_at:new Date().toISOString(), manual});
    return {ok:true, name:m.name, roll:m.roll_no, tag:m.tag, slot, valid_till:nice(m.end_date)};
  });
  const info = () => { const s = read(), x = s.settings, t = day(); return copy({
    lunch:[x.lunch_start,x.lunch_end], dinner:[x.dinner_start,x.dinner_end], menu:s.menu,
    notices:s.notices.filter(n => n.until >= t).map(n => n.message).reverse(),
    holidays:s.holidays.filter(h => h.day >= t).sort((a,b) => a.day.localeCompare(b.day))}); };

  return {...util,
    pretend: v => pretend = v,
    reset: () => write(seed()),
    isAdmin: async () => true, login: async () => {}, logout: async () => {},
    settings: get("settings"), saveSettings: async v => change(s => Object.assign(s.settings, v)),
    members: async () => copy(read().members).sort((a,b) => a.name.localeCompare(b.name)),
    addMember: async row => change(s => { const m = {active:true, ...row, id:uid(), qr_token:uid()}; s.members.push(m); return copy(m); }),
    updateMember: async (id, patch) => change(s => Object.assign(s.members.find(m => m.id===id), patch)),
    deleteMember: async id => change(s => { s.members = s.members.filter(m => m.id!==id); s.scans = s.scans.filter(x => x.member_id!==id); s.ratings = s.ratings.filter(x => x.member_id!==id); }),
    scans: async from => copy(read().scans.filter(x => x.meal_date >= from)),
    payments: get("payments"),
    addPayment: async p => change(s => s.payments.push({...p, id:uid()})),
    menu: get("menu"), saveMenu: async rows => change(s => s.menu = rows),
    notices: get("notices"),
    addNotice: async (message, until) => change(s => s.notices.push({id:uid(), message, until})),
    deleteNotice: async id => change(s => s.notices = s.notices.filter(n => n.id!==id)),
    holidays: get("holidays"),
    addHoliday: async (d, note) => change(s => s.holidays = [...s.holidays.filter(h => h.day!==d), {day:d,note}]),
    deleteHoliday: async d => change(s => s.holidays = s.holidays.filter(h => h.day!==d)),
    ratings: get("ratings"),
    scan: async token => serve(m => m.qr_token===token, false),
    markMeal: async id => serve(m => m.id===id, true),
    card: async token => { const s = read(), m = s.members.find(x => x.qr_token===token); if (!m) return null; const t = day();
      return copy({name:m.name, roll:m.roll_no, tag:m.tag, meals:m.meals_per_day, one_meal_slot:m.one_meal_slot, start_date:m.start_date, end_date:m.end_date, active:m.active,
        pay:{...quote(s,m), last:(s.requests||[]).filter(r => r.member_id===m.id).pop() || null},
        history:s.scans.filter(x => x.member_id===m.id && x.meal_date > add(t,-31)), ratings:s.ratings.filter(x => x.member_id===m.id && x.meal_date===t), info:info()}); },
    rate: async (token, slot, stars, comment) => change(s => { const m = s.members.find(x => x.qr_token===token), t = day();
      if (!m || !s.scans.some(x => x.member_id===m.id && x.meal_date===t && x.slot===slot)) return false;
      s.ratings = s.ratings.filter(r => !(r.member_id===m.id && r.meal_date===t && r.slot===slot));
      s.ratings.push({member_id:m.id, meal_date:t, slot, stars, comment:String(comment).slice(0,200)}); return true; }),
    publicInfo: async () => info(),
    startPayment: async () => ({demo:true}),
    // demo only: stands in for the gateway reporting the reference number
    demoReference: async (token, utr, amount) => change(s => { const m = s.members.find(x => x.qr_token===token), q = quote(s,m);
      (s.requests = s.requests || []).push({id:uid(), member_id:m.id, amount:Number(amount ?? q.amount), kind:q.kind, status:"review", utr, created_at:new Date().toISOString()}); }),
    payRequests: async () => copy(read().requests || []),
    approvePayment: async id => change(s => { const r = (s.requests||[]).find(x => x.id===id && x.status==="review");
      if (!r) throw new Error("This payment was already handled");
      const m = s.members.find(x => x.id===r.member_id), t = day(), running = m.end_date >= t, from = running ? add(m.end_date,1) : t;
      const extended = r.kind !== "due";
      if (extended){ m.end_date = monthEnd(from); m.active = true; m.fee = Number(m.fee||0) + r.amount; if (!running) m.start_date = from; }
      s.payments.push({id:uid(), member_id:m.id, member_name:m.name, amount:r.amount, method:"UPI online", paid_on:t}); r.status = "approved"; return {end_date:m.end_date, extended}; }),
    rejectPayment: async id => change(s => { const r = (s.requests||[]).find(x => x.id===id && x.status==="review"); if (r) r.status = "rejected"; })
  };
})();
