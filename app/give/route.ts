import { NextResponse } from "next/server";
import { hasContribute } from "@/lib/contribute";

// Short link for the printed QR sheet. Sends the phone to the 7th Tradition
// page, which offers the one time button and the monthly options.
export function GET() {
  if (!hasContribute) {
    return new NextResponse("Not found", { status: 404 });
  }
  return NextResponse.redirect("https://rtfcarrollton.org/contribute", 307);
}
