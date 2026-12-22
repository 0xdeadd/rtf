import "server-only";
import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { announcementsResource, meetingsResource } from "@/lib/admin-api";
import { getAnnouncements, getMeetings, type Announcement, type Meeting } from "@/lib/data";
import { supabaseAdmin } from "@/lib/supabase";
import { orderMeetings, type ApplyPlan, type Snapshot } from "@/lib/photo-plan";

export const fail = (error: string, status: number, extra?: object) =>
  NextResponse.json({ error, ...extra }, { status });

const MEETING_COLS = "id, day_of_week, time, tags, note, sort_order";
const ANNOUNCEMENT_COLS = "id, title, body, category, date";

async function readLive(db: SupabaseClient) {
  const [m, a] = await Promise.all([
    db.from("meetings").select(MEETING_COLS).order("day_of_week").order("sort_order"),
    db.from("announcements").select(ANNOUNCEMENT_COLS).order("date", { ascending: false }),
  ]);
  if (m.error || a.error) throw new Error((m.error ?? a.error)!.message);
  return { meetings: (m.data ?? []) as Meeting[], announcements: (a.data ?? []) as Announcement[] };
}

/** Live rows for the review screen. Uses the data/*.json fallback when there is no database. */
export async function readCurrent() {
  let db: SupabaseClient;
  try {
    db = supabaseAdmin();
  } catch {
    const [meetings, announcements] = await Promise.all([getMeetings(), getAnnouncements()]);
    return { current: { meetings, announcements }, currentIsFallback: true };
  }
  return { current: await readLive(db), currentIsFallback: false };
}

function revalidateAll() {
  for (const p of new Set([...meetingsResource.paths, ...announcementsResource.paths])) revalidatePath(p);
}

async function insert(db: SupabaseClient, table: string, rows: object[]): Promise<string[]> {
  if (!rows.length) return [];
  const { data, error } = await db.from(table).insert(rows).select("id");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => r.id as string);
}

async function remove(db: SupabaseClient, table: string, ids: string[]) {
  if (!ids.length) return;
  const { error } = await db.from(table).delete().in("id", ids);
  if (error) throw new Error(error.message);
}

/** Best effort cleanup of rows added by a request that then failed. */
async function takeBack(db: SupabaseClient, table: string, ids: string[]) {
  try {
    await remove(db, table, ids);
  } catch (e) {
    console.error(`photo update: could not clean up ${table}`, e);
  }
}

function today() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

function row(built: { row: object } | { error: string }): object {
  if ("error" in built) throw new Error(built.error);
  return built.row;
}

function databaseOrNull() {
  try {
    return supabaseAdmin();
  } catch {
    return null;
  }
}

const NO_DB = "The database is not configured, so nothing was changed.";

export async function applyPlan(plan: ApplyPlan) {
  const db = databaseOrNull();
  if (!db) return fail(NO_DB, 503);

  let before: Awaited<ReturnType<typeof readLive>>;
  try {
    before = await readLive(db);
  } catch (e) {
    console.error("photo apply: read failed", e);
    return fail("Could not read the live site, so nothing was changed.", 502);
  }

  const known = new Set(before.announcements.map((a) => a.id));
  const previous: Snapshot = {
    ...before,
    meetingsReplaced: plan.meetings !== null,
    addedAnnouncementIds: [],
    removedAnnouncementIds: plan.removeAnnouncementIds.filter((id) => known.has(id)),
  };

  // New rows go in first. Old rows are deleted only after that worked, so a
  // failure never leaves a table empty.
  let newMeetingIds: string[] = [];
  try {
    if (plan.meetings) {
      const rows = orderMeetings(plan.meetings).map((m) => row(meetingsResource.build({ ...m })));
      newMeetingIds = await insert(db, "meetings", rows);
    }
    const rows = plan.addAnnouncements.map((a) =>
      row(announcementsResource.build({ ...a, date: a.date ?? today() }))
    );
    previous.addedAnnouncementIds = await insert(db, "announcements", rows);
    if (plan.meetings) await remove(db, "meetings", before.meetings.map((m) => m.id));
  } catch (e) {
    console.error("photo apply failed", e);
    await takeBack(db, "meetings", newMeetingIds);
    await takeBack(db, "announcements", previous.addedAnnouncementIds);
    revalidateAll();
    return fail("Could not save. The site was left as it was.", 500);
  }

  try {
    await remove(db, "announcements", previous.removedAnnouncementIds);
  } catch (e) {
    console.error("photo apply: announcement delete failed", e);
    revalidateAll();
    return fail("Saved, but some announcements could not be removed. You can use Undo.", 500, { previous });
  }

  revalidateAll();
  return NextResponse.json({ previous });
}

export async function restoreSnapshot(snapshot: Snapshot) {
  if (snapshot.meetingsReplaced && !snapshot.meetings.length) {
    return fail("There was no schedule before, so there is nothing to put back.", 400);
  }
  const db = databaseOrNull();
  if (!db) return fail(NO_DB, 503);

  try {
    const now = await readLive(db);

    if (snapshot.meetingsReplaced) {
      await insert(
        db,
        "meetings",
        snapshot.meetings.map((m) => ({
          day_of_week: m.day_of_week,
          time: m.time,
          tags: m.tags ?? [],
          note: m.note,
          sort_order: m.sort_order,
        }))
      );
      await remove(db, "meetings", now.meetings.map((m) => m.id));
    }

    // Skip any that are already back, so pressing Undo twice does not duplicate.
    const same = (a: Announcement, b: Announcement) =>
      a.title === b.title && a.date === b.date && a.body === b.body;
    const removed = new Set(snapshot.removedAnnouncementIds);
    await insert(
      db,
      "announcements",
      snapshot.announcements
        .filter((a) => removed.has(a.id) && !now.announcements.some((n) => same(a, n)))
        .map((a) => ({ title: a.title, body: a.body, category: a.category, date: a.date }))
    );
    await remove(db, "announcements", snapshot.addedAnnouncementIds);
  } catch (e) {
    console.error("photo restore failed", e);
    revalidateAll();
    return fail("Undo did not finish. Check the schedule and try again.", 500);
  }

  revalidateAll();
  return NextResponse.json({ success: true });
}
