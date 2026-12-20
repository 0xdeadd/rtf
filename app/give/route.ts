import { NextResponse } from "next/server";
import { CONTRIBUTE_URL, hasContribute } from "@/lib/contribute";

// Short link for the printed QR sheet. Sends the phone straight to Stripe.
export function GET() {
  if (!hasContribute) {
    return new NextResponse("Not found", { status: 404 });
  }
  return NextResponse.redirect(CONTRIBUTE_URL, 307);
}
