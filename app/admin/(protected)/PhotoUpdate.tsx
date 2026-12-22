"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Camera, Plus, Trash2, Undo2 } from "lucide-react";
import type { Announcement, Meeting } from "@/lib/data";
import {
  DAYS,
  DAY_ORDER,
  MIN_MEETINGS,
  PHOTO_TAGS,
  diffMeetings,
  isOnSite,
  normalizeTime,
  preferLiveForSame,
  type Extraction,
  type ProposedAnnouncement,
  type ProposedMeeting,
  type Snapshot,
} from "@/lib/photo-plan";
import { ghostBtn, inputCls, primaryBtn } from "./ui";

const UNDO_KEY = "rtf_photo_undo";
const UNDO_EVENT = "rtf-photo-undo";
const MAX_SIDE = 2000;

type MeetingRow = ProposedMeeting & { key: number; isNew?: boolean };
type AnnouncementRow = ProposedAnnouncement & { key: number; add: boolean };
type Live = { meetings: Meeting[]; announcements: Announcement[] };
type Draft = {
  meetings: MeetingRow[];
  announcements: AnnouncementRow[];
  warnings: string[];
  current: Live;
  offline: boolean;
};
type Reply = {
  error?: string;
  previous?: Snapshot;
  proposal?: Extraction;
  current?: Live;
  currentIsFallback?: boolean;
};

let nextKey = 1;

function subscribeUndo(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(UNDO_EVENT, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(UNDO_EVENT, notify);
  };
}

function readUndo() {
  try {
    return localStorage.getItem(UNDO_KEY);
  } catch {
    return null;
  }
}

function writeUndo(value: string | null) {
  try {
    if (value === null) localStorage.removeItem(UNDO_KEY);
    else localStorage.setItem(UNDO_KEY, value);
  } catch {
    // Storage is blocked. Undo still works until the page is reloaded.
  }
  window.dispatchEvent(new Event(UNDO_EVENT));
}

/** Shrink to 2000 px on the long side and save as JPEG (this also converts HEIC in Safari). */
async function downscale(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("no image"))), "image/jpeg", 0.85)
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

const BADGES = {
  added: ["Added", "bg-emerald-100 text-emerald-800"],
  changed: ["Changed", "bg-amber-100 text-amber-900"],
  unchanged: ["Same", "bg-warm-gray text-navy-dark"],
  removed: ["Removed", "bg-red-100 text-red-800"],
} as const;

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-3 py-2 font-medium text-navy-dark">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="w-6 h-6" />
      {label}
    </label>
  );
}

export default function PhotoUpdate() {
  const router = useRouter();
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [replaceMeetings, setReplaceMeetings] = useState(true);
  const [updateAnnouncements, setUpdateAnnouncements] = useState(true);
  const [removeIds, setRemoveIds] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<"" | "photo" | "read" | "apply" | "undo">("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [memoryUndo, setMemoryUndo] = useState<string | null>(null);
  const storedUndo = useSyncExternalStore(subscribeUndo, readUndo, () => null);
  const undo = memoryUndo ?? storedUndo;

  useEffect(() => {
    if (!photo) return;
    return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  function startOver() {
    setPhoto(null);
    setDraft(null);
    setReplaceMeetings(true);
    setUpdateAnnouncements(true);
    setRemoveIds([]);
    setConfirming(false);
    setError("");
    setDone("");
  }

  function rememberUndo(snapshot: Snapshot) {
    const raw = JSON.stringify(snapshot);
    setMemoryUndo(raw);
    writeUndo(raw);
  }

  async function send(url: string, init: RequestInit): Promise<{ ok: boolean; data: Reply }> {
    try {
      const res = await fetch(url, { method: "POST", ...init });
      if (res.status === 401) {
        router.push("/admin/login");
        return { ok: false, data: { error: "Session expired. Sign in again." } };
      }
      const data: Reply = await res.json().catch(() => ({}));
      if (!res.ok && !data.error) data.error = "Something went wrong. Try again.";
      return { ok: res.ok, data };
    } catch {
      return { ok: false, data: { error: "Network error. Try again." } };
    }
  }

  const sendJson = (url: string, body: object) =>
    send(url, { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

  async function choose(file: File | undefined) {
    if (!file) return;
    startOver();
    setBusy("photo");
    try {
      const blob = await downscale(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError("Could not open that picture. Try another one.");
    }
    setBusy("");
  }

  async function read() {
    if (!photo) return;
    setBusy("read");
    setError("");
    const form = new FormData();
    form.append("photo", photo.blob, "schedule.jpg");
    const { ok, data } = await send("/api/admin/photo/extract", { body: form });
    setBusy("");
    if (!ok || !data.proposal || !data.current) {
      setError(data.error ?? "Could not read the photo. Try again.");
      return;
    }
    const { proposal, current } = data;
    setDraft({
      meetings: preferLiveForSame(current.meetings, proposal.meetings).map((m) => ({ ...m, key: nextKey++ })),
      announcements: proposal.announcements.map((a) => ({
        ...a,
        key: nextKey++,
        add: !isOnSite(a.title, current.announcements),
      })),
      warnings: proposal.warnings,
      current,
      offline: Boolean(data.currentIsFallback),
    });
    // A photo with no meetings or announcements should not start with that part switched on.
    setReplaceMeetings(proposal.meetings.length > 0);
    setUpdateAnnouncements(proposal.announcements.length > 0 || current.announcements.length > 0);
  }

  function edit(change: (d: Draft) => Draft) {
    setConfirming(false);
    setError("");
    setDraft((d) => (d ? change(d) : d));
  }

  const editMeeting = (key: number, patch: Partial<MeetingRow>) =>
    edit((d) => ({ ...d, meetings: d.meetings.map((m) => (m.key === key ? { ...m, ...patch } : m)) }));

  const editAnnouncement = (key: number, patch: Partial<AnnouncementRow>) =>
    edit((d) => ({
      ...d,
      announcements: d.announcements.map((a) => (a.key === key ? { ...a, ...patch } : a)),
    }));

  function toggleTag(m: MeetingRow, tag: string) {
    let tags = m.tags.includes(tag) ? m.tags.filter((t) => t !== tag) : [...m.tags, tag];
    // A meeting is Open or Closed, not both.
    if (tag === "Open" || tag === "Closed") tags = [tag, ...tags.filter((t) => t !== "Open" && t !== "Closed")];
    editMeeting(m.key, { tags });
  }

  const additions = updateAnnouncements && draft ? draft.announcements.filter((a) => a.add) : [];
  const removals = updateAnnouncements ? removeIds : [];

  function problem(): string {
    if (!draft) return "";
    if (replaceMeetings) {
      if (!draft.meetings.length) return "The meeting list is empty. Add meetings or turn off the schedule.";
      if (draft.meetings.some((m) => !normalizeTime(m.time))) return "Fix the meeting times marked in red.";
    }
    if (additions.some((a) => !a.title.trim())) return "Every announcement you add needs a title.";
    if (!replaceMeetings && !additions.length && !removals.length) return "There is nothing to apply.";
    return "";
  }

  const small = Boolean(draft && replaceMeetings && draft.meetings.length < MIN_MEETINGS);

  function summary(): string {
    if (!draft) return "";
    const meetings = replaceMeetings
      ? `Replace ${plural(draft.current.meetings.length, "meeting")} with ${draft.meetings.length}`
      : "Leave the meetings as they are";
    return `${meetings}, add ${plural(additions.length, "announcement")}, remove ${removals.length}.`;
  }

  async function apply() {
    if (!draft) return;
    setBusy("apply");
    setError("");
    const { ok, data } = await sendJson("/api/admin/photo/apply", {
      meetings: replaceMeetings
        ? draft.meetings.map(({ day_of_week, time, tags, note }) => ({ day_of_week, time, tags, note }))
        : undefined,
      addAnnouncements: additions.map(({ title, body, category, date }) => ({ title, body, category, date })),
      removeAnnouncementIds: removals,
      confirmSmall: small,
    });
    setBusy("");
    setConfirming(false);
    if (data.previous) {
      rememberUndo(data.previous);
      router.refresh();
    }
    if (!ok) {
      setError(data.error ?? "Could not save.");
      return;
    }
    setDraft(null);
    setPhoto(null);
    setRemoveIds([]);
    setDone("Done. The site is updated.");
  }

  async function runUndo() {
    if (!undo || !window.confirm("Put the site back the way it was before the last photo update?")) return;
    setBusy("undo");
    setError("");
    let previous: unknown = null;
    try {
      previous = JSON.parse(undo);
    } catch {
      // The server rejects it with a message.
    }
    const { ok, data } = await sendJson("/api/admin/photo/restore", { previous });
    setBusy("");
    if (!ok) {
      setError(data.error ?? "Undo did not work.");
      return;
    }
    setMemoryUndo(null);
    writeUndo(null);
    startOver();
    setDone("Undone. The site is back the way it was.");
    router.refresh();
  }

  const diff = draft ? diffMeetings(draft.current.meetings, draft.meetings) : [];
  const removed = diff.filter((r) => r.status === "removed");

  return (
    <section
      aria-labelledby="photo-update-heading"
      className="mb-6 bg-white rounded-xl border border-warm-gray p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="photo-update-heading" className="text-lg font-bold text-navy-dark">
          Update from photo
        </h2>
        {(photo || draft) && (
          <button type="button" onClick={startOver} disabled={Boolean(busy)} className={ghostBtn}>
            Start over
          </button>
        )}
      </div>

      {done && (
        <p role="status" className="rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm p-3">
          {done}
        </p>
      )}

      {!draft && (
        <>
          <p className="text-sm text-text-muted">
            Take a picture of the paper schedule. You check everything before the site changes.
          </p>
          <label className={`${primaryBtn} w-full py-5 text-lg cursor-pointer focus-within:ring-2 focus-within:ring-amber`}>
            <Camera className="w-6 h-6" aria-hidden="true" />
            Take or choose a photo
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              disabled={Boolean(busy)}
              onChange={(e) => {
                choose(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {busy === "photo" && <p className="text-sm text-text-muted">Getting the picture ready...</p>}
          {photo && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a blob URL */}
              <img src={photo.url} alt="Your photo" className="max-h-64 mx-auto rounded-lg border border-warm-gray" />
              <button type="button" onClick={read} disabled={Boolean(busy)} className={`${primaryBtn} w-full`}>
                Read the photo
              </button>
            </>
          )}
          {busy === "read" && (
            <p role="status" className="text-sm font-medium text-navy-dark animate-pulse">
              Reading the photo, this takes about 20 seconds.
            </p>
          )}
        </>
      )}

      {draft && (
        <>
          {(draft.warnings.length > 0 || draft.offline) && (
            <div role="alert" className="rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm p-3">
              <p className="font-semibold mb-1">Check these</p>
              <ul className="list-disc pl-5 space-y-1">
                {draft.offline && (
                  <li>The database is not connected. You are seeing the backup copy and cannot apply changes.</li>
                )}
                {draft.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h3 className="font-semibold text-navy-dark">Meetings</h3>
            <Toggle
              label="Replace the meeting schedule"
              on={replaceMeetings}
              onChange={(v) => {
                setReplaceMeetings(v);
                setConfirming(false);
              }}
            />
          </div>

          {replaceMeetings && (
            <div className="space-y-4">
              {DAY_ORDER.map((day) => {
                const rows = draft.meetings.filter((m) => m.day_of_week === day);
                if (!rows.length) return null;
                return (
                  <div key={day} className="space-y-2">
                    <h4 className="text-sm font-semibold text-navy-dark">{DAYS[day]}</h4>
                    {rows.map((m) => {
                      const { status, current: live } = diff[draft.meetings.indexOf(m)];
                      const badTime = !normalizeTime(m.time);
                      return (
                        <div key={m.key} className="rounded-lg border border-warm-gray p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${BADGES[status][1]}`}>
                              {BADGES[status][0]}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                edit((d) => ({ ...d, meetings: d.meetings.filter((x) => x.key !== m.key) }))
                              }
                              className={`${ghostBtn} text-red-700`}
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                              Delete
                            </button>
                          </div>
                          {status === "changed" && live && (
                            <p className="text-xs text-text-muted">
                              On the site: {live.tags.join(", ") || "no tags"}.{" "}
                              {live.note?.trim() ? `Note: ${live.note.trim()}` : "No note."}
                            </p>
                          )}
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              aria-label="Day"
                              value={m.day_of_week}
                              onChange={(e) => editMeeting(m.key, { day_of_week: Number(e.target.value) })}
                              className={inputCls}
                            >
                              {DAY_ORDER.map((d) => (
                                <option key={d} value={d}>
                                  {DAYS[d]}
                                </option>
                              ))}
                            </select>
                            <input
                              aria-label="Time"
                              aria-invalid={badTime}
                              placeholder="5:45 PM"
                              autoFocus={m.isNew}
                              value={m.time}
                              onChange={(e) => editMeeting(m.key, { time: e.target.value })}
                              onBlur={() => editMeeting(m.key, { time: normalizeTime(m.time) ?? m.time })}
                              className={`${inputCls} ${badTime ? "border-red-600" : ""}`}
                            />
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {PHOTO_TAGS.map((t) => {
                              const on = m.tags.includes(t);
                              return (
                                <button
                                  key={t}
                                  type="button"
                                  aria-pressed={on}
                                  onClick={() => toggleTag(m, t)}
                                  className={`rounded-full border px-3 py-2 text-sm ${
                                    on
                                      ? "border-navy bg-navy text-white"
                                      : "border-warm-gray bg-white text-navy-dark"
                                  }`}
                                >
                                  {t}
                                </button>
                              );
                            })}
                          </div>
                          <input
                            aria-label="Note"
                            placeholder="Note (optional)"
                            value={m.note}
                            onChange={(e) => editMeeting(m.key, { note: e.target.value })}
                            className={inputCls}
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() =>
                  edit((d) => ({
                    ...d,
                    meetings: [
                      ...d.meetings,
                      { key: nextKey++, isNew: true, day_of_week: 1, time: "", tags: ["Open"], note: "" },
                    ],
                  }))
                }
                className={`${ghostBtn} w-full`}
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Add a meeting
              </button>
              {removed.length > 0 && (
                <div className="rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm p-3">
                  <p className="font-semibold mb-1">Removed (on the site now, not in this list)</p>
                  <ul className="space-y-1">
                    {removed.map(({ current: c }) => (
                      <li key={c!.id}>
                        {DAYS[c!.day_of_week]} {c!.time}
                        {c!.tags.length ? ` (${c!.tags.join(", ")})` : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div>
            <h3 className="font-semibold text-navy-dark">Announcements</h3>
            <Toggle
              label="Update announcements"
              on={updateAnnouncements}
              onChange={(v) => {
                setUpdateAnnouncements(v);
                setConfirming(false);
              }}
            />
          </div>

          {updateAnnouncements && (
            <div className="space-y-3">
              {draft.announcements.length === 0 && (
                <p className="text-sm text-text-muted">No announcements found in the photo.</p>
              )}
              {draft.announcements.map((a) => (
                <div key={a.key} className="rounded-lg border border-warm-gray p-3 space-y-2">
                  <Toggle label="Add this" on={a.add} onChange={(add) => editAnnouncement(a.key, { add })} />
                  {isOnSite(a.title, draft.current.announcements) && (
                    <span className="inline-block rounded-full px-2.5 py-1 text-xs font-medium bg-amber-100 text-amber-900">
                      Already on the site
                    </span>
                  )}
                  <input
                    aria-label="Title"
                    value={a.title}
                    maxLength={120}
                    onChange={(e) => editAnnouncement(a.key, { title: e.target.value })}
                    className={inputCls}
                  />
                  <textarea
                    aria-label="Details"
                    value={a.body}
                    maxLength={2000}
                    rows={3}
                    onChange={(e) => editAnnouncement(a.key, { body: e.target.value })}
                    className={inputCls}
                  />
                  <p className="text-xs text-text-muted">
                    {a.category}, dated {a.date ?? "today"}
                  </p>
                </div>
              ))}
              {draft.current.announcements.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-navy-dark mb-1">On the site now</h4>
                  {draft.current.announcements.map((a) => (
                    <label key={a.id} className="flex items-center gap-3 py-2 text-sm text-navy-dark">
                      <input
                        type="checkbox"
                        className="w-6 h-6 shrink-0"
                        checked={removeIds.includes(a.id)}
                        onChange={(e) => {
                          setConfirming(false);
                          setRemoveIds(
                            e.target.checked ? [...removeIds, a.id] : removeIds.filter((id) => id !== a.id)
                          );
                        }}
                      />
                      <span>
                        Remove: {a.title} <span className="text-text-muted">({a.date})</span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {problem() && <p className="text-sm text-red-700">{problem()}</p>}
          {!confirming ? (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={Boolean(busy) || draft.offline || Boolean(problem())}
              className={`${primaryBtn} w-full`}
            >
              Apply to the live site
            </button>
          ) : (
            <div className="rounded-lg border border-navy p-3 space-y-3">
              <p className="font-medium text-navy-dark">{summary()}</p>
              {small && (
                <p className="text-sm text-red-700">
                  That is fewer than {MIN_MEETINGS} meetings. Only continue if this is the whole schedule.
                </p>
              )}
              <div className="flex gap-3">
                <button type="button" onClick={() => setConfirming(false)} className={`${ghostBtn} flex-1`}>
                  Cancel
                </button>
                <button type="button" onClick={apply} disabled={Boolean(busy)} className={`${primaryBtn} flex-1`}>
                  {busy === "apply" ? "Saving..." : "Yes, apply"}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {undo && (
        <button type="button" onClick={runUndo} disabled={Boolean(busy)} className={`${ghostBtn} w-full`}>
          <Undo2 className="w-4 h-4" aria-hidden="true" />
          {busy === "undo" ? "Undoing..." : "Undo the last photo update"}
        </button>
      )}
    </section>
  );
}
