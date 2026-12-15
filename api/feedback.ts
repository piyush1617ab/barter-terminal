import type { IncomingMessage, ServerResponse } from "node:http";
import { checkRateLimit, getClientIp } from "../src/server/scaleUtils.js";

const DEFAULT_TO_EMAIL = (process.env.FEEDBACK_TO_EMAIL || "piyush.sharma9879988@gmail.com").trim();
const RESEND_API_KEY = (process.env.RESEND_API_KEY || "").trim();

function sanitizeField(val: unknown, maxLen = 1000): string {
  if (typeof val !== "string") return "";
  return val.trim().slice(0, maxLen);
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== "POST") {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: "Method not allowed" }));
    return;
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`feedback:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    res.statusCode = 429;
    res.setHeader("Retry-After", String(rl.retryAfterSec));
    res.end(JSON.stringify({ error: "Too many feedback submissions. Please wait a minute." }));
    return;
  }

  try {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += (chunk as Buffer).length;
      if (size > 16_384) {
        res.statusCode = 413;
        res.end(JSON.stringify({ error: "Payload too large" }));
        return;
      }
      chunks.push(chunk as Buffer);
    }

    const body = JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}") as Record<string, unknown>;
    const payload = {
      experienceLevel: sanitizeField(body.experienceLevel, 100) || "Unspecified",
      wouldUseAgain: sanitizeField(body.wouldUseAgain, 30) || "Unspecified",
      researchProblem: sanitizeField(body.researchProblem, 1000),
      valuableFeatures: sanitizeField(body.valuableFeatures, 1000),
      confusingFeatures: sanitizeField(body.confusingFeatures, 1000),
      missingFeatures: sanitizeField(body.missingFeatures, 1000),
      contact: sanitizeField(body.contact, 200),
      submittedAt: new Date().toISOString(),
    };

    const textSummary = [
      `Barter Beta Feedback (${payload.submittedAt})`,
      `Experience Level: ${payload.experienceLevel}`,
      `Would Use Again: ${payload.wouldUseAgain}`,
      `Research Problem: ${payload.researchProblem || "—"}`,
      `Valuable Features: ${payload.valuableFeatures || "—"}`,
      `Confusing Features: ${payload.confusingFeatures || "—"}`,
      `Missing Features: ${payload.missingFeatures || "—"}`,
      `Contact: ${payload.contact || "—"}`,
    ].join("\n");

    let deliveredVia: "resend" | "formsubmit" | "logged" = "logged";

    if (RESEND_API_KEY) {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: "Barter Beta <onboarding@resend.dev>",
          to: [DEFAULT_TO_EMAIL],
          subject: `[Barter Beta] Feedback (${payload.experienceLevel})`,
          text: textSummary,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (r.ok) deliveredVia = "resend";
    }

    if (deliveredVia === "logged") {
      try {
        const fsRes = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(DEFAULT_TO_EMAIL)}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            _subject: `[Barter Beta] Feedback (${payload.experienceLevel})`,
            ...payload,
          }),
          signal: AbortSignal.timeout(8000),
        });
        if (fsRes.ok) deliveredVia = "formsubmit";
      } catch {
        // Non-fatal fallback
      }
    }

    console.log("[barter-feedback]", JSON.stringify({ deliveredVia, to: DEFAULT_TO_EMAIL, ...payload }));

    res.statusCode = 200;
    res.end(JSON.stringify({ ok: true, deliveredVia }));
  } catch {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: "Invalid feedback payload" }));
  }
}
