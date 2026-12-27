import "server-only";

export type Email = { subject: string; text: string; html: string };

/** Sends through Resend. Error messages have email addresses removed so they are safe to log. */
export async function sendEmail(email: Email, idempotencyKey?: string): Promise<void> {
  const { RESEND_API_KEY, REPORT_FROM, REPORT_TO, REPORT_REPLY_TO } = process.env;
  if (!RESEND_API_KEY || !REPORT_FROM || !REPORT_TO) throw new Error("Email is not configured");

  const list = (value: string) =>
    value
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  const replyTo = list(REPORT_REPLY_TO ?? "");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "User-Agent": "rtf-treasurer-report",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: JSON.stringify({
      from: REPORT_FROM,
      to: list(REPORT_TO),
      subject: email.subject,
      text: email.text,
      html: email.html,
      ...(replyTo.length ? { reply_to: replyTo } : {}),
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message = String(body?.message ?? "no error message").replace(/\S+@\S+/g, "[address]");
    throw new Error(`Resend failed (${res.status}): ${message}`);
  }
}
