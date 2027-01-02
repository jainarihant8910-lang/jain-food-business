# CBS Public School — Website & Management Platform

This repository contains the CBS Public School, Dayalbagh, Agra website and staff management platform. The former Jain Food Business project has been replaced; no Jain Food Business content belongs in this repository.

## Main entry points

- `index.html` — public school homepage.
- `pages/` — separate public pages for school information, academics, admissions, enquiry, gallery, notices, contact, staff and disclosures.
- `management/index.html` — authenticated staff portal.
- `api/index.js` and `server-routes/` — Vercel API.
- `supabase/` — schema, setup bundle and migrations.

## Implemented backend workflows

The connected Vercel/Supabase backend includes:

- Supabase staff authentication, active staff-profile checks, rotating refresh-token handling and logout revocation.
- Database-backed admissions enquiries and initial applications, with server validation, privacy consent checks and staff workflow status handling.
- Student register APIs with role and class-scoped access.
- Student attendance and separate teacher-attendance/absence workflows.
- Staff leave requests and leadership approval.
- Substitution requirements and assignments, conflict/leave/absence validation, approval controls and in-app notifications.
- Timetable drafts, publishing/cancellation controls, conflict enforcement and version snapshots.
- Teacher class/subject assignments and teacher-scoped portal data.
- Exam mark windows, teacher submission, approval and publication.
- Fee accounts and payments through a database RPC with account locking and role checks.
- Website CMS drafts, published content, media storage, version history and role-controlled publishing.
- Diary, calendar, notifications and staff-directory APIs.
- PostgreSQL RLS and workflow constraints for protected records.

The live database has an active Super Admin staff profile. Staff identities and roles still require school verification before any real use.

## Prototype or incomplete modules

The following must not be treated as production school records unless their backend workflows are completed and tested:

- Academic session promotion, student exit/transfer and class allocation.
- Official certificate issuance and document archive.
- Some annual reporting and command-dashboard metrics.
- Some diary/calendar editing and notification functions.
- Parent/student portal features.
- Some document workflows and uploads outside the CMS media library.
- Full arbitrary-layout, direct-manipulation website editing. The CMS supports page/section/element editing, ordering, visibility, media, drafts and publishing, but is not a complete freeform page builder.

These modules should remain hidden from operational roles or clearly marked as prototypes until implemented and verified.

## Development checks

Requirements: Node.js 22.

```bash
npm run check
npm test
npm run build
```

GitHub Actions runs syntax checks, static-page reference checks and Node tests. These are not substitutes for authenticated browser end-to-end testing.

## Security and release gates

Do not enter real student, parent, staff, marks, fee or medical information until the school has formally authorised the system and approved the operating environment.

Before school-wide use:

1. Enable Supabase leaked-password protection.
2. Review the three SECURITY DEFINER RPC warnings and retain only the minimum required execution grants.
3. Add effective abuse controls/rate limiting to public forms.
4. Configure and test database backups, restore procedures, monitoring and alerting.
5. Complete authenticated browser tests for every role, including forbidden-route/API attempts, token refresh, logout, CMS publishing/uploads, fee recording, exams, leave and substitutions.
6. Complete or disable all prototype modules listed above.
7. Obtain school approval for website text, photos, contact details, privacy notice, fee rules, role matrix, data retention and processing responsibilities.
8. Deploy and verify a preview from the latest branch commit before considering production promotion.

The current production alias is not approved for promotion from this branch. Use dummy test data only.
