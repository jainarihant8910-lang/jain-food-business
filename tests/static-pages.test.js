const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const publicPages = [
  "index.html",
  "pages/about.html",
  "pages/academics.html",
  "pages/activities.html",
  "pages/admissions.html",
  "pages/awards.html",
  "pages/competition-schedule.html",
  "pages/contact.html",
  "pages/content.html",
  "pages/digital-activities.html",
  "pages/disclosure.html",
  "pages/enquiry.html",
  "pages/extracurricular.html",
  "pages/facilities.html",
  "pages/gallery.html",
  "pages/messages.html",
  "pages/notices.html",
  "pages/privacy.html",
  "pages/staff.html",
  "management/index.html"
];

function read(relative) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

test("all declared public and staff entry pages exist", () => {
  for (const file of publicPages) {
    assert.ok(fs.existsSync(path.join(root, file)), `Missing page: ${file}`);
  }
});

test("every local HTML, CSS, and JavaScript reference resolves", () => {
  const htmlFiles = publicPages.filter(file => file.endsWith(".html"));
  const failures = [];
  for (const file of htmlFiles) {
    const html = read(file);
    const refs = [...html.matchAll(/(?:href|src)=["']([^"'#]+)["']/gi)];
    for (const match of refs) {
      const value = match[1].trim();
      if (!value || /^(https?:|mailto:|tel:|data:|javascript:)/i.test(value) || value.startsWith("//")) continue;
      const pathname = decodeURIComponent(value.split("?")[0]);
      const resolved = path.resolve(path.dirname(path.join(root, file)), pathname);
      if (!resolved.startsWith(root + path.sep) && resolved !== root) {
        failures.push(`${file}: reference escapes project root: ${value}`);
      } else if (!fs.existsSync(resolved)) {
        failures.push(`${file}: missing local reference: ${value}`);
      }
    }
  }
  assert.deepEqual(failures, []);
});

test("main and inner pages expose the required navigation and responsive assets", () => {
  const home = read("index.html");
  assert.match(home, /class="hero-image"/);
  assert.match(home, /pages\/admissions\.html/);
  assert.match(home, /pages\/enquiry\.html/);
  assert.match(home, /management\/index\.html/);
  assert.match(home, /name="privacy_consent"/, "Homepage enquiry must require privacy consent");
  assert.match(home, /name="message"/, "Homepage enquiry must collect the message required by the API");
  const siteCss = read("public/site.css");
  assert.match(siteCss, /\.enquiry-card \.consent-line/);
  assert.match(siteCss, /\.enquiry-card textarea/);
  assert.match(home, /pages\/privacy\.html/, "Homepage enquiry must link to the privacy notice");

  for (const file of publicPages.filter(file => file.startsWith("pages/"))) {
    const html = read(file);
    assert.match(html, /name="viewport"/, `${file} lacks a responsive viewport`);
    assert.match(html, /inner-pages\.css/, `${file} lacks the shared page stylesheet`);
    assert.match(html, /inner-pages\.js/, `${file} lacks the page navigation script`);
  }
});
