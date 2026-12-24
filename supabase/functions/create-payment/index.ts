// Starts a YouPI checkout for one student card. The merchant key stays here, never in the browser.
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k) => Deno.env.get(k) ?? "";
const SITE_URL = env("SITE_URL").replace(/\/+$/, "");

const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: {
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": SITE_URL ? new URL(SITE_URL).origin : "null",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
} });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return reply({});
  if (req.method !== "POST") return reply({ error: "Use POST" }, 405);
  const { token, amount: wanted } = await req.json().catch(() => ({}));
  if (typeof token !== "string" || !/^[a-f0-9]{32}$/.test(token)) return reply({ error: "Invalid card" }, 400);

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const { data: m } = await db.from("members").select("id,meals_per_day,active").eq("qr_token", token).maybeSingle();
  if (!m || !m.active) return reply({ error: "This card cannot pay online. Talk to the admin." }, 403);
  // amount and purpose come from the database, never from the student's browser
  const { data: q } = await db.rpc("pay_quote", { p_id: m.id });
  if (!q?.enabled) return reply({ error: "Online payment is turned off, or nothing is due." }, 403);
  const kind = q.kind;
  let amount = Number(q.amount);
  if (wanted !== undefined) {
    // only a logged-in admin may collect part of the balance
    const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    const { data: who } = await db.auth.getUser(jwt);
    const { data: admin } = who?.user ? await db.from("admins").select("user_id").eq("user_id", who.user.id).maybeSingle() : { data: null };
    if (!admin) return reply({ error: "Only the admin can choose the amount." }, 403);
    amount = Math.round(Number(wanted) * 100) / 100;
    if (kind !== "due" || !(amount > 0) || amount > Number(q.balance)) return reply({ error: "Amount is more than what is left to pay." }, 400);
  }

  const { data: open } = await db.from("pay_requests").select("id,amount,kind,status,checkout_url,created_at")
    .eq("member_id", m.id).in("status", ["started", "review"]).order("created_at", { ascending: false }).limit(5);
  if (open?.some((r) => r.status === "review")) return reply({ error: "A payment is already waiting for the admin." }, 409);
  // a second tap within 5 minutes reopens the same checkout
  const recent = open?.find((r) => r.checkout_url && r.kind === kind && Number(r.amount) === amount && Date.now() - Date.parse(r.created_at) < 5 * 60000);
  if (recent) return reply({ url: recent.checkout_url });

  const { data: row, error } = await db.from("pay_requests").insert({ member_id: m.id, amount, kind }).select("id").single();
  if (error) return reply({ error: "Could not start the payment." }, 500);

  const res = await fetch(env("YOUPI_API_URL").replace(/\/+$/, "") + "/api/v1/payments", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Merchant-Id": env("YOUPI_MERCHANT_ID"),
      "X-Merchant-Key": env("YOUPI_MERCHANT_API_KEY"), "Idempotency-Key": row.id },
    body: JSON.stringify({ orderId: "MS-" + row.id, amount: amount.toFixed(2), currency: "INR",
      method: "MANUAL_UPI", returnUrl: SITE_URL + "/card.html" }),
  }).catch(() => null);
  const out = res && await res.json().catch(() => null);
  if (!res?.ok || !out?.checkoutUrl) {
    console.error("YouPI refused", res?.status, out?.code ?? out?.error);
    return reply({ error: "The payment gateway is not reachable right now. Pay at the counter." }, 502);
  }
  await db.from("pay_requests").update({ checkout_url: out.checkoutUrl, gateway_payment_id: out.paymentId }).eq("id", row.id);
  return reply({ url: out.checkoutUrl });
});
