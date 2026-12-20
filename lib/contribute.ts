// Stripe payment link for 7th Tradition contributions. Hidden until set.
const raw = (process.env.NEXT_PUBLIC_CONTRIBUTE_URL ?? "").trim();

export const CONTRIBUTE_URL: string = raw.startsWith("https://") ? raw : "";
export const hasContribute: boolean = CONTRIBUTE_URL !== "";

// True while the link is a Stripe sandbox link (no real money moves).
export const isTestLink: boolean = CONTRIBUTE_URL.includes("/test_");

// Short address printed as the QR code. It redirects to the Stripe link,
// so the printed sheet stays valid when the link changes.
export const GIVE_URL = "https://rtfcarrollton.org/give";
