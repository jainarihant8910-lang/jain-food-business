# CBS backend setup

## Architecture

- **Frontend:** existing static HTML, CSS and JavaScript.
- **API:** Vercel Node.js 22 serverless functions under `/api`.
- **Database and authentication:** Supabase PostgreSQL and Supabase Auth.
- **Permissions:** PostgreSQL Row Level Security (RLS), enforced by the database on every protected request.
- **Secrets:** Vercel environment variables. No service-role key belongs in browser code or this repository.

## Setup required before the backend can run

1. A school-authorised adult/administrator should create a Supabase project owned by CBS Public School.
2. Open the Supabase SQL Editor and run `supabase/schema.sql`.
3. In Supabase project settings, copy the project URL and the **publishable/anon public key**.
4. Connect this GitHub repository to a Vercel project. Use the repository root as the project root.
5. In Vercel Project Settings → Environment Variables, add:
   - `SUPABASE_URL` = the Supabase project URL
   - `SUPABASE_ANON_KEY` = the Supabase publishable/anon key
6. Redeploy the Vercel project after adding the variables.
7. In Supabase Authentication, invite/create each authorised staff user. Public self-registration must remain disabled.
8. Copy the invited user's Auth UUID and add an approved staff profile from the Supabase SQL Editor. Example (replace placeholders):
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

The initial API currently permits admissions staff, office, principal, vice principal and super admin to read admissions records. Student read access is available to the listed academic/office roles. Student create/update access is restricted to super admin, principal, vice principal and office. Timetable roles are enforced in the timetable API: VP, Principal, Timetable Admin 1 and Super Admin can publish; Timetable Admin 2 can prepare drafts but cannot publish. Teachers can view only their own assigned timetable entries. Attendance and teacher exam-entry access depend on active teacher-class and subject assignments. Exam marks follow draft → submitted → approved → published; only Principal, Vice Principal and Super Admin can approve/publish.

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
- `PATCH /api/timetable` — change timetable status; publishing checks class, teacher and room overlaps.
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
- `GET /api/students` — protected student list.
- `POST /api/students` — protected student creation.
- `PATCH /api/students` — protected student update.

## Current phase boundaries

- The public admission forms now submit to server API routes instead of saving the submitted details to local browser storage.
- The staff portal has a Supabase sign-in gate and a live backend data workspace.
- Student, admissions and website CMS database tables and RLS policies are included.
- Website CMS drafts and published content now use the backend when deployed; local browser storage remains a fallback for the public page.
- Attendance, fee, timetable, exam marks, staff leave, substitution and staff notification server APIs and database tables have now been added. The attendance register screen now loads active students and attendance records from the authenticated backend and saves attendance entries through the protected API. Leave decisions and substitution decisions create in-app notifications for affected staff. The existing attendance, fees and timetable screens still need to be connected to these APIs; do not assume their legacy browser-local buttons write to the backend.
- The existing fee, timetable, exam/result screens, substitution desk, staff leave screen, diary, staff directory and calendar modules still contain browser-local prototype workflows and are not yet connected to their APIs. Attendance, fee-management and timetable screens now use the protected backend APIs when staff are signed in. The timetable screen supports draft creation, editing, deletion, publishing and cancellation with role checks. Fee payments use a PostgreSQL function that locks the fee account while checking the balance, preventing simultaneous payment requests from exceeding the outstanding amount. The backend console can inspect server-side leave, substitution and notification records.
- Application document checkboxes record document readiness only. Actual file uploads and private storage policies are not yet implemented.
- Attendance, fee and timetable APIs append audit events for key writes. The audit table is not yet immutable against privileged database administrators, and not every legacy workflow is covered.
- Rate limiting, CAPTCHA, email/SMS delivery, automated backups, monitoring and formal security testing are still required before public production use.

## Security and school-data warning

Do not enter real student, parent, staff, marks, fee or medical information until CBS has formally authorised the system, a school-controlled Supabase/Vercel account is configured, access rules are reviewed, backups are enabled and the deployment has been tested. Use dummy records during development.

Never put a Supabase service-role key, database password, private API key or staff password in GitHub. Do not share credentials in chat. The public anon key is intentionally used by the client and is safe only when RLS policies are correctly enabled.

This repository does not contain a live database credential and cannot activate the backend until the school-owned Supabase and Vercel setup steps above are completed.
