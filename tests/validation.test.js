"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { isDateOnly, isTime, isEmail } = require("../lib/validation");

test("date-only validator accepts real calendar dates", () => {
  assert.equal(isDateOnly("2027-01-02"), true);
  assert.equal(isDateOnly("2027-02-29"), false);
  assert.equal(isDateOnly("2027-13-01"), false);
  assert.equal(isDateOnly("02-01-2027"), false);
  assert.equal(isDateOnly("2027-1-2"), false);
});

test("email validator rejects malformed and overlong addresses", () => {
  assert.equal(isEmail("parent@example.com"), true);
  assert.equal(isEmail("a b@example.com"), false);
  assert.equal(isEmail("parent@"), false);
  assert.equal(isEmail("parent.example.com"), false);
  assert.equal(isEmail("x".repeat(156) + "@x.io"), false);
});

test("time validator accepts real 24-hour times only", () => {
  assert.equal(isTime("08:05"), true);
  assert.equal(isTime("23:59:59"), true);
  assert.equal(isTime("24:00"), false);
  assert.equal(isTime("12:60"), false);
  assert.equal(isTime("8:05"), false);
});
