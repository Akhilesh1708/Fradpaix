// ============================================================================
// FRADPAIX — submit-enquiry Edge Function
// Secure public enquiry submission:
//   1. Cloudflare Turnstile verification (skipped if secret not set)
//   2. Per-IP rate limiting (5 submissions / hour) via ip_hash lookup
//   3. Server-side field validation & length caps
//   4. Insert with SERVICE ROLE (bypasses RLS; browser never sees this key)
// Deploy: supabase functions deploy submit-enquiry --no-verify-jwt
// Secrets: supabase secrets set TURNSTILE_SECRET_KEY=xxx
// ============================================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const MAX_PER_HOUR = 5;

const clean = (v: unknown, max: number): string =>
  String(v == null ? "" : v).trim().slice(0, max);

async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  const secret = Deno.env.get("TURNSTILE_SECRET_KEY");
  if (!secret) return true; // not configured yet — allow, but log
  if (!token) return false;
  const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ secret, response: token, remoteip: ip }),
  });
  const data = await res.json();
  return data.success === true;
}

async function hashIP(ip: string): Promise<string> {
  const salt = Deno.env.get("IP_HASH_SALT") ?? "fradpaix-default-salt";
  const msg = new TextEncoder().encode(salt + ":" + ip);
  const digest = await crypto.subtle.digest("SHA-256", msg);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req) => {
  const cors = {
    "Access-Control-Allow-Origin": "*", // tightened below to request origin
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };

  const origin = req.headers.get("origin") ?? "";
  const allowed = ["https://fradpaix1.vercel.app", "http://localhost:5500", "http://127.0.0.1:5500"];
  const headers = {
    ...cors,
    "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
  };

  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ ok: false, error: "Method not allowed" }), {
      status: 405, headers,
    });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "Invalid body" }), {
      status: 400, headers,
    });
  }

  // --- Field validation (server-side, never trust the client) ---
  const name    = clean(body.name, 120);
  const email   = clean(body.email, 160);
  const phone   = clean(body.phone, 40);
  const location = clean(body.location, 120);
  const subject = clean(body.subject, 160);
  const message = clean(body.message, 2000);
  const source  = clean(body.source, 120);
  const captcha = clean(body["cf-turnstile-response"], 2048);

  if (!name || name.length < 2)
    return jsonErr(400, "Please provide your name.", headers);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return jsonErr(400, "Please provide a valid email address.", headers);
  if (!phone || phone.replace(/\D/g, "").length < 7)
    return jsonErr(400, "Please provide a valid phone number.", headers);
  if (message.length < 10)
    return jsonErr(400, "Please write a message (at least 10 characters).", headers);

  // Honeypot: bots fill hidden fields
  if (clean(body.company, 10)) return jsonErr(400, "Spam detected.", headers);

  // --- Client IP + Turnstile ---
  const ip =
    (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() ||
    req.headers.get("x-real-ip") || "unknown";

  if (!(await verifyTurnstile(captcha, ip)))
    return jsonErr(400, "Captcha verification failed. Please try again.", headers);

  const ipHash = await hashIP(ip);

  // --- Database ---
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // Rate limit: count this IP's submissions in the last hour
  const oneHourAgo = new Date(Date.now() - 3600_000).toISOString();
  const { count, error: countErr } = await supabase
    .from("enquiries")
    .select("id", { count: "exact", head: true })
    .gte("submitted_at", oneHourAgo)
    .eq("ip_hash", ipHash);

  if (countErr) {
    console.error("rate limit check failed", countErr);
    // fail closed is safer, but a counting error should not block real users
  } else if ((count ?? 0) >= MAX_PER_HOUR) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: "Too many enquiries from this connection. Please try again later or message us on WhatsApp.",
      }),
      { status: 429, headers },
    );
  }

  const { error: insertErr } = await supabase.from("enquiries").insert({
    name, email, phone, location, subject, message, source, ip_hash: ipHash,
  });

  if (insertErr) {
    console.error("insert failed", insertErr);
    return jsonErr(500, "Could not save your enquiry. Please WhatsApp us directly.", headers);
  }

  return new Response(
    JSON.stringify({ ok: true, message: "Enquiry received. We will reply within 24 hours." }),
    { status: 200, headers },
  );
});

function jsonErr(status: number, error: string, headers: Record<string, string>) {
  return new Response(JSON.stringify({ ok: false, error }), { status, headers });
}
