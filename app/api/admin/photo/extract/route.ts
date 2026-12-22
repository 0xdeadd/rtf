import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { fail, readCurrent } from "@/lib/photo-apply";
import { extractFromPhoto, hasPhotoUpdate, photoErrorMessage, type PhotoMediaType } from "@/lib/photo-extract";
import { MAX_PHOTO_BYTES } from "@/lib/photo-plan";

export const maxDuration = 60;

const TYPES: readonly string[] = ["image/jpeg", "image/png", "image/webp"];

export async function POST(request: Request) {
  if (!(await isAdmin())) return fail("Unauthorized", 401);
  if (!hasPhotoUpdate()) return fail("Update from photo is not set up on this site.", 503);

  let photo: FormDataEntryValue | null;
  try {
    photo = (await request.formData()).get("photo");
  } catch {
    return fail("Send a photo.", 400);
  }
  if (!photo || typeof photo === "string" || !photo.size) return fail("Send a photo.", 400);
  if (!TYPES.includes(photo.type)) return fail("Use a JPEG, PNG or WebP picture.", 415);
  if (photo.size > MAX_PHOTO_BYTES) return fail("That picture is too large (6 MB at most).", 413);

  let proposal;
  try {
    proposal = await extractFromPhoto(new Uint8Array(await photo.arrayBuffer()), photo.type as PhotoMediaType);
  } catch (e) {
    console.error("photo extract failed:", e instanceof Error ? e.message : e);
    return fail(photoErrorMessage(e), 502);
  }

  try {
    return NextResponse.json({ proposal, ...(await readCurrent()) });
  } catch (e) {
    console.error("photo extract: read failed", e);
    return fail("Could not read what is on the site now. Try again.", 502);
  }
}
