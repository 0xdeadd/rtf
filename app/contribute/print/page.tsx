import type { Metadata } from "next";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { GIVE_URL, ZELLE_TO, hasContribute } from "@/lib/contribute";

export const metadata: Metadata = {
  title: "7th Tradition QR Sheet | RTF",
  robots: { index: false },
};

export default async function ContributePrintPage() {
  if (!hasContribute) notFound();

  const svg = await QRCode.toString(GIVE_URL, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 1,
    color: { dark: "#000000", light: "#ffffff" },
  });

  return (
    <>
      <style>{`
        .qr-box svg { width: 100%; height: auto; display: block; }
        @media print {
          nav, footer { display: none !important; }
          main { padding-top: 0 !important; }
          @page { size: letter; margin: 0.5in; }
          .sheet { border: none !important; min-height: auto !important; padding: 0 !important; gap: 1rem !important; }
          .qr-box { max-width: 5in !important; }
          .no-print { display: none !important; }
        }
      `}</style>
      <section className="bg-white text-black">
        <div className="sheet max-w-[8.5in] mx-auto px-6 py-12 text-center flex flex-col items-center gap-6">
          <p className="text-2xl font-semibold">Road To Freedom Group</p>
          <h1 className="text-5xl sm:text-6xl font-bold tracking-tight">
            7th Tradition
          </h1>
          <div
            className="qr-box w-full max-w-[5.5in]"
            role="img"
            aria-label="QR code to contribute by debit card"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
          <p className="text-2xl sm:text-3xl font-medium">
            Scan with your phone camera to contribute by debit card
          </p>
          <p className="text-xl">A.A. members only. You choose the amount.</p>
          <p className="text-sm">
            Each card payment costs the group 30 cents plus about 3%. Giving $5
            or more at once sends more to the group.
          </p>
          {ZELLE_TO && (
            <p className="text-xl break-all">Or Zelle, no fee: {ZELLE_TO}</p>
          )}
          <p className="text-sm">rtfcarrollton.org/give</p>
          <p className="no-print text-xs text-gray-500">
            Use your browser&apos;s Print command. Letter size, one page.
          </p>
        </div>
      </section>
    </>
  );
}
