// Pure logic for "Update from photo". No server-only imports: the admin UI and
// the tests use this file too.
import type { Announcement, Meeting } from "./data";

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const PHOTO_TAGS = [
  "Open",
  "Closed",
  "Discussion",
  "Big Book",
  "12 Step Study",
  "11th Step",
  "Grapevine",
  "Speaker",
  "Men",
  "Women",
  "Beginners",
];
export const CATEGORIES = ["News", "Event", "Schedule", "General"];
export const MAX_MEETINGS = 40;
export const MAX_ANNOUNCEMENTS = 30;
export const MIN_MEETINGS = 3;
export const MAX_PHOTO_BYTES = 6 * 1024 * 1024;

const LIMITS = { note: 200, title: 120, body: 2000, warning: 300, warnings: 30 };
const SCRUB_WARNING = "Phone numbers or email addresses on the paper were left off the site.";
const TIME_RE = /^(1[0-2]|[1-9]):[0-5]\d (AM|PM)$/;

export interface ProposedMeeting {
  day_of_week: number;
  time: string;
  tags: string[];
  note: string;
}

export interface ProposedAnnouncement {
  title: string;
  body: string;
  category: string;
  date: string | null;
}

export interface Extraction {
  meetings: ProposedMeeting[];
  announcements: ProposedAnnouncement[];
  warnings: string[];
}

/** Everything needed to undo one apply. */
export interface Snapshot {
  meetings: Meeting[];
  announcements: Announcement[];
  meetingsReplaced: boolean;
  addedAnnouncementIds: string[];
  removedAnnouncementIds: string[];
}

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => Boolean(v) && typeof v === "object" && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max).trim() : "");

/** "545pm", "5:45 p.m.", "17:45", "9 am", "noon" to "h:mm AM/PM". Null when unclear. */
export function normalizeTime(value: string): string | null {
  const s = String(value ?? "").trim().toLowerCase().replace(/\s+/g, "").replace(/\./g, (d, i, all) =>
    /\d/.test(all[i - 1] ?? "") && /\d/.test(all[i + 1] ?? "") ? ":" : ""
  );
  if (s === "noon" || s === "12noon") return "12:00 PM";
  if (s === "midnight" || s === "12midnight") return "12:00 AM";
  const m = /^(\d{1,2}?)(?::?(\d{2}))?(am|pm|a|p)?$/.exec(s);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = Number(m[2] ?? "0");
  if (minute > 59) return null;
  let half: "AM" | "PM";
  if (m[3]) {
    if (hour < 1 || hour > 12) return null;
    half = m[3].startsWith("a") ? "AM" : "PM";
  } else {
    // Without am or pm only an unmistakable 24 hour time is accepted.
    if (m[2] === undefined || hour > 23 || (hour >= 1 && hour <= 12)) return null;
    half = hour >= 12 ? "PM" : "AM";
    hour = hour % 12 || 12;
  }
  return `${hour}:${String(minute).padStart(2, "0")} ${half}`;
}

/** Minutes after midnight; unreadable times sort last. */
export function timeToMinutes(value: string): number {
  const t = normalizeTime(value);
  if (!t) return 24 * 60;
  const [clock, half] = t.split(" ");
  const [h, m] = clock.split(":").map(Number);
  return ((h % 12) + (half === "PM" ? 12 : 0)) * 60 + m;
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g;
// Ten digit US numbers, with or without +1. Dates and meeting times do not fit this shape.
const PHONE_RE =
  /(?<![A-Za-z0-9])(?:\+?1[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4}(?!\d)/g;
const GAP = "\uE000";

/** Remove phone numbers and email addresses. Text without any comes back unchanged. */
export function scrubPersonalInfo(value: string): string {
  const marked = value.replace(EMAIL_RE, GAP).replace(PHONE_RE, GAP);
  if (marked === value) return value;
  return marked
    .replace(/(?:[ \t]*\b(?:at|or|and)\b)?[ \t]*:?[ \t]*\uE000/gi, "")
    .replace(/\([ \t]*\)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/[ \t]+(?=[.,;:!?])/g, "")
    .replace(/[,;:]+(?=[.,;:!?])/g, "")
    .replace(/^[ \t.,;:-]+|[ \t,;:-]+$/gm, "")
    .trim();
}

/** Lower case words only, for comparing titles, notes and tags. */
const wordsKey = (value: string) =>
  value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** True when an announcement with this title is already live. */
export function isOnSite(title: string, live: { title: string }[]): boolean {
  const key = wordsKey(title);
  return key !== "" && live.some((a) => wordsKey(a.title) === key);
}

function cleanTags(value: unknown): { tags: string[]; extra: string[] } {
  const tags: string[] = [];
  const extra: string[] = [];
  for (const raw of list(value)) {
    const t = text(raw, LIMITS.note);
    if (!t) continue;
    const known = PHOTO_TAGS.find((k) => k.toLowerCase() === t.toLowerCase());
    if (!known) extra.push(t);
    else if (!tags.includes(known)) tags.push(known);
  }
  // The first tag is always Open or Closed. Open when neither is given.
  const access = tags.includes("Closed") ? "Closed" : "Open";
  return { tags: [access, ...tags.filter((t) => t !== "Open" && t !== "Closed")], extra };
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

export function sanitizeExtraction(raw: unknown): Extraction {
  const src = isObj(raw) ? raw : {};
  const warnings = list(src.warnings)
    .map((w) => text(w, LIMITS.warning))
    .filter(Boolean);

  let scrubbed = false;
  // Scrub before cutting to length, so a number is never left half there.
  const publicText = (v: unknown, max: number) => {
    const full = typeof v === "string" ? v.trim() : "";
    const safe = scrubPersonalInfo(full);
    if (safe !== full) scrubbed = true;
    return text(safe, max);
  };

  const meetings: ProposedMeeting[] = [];
  for (const item of list(src.meetings)) {
    const m = isObj(item) ? item : {};
    const day = m.day_of_week;
    const rawTime = text(m.time, 20);
    const time = normalizeTime(rawTime);
    if (typeof day !== "number" || !Number.isInteger(day) || day < 0 || day > 6) {
      warnings.push(`Left out a meeting with no clear day (${rawTime || "no time"}).`);
    } else if (!time || !TIME_RE.test(time)) {
      warnings.push(`Left out a ${DAYS[day]} meeting with an unclear time (${rawTime || "blank"}).`);
    } else if (meetings.length >= MAX_MEETINGS) {
      warnings.push(`Only the first ${MAX_MEETINGS} meetings were kept.`);
      break;
    } else {
      const { tags, extra } = cleanTags(m.tags);
      const note = publicText(m.note, LIMITS.note);
      const added = extra
        .map((e) => publicText(e, LIMITS.note))
        .filter((e) => e && !note.toLowerCase().includes(e.toLowerCase()));
      meetings.push({
        day_of_week: day,
        time,
        tags,
        note: text([note, ...added].filter(Boolean).join(", "), LIMITS.note),
      });
    }
  }

  const announcements: ProposedAnnouncement[] = [];
  for (const item of list(src.announcements)) {
    const a = isObj(item) ? item : {};
    const title = publicText(a.title, LIMITS.title);
    if (!title) {
      warnings.push("Left out an announcement with no title.");
      continue;
    }
    if (announcements.length >= MAX_ANNOUNCEMENTS) {
      warnings.push(`Only the first ${MAX_ANNOUNCEMENTS} announcements were kept.`);
      break;
    }
    const category = text(a.category, 40).toLowerCase();
    const date = text(a.date, 10);
    announcements.push({
      title,
      body: publicText(a.body, LIMITS.body),
      category: CATEGORIES.find((c) => c.toLowerCase() === category) ?? "General",
      date: isDate(date) ? date : null,
    });
  }

  // Added last: validateApply reports the first warning as its error.
  const unique = [...new Set(warnings)].slice(0, LIMITS.warnings - (scrubbed ? 1 : 0));
  if (scrubbed) unique.push(SCRUB_WARNING);

  return { meetings, announcements, warnings: unique };
}

export interface DiffRow<C, P> {
  status: "added" | "removed" | "changed" | "unchanged";
  current: C | null;
  proposed: P | null;
  /** Position in the proposed list, or -1 for removed rows. */
  proposedIndex: number;
}

type MeetingLike = { day_of_week: number; time: string; tags: string[]; note: string | null };

const meetingKey = (m: MeetingLike) =>
  `${m.day_of_week}|${normalizeTime(m.time) ?? m.time.trim().toLowerCase()}`;

const tagsKey = (m: MeetingLike) => [...new Set((m.tags ?? []).map(wordsKey))].sort().join("|");

/** The note as words, or "" when it only repeats the meeting's own tags. */
function noteKey(m: MeetingLike): string {
  const note = wordsKey(m.note ?? "");
  let rest = ` ${note} `;
  for (const tag of (m.tags ?? []).map(wordsKey).sort((a, b) => b.length - a.length)) {
    if (tag) rest = rest.split(` ${tag} `).join(" ");
  }
  return rest.trim() ? note : "";
}

const sameDetails = (a: MeetingLike, b: MeetingLike) =>
  tagsKey(a) === tagsKey(b) && noteKey(a) === noteKey(b);

export function diffMeetings<C extends MeetingLike, P extends MeetingLike>(
  current: C[],
  proposed: P[]
): DiffRow<C, P>[] {
  const left = [...current];
  const matches: (C | null)[] = proposed.map(() => null);
  // Exact matches first, so two meetings at the same time pair up correctly.
  for (const exact of [true, false]) {
    proposed.forEach((p, i) => {
      if (matches[i]) return;
      const at = left.findIndex((c) => meetingKey(c) === meetingKey(p) && (!exact || sameDetails(c, p)));
      if (at >= 0) matches[i] = left.splice(at, 1)[0];
    });
  }
  const rows: DiffRow<C, P>[] = proposed.map((p, i) => {
    const c = matches[i];
    const status = !c ? "added" : sameDetails(c, p) ? "unchanged" : "changed";
    return { status, current: c, proposed: p, proposedIndex: i };
  });
  for (const c of left) rows.push({ status: "removed", current: c, proposed: null, proposedIndex: -1 });
  return rows;
}

/** Give rows classified unchanged the live tags and note, so applying keeps the live wording. */
export function preferLiveForSame<P extends MeetingLike & { note: string }>(
  current: MeetingLike[],
  proposed: P[]
): P[] {
  const rows = diffMeetings(current, proposed);
  return proposed.map((p, i) => {
    const { status, current: live } = rows[i];
    return status === "unchanged" && live ? { ...p, tags: [...(live.tags ?? [])], note: live.note ?? "" } : p;
  });
}

/** Sort by day and time of day, numbering sort_order from 0 within each day. */
export function orderMeetings<T extends { day_of_week: number; time: string }>(
  meetings: T[]
): (T & { sort_order: number })[] {
  const next = new Map<number, number>();
  return [...meetings]
    .sort((a, b) => a.day_of_week - b.day_of_week || timeToMinutes(a.time) - timeToMinutes(b.time))
    .map((m) => {
      const sort_order = next.get(m.day_of_week) ?? 0;
      next.set(m.day_of_week, sort_order + 1);
      return { ...m, sort_order };
    });
}

export interface ApplyPlan {
  meetings: ProposedMeeting[] | null;
  addAnnouncements: ProposedAnnouncement[];
  removeAnnouncementIds: string[];
}

const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 64;
const isIdList = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 200 && v.every(isId);

/** Strict check of an apply request: a row that fails is an error, never silently dropped. */
export function validateApply(body: unknown): ApplyPlan | { error: string } {
  if (!isObj(body)) return { error: "Invalid request" };
  const { meetings, addAnnouncements = [], removeAnnouncementIds = [], confirmSmall } = body;
  if (meetings !== undefined && !Array.isArray(meetings)) return { error: "Meetings must be a list" };
  if (!Array.isArray(addAnnouncements)) return { error: "Announcements must be a list" };
  if (!isIdList(removeAnnouncementIds)) return { error: "Invalid announcement ids" };

  const clean = sanitizeExtraction({ meetings: meetings ?? [], announcements: addAnnouncements });
  if (meetings !== undefined) {
    if (meetings.length === 0) return { error: "The meeting list is empty. Nothing was changed." };
    if (clean.meetings.length !== meetings.length) {
      return { error: clean.warnings[0] ?? "A meeting is not valid" };
    }
    if (meetings.length < MIN_MEETINGS && confirmSmall !== true) {
      return { error: `Fewer than ${MIN_MEETINGS} meetings. Confirm that this is the whole schedule.` };
    }
  }
  if (clean.announcements.length !== addAnnouncements.length) {
    return { error: clean.warnings[0] ?? "An announcement is not valid" };
  }
  if (meetings === undefined && !addAnnouncements.length && !removeAnnouncementIds.length) {
    return { error: "Nothing to change" };
  }
  return {
    meetings: meetings === undefined ? null : clean.meetings,
    addAnnouncements: clean.announcements,
    removeAnnouncementIds,
  };
}

const isText = (v: unknown, max: number) => typeof v === "string" && v.length <= max;
const isTextOrNull = (v: unknown, max: number) => v === null || isText(v, max);

/**
 * Check an undo snapshot. Values are not rewritten: undo must put back exactly
 * what was live, including anything typed by hand in the other admin tabs.
 */
export function validateSnapshot(value: unknown): Snapshot | { error: string } {
  const bad = { error: "That undo information is not valid" };
  if (!isObj(value)) return bad;
  const { meetings, announcements, meetingsReplaced, addedAnnouncementIds, removedAnnouncementIds } = value;
  if (typeof meetingsReplaced !== "boolean") return bad;
  if (!isIdList(addedAnnouncementIds) || !isIdList(removedAnnouncementIds)) return bad;
  if (!Array.isArray(meetings) || meetings.length > 200) return bad;
  if (!Array.isArray(announcements) || announcements.length > 2000) return bad;
  const meetingsOk = meetings.every(
    (m) =>
      isObj(m) &&
      Number.isInteger(m.day_of_week) &&
      (m.day_of_week as number) >= 0 &&
      (m.day_of_week as number) <= 6 &&
      isText(m.time, 100) &&
      (m.time as string).trim() !== "" &&
      (m.tags === null || (Array.isArray(m.tags) && m.tags.length <= 30 && m.tags.every((t) => isText(t, 100)))) &&
      isTextOrNull(m.note, 2000) &&
      Number.isInteger(m.sort_order)
  );
  const announcementsOk = announcements.every(
    (a) =>
      isObj(a) &&
      isId(a.id) &&
      isText(a.title, 1000) &&
      isTextOrNull(a.body, 20000) &&
      isTextOrNull(a.category, 100) &&
      isText(a.date, 40)
  );
  if (!meetingsOk || !announcementsOk) return bad;
  return value as unknown as Snapshot;
}
