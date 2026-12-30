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

The initial API currently permits admissions staff, office, principal, vice principal and super admin to read admissions records. Student read access is available to the listed academic/office roles. Student create/update access is restricted to super admin, principal, vice principal and office. Timetable-specific role rules still need to be implemented in their dedicated APIs.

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
- `GET /api/students` — protected student list.
- `POST /api/students` — protected student creation.
- `PATCH /api/students` — protected student update.

## Current phase boundaries

- The public admission forms now submit to server API routes instead of saving the submitted details to local browser storage.
- The staff portal has a Supabase sign-in gate and a live backend data workspace.
- Student, admissions and website CMS database tables and RLS policies are included.
- Website CMS drafts and published content now use the backend when deployed; local browser storage remains a fallback for the public page.
- Existing attendance, fees, exams/results, timetable, substitutions, diary, staff, calendar and CMS modules still contain browser-local prototype workflows. They are **not yet migrated** to shared server data.
- Application document checkboxes record document readiness only. Actual file uploads and private storage policies are not yet implemented.
- The audit table exists, but a complete immutable audit event pipeline is not yet wired to every write.
- Rate limiting, CAPTCHA, email/SMS delivery, automated backups, monitoring and formal security testing are still required before public production use.

## Security and school-data warning

Do not enter real student, parent, staff, marks, fee or medical information until CBS has formally authorised the system, a school-controlled Supabase/Vercel account is configured, access rules are reviewed, backups are enabled and the deployment has been tested. Use dummy records during development.

Never put a Supabase service-role key, database password, private API key or staff password in GitHub. Do not share credentials in chat. The public anon key is intentionally used by the client and is safe only when RLS policies are correctly enabled.

This repository does not contain a live database credential and cannot activate the backend until the school-owned Supabase and Vercel setup steps above are completed.
