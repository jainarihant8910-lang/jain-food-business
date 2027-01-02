"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const setup = fs.readFileSync(path.join(root, "supabase", "complete_setup.sql"), "utf8");

test("fresh database setup includes public foreign-key performance indexes", () => {
  assert.match(setup, /idx_att_marked_by/);
  assert.match(setup, /idx_cms_versions_published_by/);
});

test("fresh database setup removes duplicate unique indexes without dropping constraints", () => {
  assert.match(setup, /drop index if exists public\.exam_marks_student_subject_exam_unique/i);
  assert.match(setup, /drop index if exists public\.teacher_class_assignment_unique/i);
});
