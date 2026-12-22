import test from "node:test";
import assert from "node:assert/strict";
import {
  diffMeetings,
  isOnSite,
  scrubPersonalInfo,
  normalizeTime,
  orderMeetings,
  preferLiveForSame,
  sanitizeExtraction,
  validateApply,
  validateSnapshot,
} from "../lib/photo-plan.ts";

const m = (day_of_week: number, time: string, tags = ["Open"], note = "") => ({ day_of_week, time, tags, note });

test("normalizeTime", () => {
  const cases: [string, string | null][] = [
    ["545pm", "5:45 PM"],
    ["5:45 PM", "5:45 PM"],
    ["17:45", "5:45 PM"],
    ["9 am", "9:00 AM"],
    ["5.45 p.m.", "5:45 PM"],
    ["1200pm", "12:00 PM"],
    ["12 am", "12:00 AM"],
    ["noon", "12:00 PM"],
    ["00:30", "12:30 AM"],
    ["5:45", null],
    ["13 pm", null],
    ["25:00", null],
    ["9:75 am", null],
    ["soon", null],
    ["", null],
  ];
  for (const [input, want] of cases) assert.equal(normalizeTime(input), want, JSON.stringify(input));
});

test("sanitizer rejects bad days and times and strips extra fields", () => {
  const out = sanitizeExtraction({
    meetings: [
      { ...m(1, "545pm", ["big book", "Candlelight"]), id: "x", phone: "555" },
      m(7, "5:45 PM"),
      m(-1, "5:45 PM"),
      m(1.5, "5:45 PM"),
      { ...m(1, "5:45 PM"), day_of_week: "1" },
      m(2, "whenever"),
      null,
    ],
    announcements: [
      { title: " Potluck ", body: "b".repeat(5000), category: "party", date: "2027-02-30", extra: 1 },
      { title: "", body: "no title" },
    ],
    warnings: ["smudged", 5],
    secret: true,
  });
  assert.deepEqual(out.meetings, [m(1, "5:45 PM", ["Open", "Big Book"], "Candlelight")]);
  assert.deepEqual(Object.keys(out), ["meetings", "announcements", "warnings"]);
  assert.equal(out.announcements.length, 1);
  assert.deepEqual(
    { ...out.announcements[0], body: out.announcements[0].body.length },
    { title: "Potluck", body: 2000, category: "General", date: null }
  );
  assert.ok(out.warnings.includes("smudged"));
  assert.equal(sanitizeExtraction("junk").meetings.length, 0);
});

test("sanitizer puts Closed first and caps the lists", () => {
  assert.deepEqual(sanitizeExtraction({ meetings: [m(0, "9am", ["Men", "Closed"])] }).meetings[0].tags, [
    "Closed",
    "Men",
  ]);
  const out = sanitizeExtraction({
    meetings: Array.from({ length: 50 }, () => m(1, "9am")),
    announcements: Array.from({ length: 40 }, () => ({ title: "t" })),
  });
  assert.equal(out.meetings.length, 40);
  assert.equal(out.announcements.length, 30);
});

test("diffMeetings classifies added, removed, changed and unchanged", () => {
  const rows = diffMeetings(
    [m(1, "5:45 PM"), m(2, "9:45 AM"), m(3, "5:45 PM", ["Open"], "old")],
    [m(1, "545pm"), m(3, "5:45 PM", ["Open"], "new"), m(4, "7:00 PM")]
  );
  assert.deepEqual(
    rows.map((r) => [r.status, (r.proposed ?? r.current)!.day_of_week]),
    [
      ["unchanged", 1],
      ["changed", 3],
      ["added", 4],
      ["removed", 2],
    ]
  );
});

test("diffMeetings pairs two meetings at the same time by their details", () => {
  const rows = diffMeetings(
    [m(6, "9:00 AM", ["Closed", "Men"]), m(6, "9:00 AM", ["Closed", "Women"])],
    [m(6, "9:00 AM", ["Closed", "Women"]), m(6, "9:00 AM", ["Closed", "Men"])]
  );
  assert.deepEqual(rows.map((r) => r.status), ["unchanged", "unchanged"]);
});

test("orderMeetings puts morning before evening within each day", () => {
  const out = orderMeetings([m(2, "5:45 PM"), m(0, "12:00 PM"), m(2, "9:45 AM"), m(0, "9:00 AM")]);
  assert.deepEqual(
    out.map((x) => [x.day_of_week, x.time, x.sort_order]),
    [
      [0, "9:00 AM", 0],
      [0, "12:00 PM", 1],
      [2, "9:45 AM", 0],
      [2, "5:45 PM", 1],
    ]
  );
});

test("validateApply never drops a row silently", () => {
  const three = [m(1, "9am"), m(2, "9am"), m(3, "9am")];
  assert.ok(!("error" in validateApply({ meetings: three })));
  for (const body of [
    {},
    { meetings: [] },
    { meetings: [m(1, "9am")] },
    { meetings: [...three, m(9, "9am")] },
    { addAnnouncements: [{ title: "" }] },
    { removeAnnouncementIds: [1] },
  ]) {
    assert.ok("error" in validateApply(body), JSON.stringify(body));
  }
  assert.ok(!("error" in validateApply({ meetings: [m(1, "9am")], confirmSmall: true })));
});

test("validateSnapshot keeps hand typed values and rejects junk", () => {
  const snapshot = {
    meetings: [{ id: "1", day_of_week: 1, time: "Sunrise", tags: ["Other"], note: null, sort_order: 4 }],
    announcements: [],
    meetingsReplaced: true,
    addedAnnouncementIds: [],
    removedAnnouncementIds: [],
  };
  assert.equal(validateSnapshot(snapshot), snapshot);
  assert.ok("error" in validateSnapshot(null));
  assert.ok("error" in validateSnapshot({ ...snapshot, meetings: [{ day_of_week: 8 }] }));
});

test("scrubPersonalInfo removes phone numbers and email addresses", () => {
  for (const phone of [
    "770-555-1234",
    "(770) 555-1234",
    "770.555.1234",
    "7705551234",
    "+1 770 555 1234",
  ]) {
    assert.equal(scrubPersonalInfo(`Call Bob at ${phone}.`), "Call Bob.", phone);
    assert.equal(scrubPersonalInfo(phone), "", phone);
  }
  assert.equal(scrubPersonalInfo("Rides: call (770) 555-1234 for a ride"), "Rides: call for a ride");
  assert.equal(scrubPersonalInfo("Questions, email bob.s@example.co.uk"), "Questions, email");
});

test("scrubPersonalInfo leaves other text unchanged", () => {
  for (const value of [
    "",
    "Big Book Study,  first 164 pages ( ) ,",
    "Meets at 5:45 PM and 9:00 AM",
    "Potluck 12/25/2026 at 6:00 PM",
    "2026-12-25, 901 South Park St, 30117",
  ]) {
    assert.equal(scrubPersonalInfo(value), value);
  }
});

test("sanitizer scrubs notes, titles and bodies and warns once", () => {
  const warning = "Phone numbers or email addresses on the paper were left off the site.";
  const out = sanitizeExtraction({
    meetings: [m(1, "9am", ["Open", "ask 770-555-1234"], "Chair 770.555.1234")],
    announcements: [{ title: "Rides 7705551234", body: "Write a@b.org" }],
  });
  assert.doesNotMatch(JSON.stringify(out), /555|a@b/);
  assert.equal(out.announcements[0].title, "Rides");
  assert.deepEqual(out.warnings, [warning]);
  assert.deepEqual(sanitizeExtraction({ meetings: [m(1, "9am")] }).warnings, []);
});

test("isOnSite ignores case, spacing and punctuation", () => {
  const live = [{ title: "Group Conscience: Sunday's meeting!" }];
  assert.ok(isOnSite("  group conscience, sundays meeting ", live));
  assert.ok(!isOnSite("Group conscience", live));
  assert.ok(!isOnSite("!!!", [{ title: "???" }]));
});

const live = (day_of_week: number, time: string, tags: string[], note: string | null) => ({
  day_of_week,
  time,
  tags,
  note,
});
const status = (current: ReturnType<typeof live>, proposed: ReturnType<typeof m>) =>
  diffMeetings([current], [proposed]).map((r) => r.status);

test("diffMeetings calls the same meeting on paper and on the site unchanged", () => {
  assert.deepEqual(status(live(2, "9:45 AM", ["Open"], null), m(2, "9:45 AM")), ["unchanged"]);
  assert.deepEqual(
    status(live(4, "5:45 PM", ["Open", "Discussion"], null), m(4, "5:45 PM", ["Open", "Discussion"], "Discussion")),
    ["unchanged"]
  );
  assert.deepEqual(
    status(
      live(1, "5:45 PM", ["Open", "Big Book"], "Big Book Study, first 164 pages"),
      m(1, "5:45 PM", ["Open", "Big Book"], "Big Book Study (first  164 pages)")
    ),
    ["unchanged"]
  );
});

test("diffMeetings ignores tag order, case and a note that only repeats the tags", () => {
  const current = live(4, "5:45 PM", ["discussion", "OPEN"], null);
  assert.deepEqual(status(current, m(4, "5:45 PM", ["Open", "Discussion"], "Open discussion.")), ["unchanged"]);
  assert.deepEqual(status(current, m(4, "5:45 PM", ["Open", "Discussion"], "Discussion, bring a chip")), [
    "changed",
  ]);
});

test("diffMeetings still reports different tags as changed", () => {
  assert.deepEqual(
    status(live(4, "5:45 PM", ["Open", "Discussion"], null), m(4, "5:45 PM", ["Closed", "Discussion"])),
    ["changed"]
  );
});

test("preferLiveForSame keeps the live wording only on unchanged rows", () => {
  const current = [
    live(1, "5:45 PM", ["Open", "Big Book"], "Big Book Study, first 164 pages"),
    live(4, "5:45 PM", ["Open", "Discussion"], null),
    live(5, "5:45 PM", ["Open"], "Old note"),
  ];
  const proposed = [
    m(1, "5:45 PM", ["Open", "Big Book"], "Big Book Study (first 164 pages)"),
    m(4, "5:45 PM", ["Open", "Discussion"], "Discussion"),
    m(5, "5:45 PM", ["Open"], "New note"),
    m(6, "9:00 AM", ["Open"], "Added"),
  ];
  assert.deepEqual(
    preferLiveForSame(current, proposed).map((x) => x.note),
    ["Big Book Study, first 164 pages", "", "New note", "Added"]
  );
  assert.equal(proposed[1].note, "Discussion");
});

test("diffMeetings reads & as and, and an identical note as unchanged", () => {
  const current = live(0, "5:45 PM", ["Open", "11th Step"], "11th Step Prayer and Meditation");
  for (const note of ["11th Step Prayer & Meditation", "11th Step Prayer and Meditation"]) {
    assert.deepEqual(status(current, m(0, "5:45 PM", ["Open", "11th Step"], note)), ["unchanged"], note);
  }
});

test("diffMeetings keeps Step Study as a note under the 12 Step Study tag", () => {
  const current = live(3, "5:45 PM", ["Open", "12 Step Study"], "Step Study");
  assert.deepEqual(status(current, m(3, "5:45 PM", ["Open", "12 Step Study"], "Step Study")), ["unchanged"]);
  assert.deepEqual(status(current, m(3, "5:45 PM", ["Open", "12 Step Study"])), ["changed"]);
});
