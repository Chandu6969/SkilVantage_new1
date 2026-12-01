import assert from "node:assert/strict";
import test from "node:test";
import { readSignedSession, signSession } from "../src/lib/auth";

test("a signed desk session can be read without the database", () => {
  const previous = process.env.ADMIN_PASSWORD;
  process.env.ADMIN_PASSWORD = "desk-password-3847";
  try {
    const session = signSession("admin", false);
    const read = readSignedSession(session.token);
    assert.equal(read?.role, "admin");
    assert.equal(readSignedSession(`${session.token}x`), null);
  } finally {
    if (previous === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previous;
  }
});
