# CBS backend setup

## Architecture

- **Frontend:** existing static HTML, CSS and JavaScript.
- **API:** Vercel Node.js 22 serverless functions under `/api`.
- **Database and authentication:** Supabase PostgreSQL and Supabase Auth.
- **Permissions:** PostgreSQL Row Level Security (RLS), enforced by the database on every protected request.
- **Secrets:** Vercel environment variables. No service-role key belongs in browser code or this repository.

## Setup required before the backend can run

1. The CBS Supabase project is already connected and active (`CBS School Management`, project ref `polsrrlqjlbpekmtmxdm`, region `eu-west-1`). Do not create a duplicate project.
2. For a **fresh project**, open the Supabase SQL Editor and run `supabase/complete_setup.sql` once. It bundles the schema and supporting migrations in the required order. Do not rerun the bundle over an existing live database; use the individual migration files only for a planned upgrade.
3. The project's URL and publishable/anon public key are configured in the Vercel environment. Never add a service-role key to the frontend or repository.
4. Connect this GitHub repository to a Vercel project. Use the repository root as the project root.
5. In Vercel Project Settings → Environment Variables, add:
   - `SUPABASE_URL` = the Supabase project URL
   - `SUPABASE_ANON_KEY` = the Supabase publishable/anon key
7. Redeploy the Vercel project after any environment-variable change. The current production deployment must be checked against the latest Git commit before launch.
8. In Supabase Authentication, invite/create each authorised staff user. Public self-registration must remain disabled. Staff Auth users and active staff profiles already exist in the connected database. Before launch, verify each account's identity, role, active status and access scope with the school; do not create duplicate accounts.
9. Copy the invited user's Auth UUID and add an approved staff profile from the Supabase SQL Editor. Example (replace placeholders):
   ```sql
   insert into public.staff_profiles (user_id, full_name, role)
   values ('AUTH_USER_UUID', 'Approved Staff Name', 'super_admin');
   ```
   Use the least-privileged role that matches the staff member's actual duties.

## Staff roles currently recognised

- `super_admin`
- `principal`
- `vice_principal`
- `timetable_admin_1`
- `timetable_admin_2`
- `teacher`
- `admissions`
- `office`
- `fee_counter`

The live role matrix is intentionally least-privilege. Principal and timetable-admin roles are restricted to the permissions explicitly enabled in the current application; do not assume older role descriptions below are current. Verify the role matrix against the live API and RLS policies before onboarding.

The current live API and RLS role matrix is narrower than the original prototype. Teacher access is limited to assigned teaching work; Fee Counter is limited to Fees & Accounts; Admissions can access admissions and Website Editor; Office has operational student/admissions/teacher-attendance/substitution/staff functions; Vice Principal has designated approval and academic oversight functions; Super Admin has broad administration. Principal and Timetable Admin 1/2 remain restricted pending explicit permission approval. Confirm the exact UI/API/RLS permissions in the current branch before assigning real staff.

## API routes added

- `GET /api/health` — API status and whether environment variables exist.
- `GET /api/config` — public Supabase URL and anon key for the staff sign-in client. The anon key is not a secret; RLS is mandatory.
- `GET /api/me` — validates a Supabase access token and active staff profile.
- `POST /api/enquiries` — public admission enquiry submission.
- `GET /api/enquiries` — protected staff enquiry list.
- `POST /api/applications` — public admission application submission.
- `GET /api/applications` — protected staff application list.
- `GET /api/cms` — public published website content; authenticated editors can also read draft content.
- `PUT /api/cms` — save a protected website CMS draft.
- `POST /api/cms` — publish the saved CMS draft.
- `DELETE /api/cms` — discard the CMS draft.
- `GET /api/attendance` — protected attendance records; teacher access is limited by assigned classes.
- `POST /api/attendance` — upsert a daily student attendance entry.
- `GET /api/fees` — protected fee accounts and payment history.
- `POST /api/fees` — create a fee account.
- `PATCH /api/fees` — record a partial or full payment after checking the outstanding balance.
- `GET /api/timetable` — protected published timetable and authorised staff views.
- `POST /api/timetable` — create a timetable draft with conflict checks.
- `PATCH /api/timetable` — edit drafts or change status; publishing checks class, teacher and room overlaps.
- `DELETE /api/timetable` — delete draft entries only; published entries must be cancelled.
- `GET /api/timetable-versions` — list centrally stored timetable snapshots for authorised timetable managers.
- `POST /api/timetable-versions` — save a published timetable snapshot or restore a snapshot as new drafts; restore is restricted to timetable approvers.
- `GET /api/staff-directory` — list staff profiles for authorised operational managers.
- `PATCH /api/staff-directory` — Super Admin-only updates to existing staff names, roles and active status; cannot remove the final active Super Admin.
- `GET /api/exams` — protected exam marks list.
- `POST /api/exams` — create teacher-entered marks, restricted by class/subject assignment.
- `PATCH /api/exams` — submit, approve and publish marks with role and transition checks.
- `GET /api/substitutions` — protected substitution records; teachers see only duties involving their account.
- `POST /api/substitutions` — create a pending substitution after checking published timetable, teacher commitments, class conflicts and approved leave.
- `PATCH /api/substitutions` — approve, reject or cancel; approval requires Vice Principal, Timetable Admin 1 or Super Admin.
- `GET /api/staff-leave` — protected leave requests; teachers see their own.
- `POST /api/staff-leave` — submit leave requests and check overlapping requests.
- `PATCH /api/staff-leave` — approve or reject through authorised leadership roles.
- `GET /api/notifications` — retrieve notifications for the signed-in staff member.
- `PATCH /api/notifications` — mark an individual notification as read.
- `GET /api/diary` — retrieve diary and homework entries, with teacher access restricted to their own entries.
- `POST /api/diary` — create a lesson-topic/homework draft for an assigned class.
- `PATCH /api/diary` — publish or return a draft to draft status; publication is restricted to Principal, Vice Principal and Super Admin.
- `GET /api/calendar` — retrieve school calendar events and filter by date range or status.
- `POST /api/calendar` — create a school event draft.
- `PATCH /api/calendar` — publish a draft event; publication is restricted to Principal, Vice Principal and Super Admin.
- `GET /api/students` — protected student list.
- `POST /api/students` — protected student creation.
- `PATCH /api/students` — protected student update.

## Current phase boundaries

- Public admission enquiry and application forms submit through server API routes and require explicit parent/guardian privacy consent. Database RLS independently enforces the consent flag.
- Staff sign-in uses Supabase Auth and validates an active CBS staff profile.
- The backend console reads server-side admissions, student, attendance, fee, timetable, exam, leave, substitution and notification records, subject to role permissions. The staff directory and timetable version history are also connected to authenticated APIs.
- Website CMS drafts and published content use the backend when configured; the public page retains a local fallback.
- **Attendance screen:** loads active students and saved attendance from the database, restricts teacher access to assigned classes, and saves daily status through the protected API.
- **Fee screen:** loads fee accounts and payment history, creates accounts, records partial/full payments and shows outstanding balances. Payment recording uses a row-locked PostgreSQL function to prevent concurrent overpayment.
- **Timetable screen:** loads server records and supports draft creation, draft editing/deletion, publishing and cancellation. Publishing is role-controlled and checks overlapping class, teacher and room allocations. Timetable version history and bulk editing are not yet migrated. PostgreSQL also enforces the draft/publish/cancel transition rules and draft-only deletion.
- **Teacher Schedule screen:** displays the signed-in teacher's published periods, approved substitute duties and private notifications. The Teacher Portal now uses the signed-in identity and server-scoped class assignments; it no longer allows selecting another teacher identity.
- **Staff leave desk:** the leave request portion is connected to the authenticated `/api/staff-leave` service. Signed-in staff can submit their own requests; authorised leaders can approve or reject; the API records decisions and creates staff notifications. The staff directory reads and updates authorised staff profiles through the backend. Creating Auth identities remains an administrator action in Supabase Auth; the application does not create passwords or public signups. Staff leave and substitution migrations must be applied before live use. **Substitution Desk:** connected to the authenticated substitution API for viewing assignments, submitting requests against published timetable periods, approving/rejecting pending requests and cancelling approved assignments. The UI requires the substitute teacher's Supabase Auth UUID; it does not yet provide a searchable staff-account picker or a bulk full-day absence wizard. The API validates active teacher accounts, timetable clashes, approved leave and overlapping duties, and sends in-app notifications to the affected staff. Only Vice Principal and Super Admin can approve substitutions. Principal and Timetable Admin 1/2 remain restricted pending explicit permission approval. The teacher-attendance absence register now creates substitution requirements for affected published timetable periods; future-dated timetable effective-from handling still requires end-to-end validation.
- **Digital school diary screen:** connected to the authenticated diary API. It loads server records, creates drafts for the signed-in staff account (which must have an active class assignment), and allows Principal, Vice Principal and Super Admin to publish drafts. Existing server entries are view-only; editing, deletion, parent/student visibility and notification delivery are not yet implemented. Run the separate migration `supabase/diary-calendar.sql` before enabling this module. Without a configured backend, the screen is clearly labelled demo mode and stores records only in this browser.
- School calendar has a backend API and separate migration (`supabase/school-calendar.sql`) for event drafts and publication. The management calendar now loads server records after staff authentication, creates server-side drafts and lets Principal, Vice Principal or Super Admin publish drafts. Editing existing server events, withdrawal, deletion and audience notifications remain pending. Without a configured backend, the screen uses local demo data.
- The authenticated Exams & Results workflow reads student and assignment data, saves server-side marks drafts and uses protected submit/approve/publish transitions. Advanced result-processing settings and some report outputs remain prototype-only.
- The Student Register uses the protected student API. Academic session promotion, class allocation, student exit and some extended student-file workflows remain browser-local prototypes and must not be used for official records.
- Application document checkboxes record document readiness only. Actual secure file uploads and private storage policies are not implemented. Public forms now link to a privacy notice and require consent.
- Audit events are appended for key backend writes. The audit table is not immutable against privileged database administrators, and not every workflow is covered.
- Rate limiting, CAPTCHA, email/SMS delivery, automated backups, monitoring and formal security testing are still required before public production use.

## CMS publishing and database approval controls

- The staff Website Editor can target the homepage and each dedicated school page, edit page-hero text, links, images, colour, typography, width, alignment and spacing, and add/reorder/hide custom content sections. The public pages load only published CMS content; staff drafts remain private behind staff authentication.
- The editor supports page-specific hero settings, global branding/navigation/footer settings, CMS-created public pages, custom sections, and individual safe content elements (headings, paragraphs, images, buttons, dividers and spacers). Staff can edit text, links, image URLs, widths, alignment, spacing, visibility and order, then save drafts and publish. New pages use a shared dynamic template and are added to navigation automatically. Existing page-specific forms, tables, gallery item collections and some component positions are not yet all represented as drag-and-drop CMS components; this is an expanded section/element builder, not yet a complete arbitrary-layout page builder.
- For an existing database, the security hardening and admissions privacy/consent migrations are recorded in `supabase/migrations/`. The live database was inspected after application; RLS now limits leave decisions and substitution approvals, and public admissions inserts require consent.
- For a fresh database, `supabase/complete_setup.sql` includes the security-hardening migration at the end.

## Security and school-data warning

Do not enter real student, parent, staff, marks, fee or medical information until CBS has formally authorised the system, a school-controlled Supabase/Vercel account is configured, access rules are reviewed, backups are enabled and the deployment has been tested. Use dummy records during development.

Never put a Supabase service-role key, database password, private API key or staff password in GitHub. Do not share credentials in chat. The public anon key is intentionally used by the client and is safe only when RLS policies are correctly enabled.

The connected Supabase project is active and the Vercel environment variables are configured. An active Super Admin staff profile is already present in the live database. The school must verify its identity, role and account access; do not create a duplicate profile. Authenticated end-to-end testing remains pending.


### Teacher class and subject assignments

Apply `supabase/teacher-assignments.sql` after the main schema. It grants authorised timetable managers read access to active staff profiles and teacher assignments, while teachers retain access to their own assignment records. `api/teacher-assignments.js` provides authenticated assignment listing, creation and deactivation. Teacher Auth accounts must be provisioned by the school first; this API does not create login accounts.


### Latest frontend integrations

- **Admissions & Enquiries:** the signed-in admissions workspace now reads website applications and enquiries from Supabase, updates workflow statuses through protected PATCH routes, records audit events and exports the combined register. Public enquiry fields are mapped to the database schema; both public forms require parent/guardian consent.
- **Teacher Portal:** replaced the demo teacher selector with a signed-in teacher workspace. Timetable, class/subject assignments, attendance, exam marks and diary entries are fetched and saved through APIs that derive teacher identity from the access token.
- **Overview dashboard:** signed-in staff see database-backed counts and personal notifications rather than fabricated demo totals.
- **Examinations:** the authenticated Exams & Results screen reads marks and active students from the APIs, saves marks as server drafts, and uses server-validated draft/submitted/approved/published transitions. Published records can be printed in grouped student result-card format. Approval is restricted to Principal, Vice Principal and Super Admin.
- **Teacher assignments:** authorised timetable managers can list active teacher accounts, create class/subject assignments and deactivate assignments. The school must first create teacher Auth accounts and apply `supabase/teacher-assignments.sql`.
- **Student register:** authenticated staff now read the server student register. Authorised office/leadership roles can add and edit student identity and guardian fields. Document file uploads and complete student-file management remain outstanding.

The database schema and tracked project migrations have been inspected/applied. GitHub CI runs JavaScript syntax checks, static-page checks and API boundary tests. Authenticated end-to-end tests remain pending; staff Auth users and an active Super Admin profile are present but must be verified by the school.


### Timetable version history

- Apply `supabase/timetable-versions.sql` after the main schema.
- Authorised timetable editors can save named snapshots of the currently published timetable. Snapshots are centrally stored and visible across devices.
- Vice Principal and Super Admin can restore a snapshot. Restore creates new draft entries and preserves existing published entries; staff must review the drafts, resolve any conflicts (including cancelling replaced published periods where appropriate), then publish through the normal approval workflow.
- Principal and Timetable Admin 1/2 remain restricted to the permissions explicitly enabled in the current role matrix. Teachers cannot access version management.


### Staff directory

`GET /api/staff-directory` lists staff profiles for authorised managers. `PATCH /api/staff-directory` is Super Admin only and can update the full name, approved role and active status of an existing profile. Staff Auth users must be invited/created first through the trusted Supabase Auth administration; this API intentionally cannot create credentials or public signups.

## Production launch gates — do not skip

The following items remain open even though the database and CI checks pass:

1. **Enable leaked-password protection** in Supabase Auth password-security settings. The current Supabase security advisor reports it disabled: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection
2. **Review the three SECURITY DEFINER RPC warnings.** The current functions are intentionally callable by authenticated staff and contain role checks; do not revoke them blindly because fee recording and the restricted leave-availability lookup depend on them. Re-run the security advisor after any change.
3. **Add abuse controls to public forms.** Rate limiting and CAPTCHA/Bot protection are not yet implemented.
4. **Configure and test backups, restore procedures, monitoring and alerting.** These are operational requirements, not code-only tasks.
5. **Complete authenticated browser end-to-end tests** for every staff role, including direct URL/API attempts outside the role's allowed modules, token refresh, logout, uploads, publishing, fee receipts, exam approval and substitution workflows.
6. **Complete or disable remaining prototype modules** before staff use. Certificate issuance, student exit/transfer, class allocation, some document workflows, parent/student portal features and some reporting remain incomplete or browser-local.
7. **Obtain school approval** for the public website copy, school photographs, contact details, privacy notice, fee rules, staff role matrix, retention policy and data-processing responsibilities.
8. **Deploy and verify a new preview from the latest branch commit** before any production promotion. The current production alias still points to an older `main` commit. Do not promote a preview until the full checklist passes.

The current performance advisor reports no remaining performance warnings after indexing the public foreign keys, optimising `auth.uid()` policy calls and removing duplicate unique indexes. The current security advisor still reports the leaked-password protection setting and the three intentional SECURITY DEFINER functions above.
