import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HandCoins, CreditCard, Printer } from "lucide-react";
import {
  CONTRIBUTE_URL,
  MONTHLY_OPTIONS,
  PORTAL_URL,
  ZELLE_TO,
  hasContribute,
  isTestLink,
} from "@/lib/contribute";

const title = "7th Tradition | RTF";
const description =
  "Contribute to the Road To Freedom Group by debit card. A.A. members only. You choose the amount.";

const shareTitle = "7th Tradition | Road To Freedom Group";
const shareDescription =
  "Contribute to the Road To Freedom Group by card, one time or monthly. A.A. members only. You choose the amount.";
const shareImage = {
  url: "https://rtfcarrollton.org/og-contribute.png",
  width: 1200,
  height: 630,
  alt: "Road To Freedom Group 7th Tradition: give by card, Apple Pay or Google Pay",
};

// Page level openGraph replaces the layout's object, so siteName and locale are repeated.
export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    title: shareTitle,
    description: shareDescription,
    url: "https://rtfcarrollton.org/contribute",
    siteName: "Road To Freedom Group",
    type: "website",
    locale: "en_US",
    images: [shareImage],
  },
  twitter: {
    card: "summary_large_image",
    title: shareTitle,
    description: shareDescription,
    images: [shareImage],
  },
};

export default function ContributePage() {
  if (!hasContribute) notFound();

  return (
    <>
      <section className="bg-navy-dark text-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-sm text-amber-light text-sm font-medium px-4 py-1.5 rounded-full mb-6">
            <HandCoins className="w-4 h-4" aria-hidden="true" />
            Group Support
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight">
            7th Tradition
          </h1>
          <p className="mt-4 text-white/60 text-lg max-w-xl mx-auto">
            &ldquo;Every A.A. group ought to be fully self-supporting,
            declining outside contributions.&rdquo;
          </p>
        </div>
      </section>

      <section className="bg-warm-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
          {isTestLink && (
            <div className="mb-6 rounded-xl border-2 border-amber bg-amber/10 p-4 text-center text-navy-dark font-medium">
              Demo only. This link is in test mode, so no card is charged and
              no money moves yet.
            </div>
          )}
          <div className="bg-white rounded-xl border border-warm-gray p-6 sm:p-8 space-y-4 text-text-muted leading-relaxed">
            <p>
              The basket is still passed at every meeting. This is the same
              basket, for members who do not carry cash.
            </p>
            <p>
              Contributions are from A.A. members only. Visitors and newcomers
              are our guests. There are no dues or fees for A.A. membership.
            </p>
            <p>
              You choose the amount. Payment is handled by Stripe. The charge
              shows on your statement as &ldquo;RTF GROUP&rdquo;. The group
              does not see your card number.
            </p>

            <div className="pt-4 text-center">
              <a
                href={CONTRIBUTE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 bg-amber text-navy-dark font-semibold text-lg px-8 py-4 rounded-lg hover:bg-amber-light transition-colors"
              >
                <CreditCard className="w-5 h-5" aria-hidden="true" />
                Contribute by card
              </a>
              <p className="mt-4 text-sm max-w-md mx-auto">
                Every card payment costs the group 30 cents plus about 3%. On a $1
                gift that is a third of it; on $10 it is about 6%. Giving for
                the week or the month at once sends more to the group. A single
                dollar is best in the basket.
              </p>

              {MONTHLY_OPTIONS.length > 0 && (
                <div className="mt-8 border-t border-warm-gray pt-6">
                  <h2 className="text-xl font-semibold text-navy-dark">
                    Give monthly
                  </h2>
                  <p className="mt-2">
                    Set it once. One card fee a month instead of one at every
                    meeting. You can change or cancel it any time.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-3">
                    {MONTHLY_OPTIONS.map((option) => (
                      <a
                        key={option.amount}
                        href={option.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center border-2 border-navy text-navy font-semibold px-5 py-2.5 rounded-lg hover:bg-navy hover:text-white transition-colors"
                      >
                        ${option.amount} a month
                      </a>
                    ))}
                  </div>
                  <p className="mt-4 text-sm">
                    {PORTAL_URL ? (
                      <a
                        href={PORTAL_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-navy hover:text-amber transition-colors font-medium underline"
                      >
                        Change or cancel a monthly contribution
                      </a>
                    ) : (
                      "To change or cancel, use the link in your Stripe receipt email."
                    )}
                  </p>
                </div>
              )}

              {ZELLE_TO && (
                <div className="mt-8 border-t border-warm-gray pt-6">
                  <h2 className="text-xl font-semibold text-navy-dark">
                    Zelle (no fee)
                  </h2>
                  <p className="mt-2">Send from your bank&apos;s app to</p>
                  <p className="mt-2">
                    <span className="inline-block select-all break-all rounded-lg border border-warm-gray bg-warm-white px-4 py-2 font-mono text-lg text-navy-dark">
                      {ZELLE_TO}
                    </span>
                  </p>
                  <p className="mt-2 text-sm">
                    The whole amount reaches the group.
                  </p>
                </div>
              )}

              <p className="mt-6 text-sm">
                <Link
                  href="/contribute/print"
                  className="inline-flex items-center gap-1.5 text-navy hover:text-amber transition-colors font-medium"
                >
                  <Printer className="w-4 h-4" aria-hidden="true" />
                  Print the QR sheet
                </Link>
              </p>
            </div>
          </div>

          <div className="mt-10 text-center">
            <Link
              href="/"
              className="text-navy hover:text-amber transition-colors font-medium text-sm"
            >
              &larr; Back to Home
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
