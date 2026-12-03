import assert from "node:assert/strict";
import test from "node:test";
import { DAY_CODE, OFF_DAY_LABEL, isDayStatus, isOffDay } from "../src/lib/class-days";

test("class cancelled and no class are accepted day marks", () => {
  assert.equal(isDayStatus("cancelled"), true);
  assert.equal(isDayStatus("noclass"), true);
  assert.equal(isDayStatus("holiday"), true);
  assert.equal(isDayStatus("party"), false);
  assert.equal(isDayStatus(""), false);
});

test("whole-day marks never count for or against attendance", () => {
  for (const status of ["holiday", "cancelled", "noclass"]) assert.equal(isOffDay(status), true);
  for (const status of ["present", "absent", "leave", "late"]) assert.equal(isOffDay(status), false);
});

test("codes and labels for the new days", () => {
  assert.equal(DAY_CODE.cancelled, "CC");
  assert.equal(DAY_CODE.noclass, "NC");
  assert.equal(OFF_DAY_LABEL.cancelled, "Class cancelled");
  assert.equal(OFF_DAY_LABEL.noclass, "No class");
});
