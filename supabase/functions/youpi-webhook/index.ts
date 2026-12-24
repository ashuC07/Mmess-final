// Receives signed YouPI webhooks. It never marks anything as paid: it only stores the UPI
// reference so the admin can check the bank and approve.
import { createClient } from "npm:@supabase/supabase-js@2";

const env = (k) => Deno.env.get(k) ?? "";
const enc = new TextEncoder();

async function signatureOk(raw, header) {
  const secret = env("YOUPI_WEBHOOK_SECRET");
  const hex = /^sha256=([a-f0-9]{64})$/i.exec(header ?? "")?.[1];
  if (!secret || !hex) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const sig = new Uint8Array(hex.match(/../g).map((b) => parseInt(b, 16)));
  return crypto.subtle.verify("HMAC", key, sig, raw);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Use POST", { status: 405 });
  const raw = await req.arrayBuffer(); // verify the exact bytes, before parsing
  if (!await signatureOk(raw, req.headers.get("x-gateway-signature"))) return new Response("Bad signature", { status: 401 });

  let e;
  try { e = JSON.parse(new TextDecoder().decode(raw)); } catch { return new Response("Bad body", { status: 400 }); }
  const id = /^MS-([0-9a-f-]{36})$/.exec(e.orderId ?? "")?.[1];
  // other events (expired, cancelled, ...) need no action
  if (e.event !== "MANUAL_REVIEW" || e.method !== "MANUAL_UPI" || !id || !e.utr) return new Response("ignored");

  const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
  const { data, error } = await db.rpc("record_gateway_utr", {
    p_id: id, p_amount_paise: e.amountPaise, p_utr: String(e.utr).slice(0, 35), p_payment_id: String(e.paymentId ?? ""),
  });
  if (error) return new Response("Try again", { status: 500 }); // the gateway retries
  return new Response(data ? "recorded" : "no matching request", { status: data ? 200 : 422 });
});
