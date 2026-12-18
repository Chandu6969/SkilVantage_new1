import assert from "node:assert/strict";
import test from "node:test";
import { reportDay, reportFileTitle, reportMonth } from "../src/lib/report-names";

test("dates read like the hand-typed names", () => {
  assert.equal(reportDay("2026-12-06"), "06 Dec, 2026");
  assert.equal(reportMonth("2026-12"), "Dec 2026");
});

test("report file names", () => {
  assert.equal(reportFileTitle({ section: "attendance", date: "2026-12-06" }), "Attendance Report 06 Dec, 2026");
  assert.equal(reportFileTitle({ section: "attendance", date: "2026-12-06", batchName: "SASI" }), "Attendance Report 06 Dec, 2026 - SASI");
  assert.equal(reportFileTitle({ section: "attendance", date: "2026-12-06", month: "2026-12" }), "Attendance Report Dec 2026");
  assert.equal(reportFileTitle({ section: "assignments", date: "2026-12-06", span: "daily", batchName: "WISE" }), "Assignment Report 06 Dec, 2026 - WISE");
  assert.equal(reportFileTitle({ section: "assignments", date: "2026-12-06", span: "monthly", month: "2026-11", batchName: "WISE" }), "Assignment Report Nov 2026 - WISE");
  assert.equal(reportFileTitle({ section: "assignments", date: "2026-12-06", span: "student", personName: "Divya Sri" }), "Assignment History - Divya Sri");
  assert.equal(reportFileTitle({ section: "teachers", date: "2026-12-06", month: "2026-12", personName: "Lova Raj" }), "Teacher Payment Report Dec 2026 - Lova Raj");
  assert.equal(reportFileTitle({ section: "person", date: "2026-12-06", personName: "Divya Sri" }), "Student Profile - Divya Sri");
  assert.equal(reportFileTitle({ section: "assignments", date: "2026-12-06", span: "batch", batchName: "SASI" }), "Assignment Status All - SASI");
  assert.equal(reportFileTitle({ section: "assignments", date: "2026-12-06", span: "batch", month: "2026-12", batchName: "SASI" }), "Assignment Status Dec 2026 - SASI");
  assert.equal(reportFileTitle({ section: "cash", date: "2026-12-06" }), "Cash Book Report All months");
  assert.equal(reportFileTitle({ section: "fees", date: "2026-12-06", batchName: "SASI" }), "Payment Statement All - SASI");
  assert.equal(reportFileTitle({ section: "attendance", date: "2026-12-06", batchName: "A/B: Batch" }), "Attendance Report 06 Dec, 2026 - A B Batch");
});
