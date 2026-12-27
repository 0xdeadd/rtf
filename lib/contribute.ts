// Stripe payment link for 7th Tradition contributions. Hidden until set.
const raw = (process.env.NEXT_PUBLIC_CONTRIBUTE_URL ?? "").trim();

export const CONTRIBUTE_URL: string = raw.startsWith("https://") ? raw : "";
export const hasContribute: boolean = CONTRIBUTE_URL !== "";

// True while the link is a Stripe sandbox link (no real money moves).
export const isTestLink: boolean = CONTRIBUTE_URL.includes("/test_");

// Short address printed as the QR code. It redirects to the Stripe link,
// so the printed sheet stays valid when the link changes.
export const GIVE_URL = "https://rtfcarrollton.org/give";

export type MonthlyOption = { amount: number; url: string };

const httpsUrl = (value: string): string => {
  const url = value.trim();
  return url.startsWith("https://") && URL.canParse(url) ? url : "";
};

// "10=https://...,20=https://..." (whole dollars). Bad entries are dropped.
export function parseMonthly(str: string): MonthlyOption[] {
  const options: MonthlyOption[] = [];
  for (const entry of str.split(",")) {
    const eq = entry.indexOf("=");
    if (eq < 0) continue;
    const dollars = entry.slice(0, eq).trim();
    const url = httpsUrl(entry.slice(eq + 1));
    const amount = Number(dollars);
    if (!/^\d+$/.test(dollars) || amount < 1 || !url) continue;
    if (options.some((o) => o.amount === amount)) continue;
    options.push({ amount, url });
  }
  return options.sort((a, b) => a.amount - b.amount).slice(0, 4);
}

// Plain text only, such as an email address or phone number.
export function cleanZelle(str: string): string {
  return str.replace(/[<>]/g, "").trim().slice(0, 80).trim();
}

export const MONTHLY_OPTIONS: MonthlyOption[] = parseMonthly(
  process.env.NEXT_PUBLIC_CONTRIBUTE_MONTHLY ?? "",
);
export const PORTAL_URL: string = httpsUrl(
  process.env.NEXT_PUBLIC_CONTRIBUTE_PORTAL_URL ?? "",
);
export const ZELLE_TO: string = cleanZelle(
  process.env.NEXT_PUBLIC_ZELLE_TO ?? "",
);
