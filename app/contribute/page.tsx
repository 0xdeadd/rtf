import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HandCoins, CreditCard, Printer } from "lucide-react";
import { CONTRIBUTE_URL, hasContribute, isTestLink } from "@/lib/contribute";

export const metadata: Metadata = {
  title: "7th Tradition | RTF",
  description:
    "Contribute to the Road To Freedom Group by debit card. A.A. members only. You choose the amount.",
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
              <p className="mt-4 text-sm">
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
