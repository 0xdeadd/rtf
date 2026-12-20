// Stripe payment link for 7th Tradition contributions. Hidden until set.
const raw = (process.env.NEXT_PUBLIC_CONTRIBUTE_URL ?? "").trim();

export const CONTRIBUTE_URL: string = raw.startsWith("https://") ? raw : "";
export const hasContribute: boolean = CONTRIBUTE_URL !== "";
