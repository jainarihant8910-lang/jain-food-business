# CBS Public School — Website & Management Prototype

This repository has been repurposed for CBS Public School, Dayalbagh, Agra. The former Jain Food Business project files were removed at the owner's request.

## Entry points
- `index.html` — public school website homepage
- `management/index.html` — staff management portal
- `public/` — public website assets and source page

## Public website prototype
- Responsive homepage with About, Academics, School Life, Notices and Admissions sections
- Admission enquiry form with client-side validation
- Staff portal link

## Management portal prototype
- Dashboard and navigation for students, admissions, exams/results, timetable, substitutions, attendance, fees, homework/diary, staff, academic planning, calendar, certificates/documents, analytics, website editor and settings
- Student information system: searchable student profiles, admission IDs, class/section allocation, guardian/contact details, emergency contact, address, house and status
- Student document checklist (metadata only; no files uploaded)
- Printable demo result cards using published marks, plus printable student register
- Examination workflow with marks draft, teacher submission, examination approval, publication and bulk report-card printing (simulated in browser)
- Teacher-to-class/subject/exam assignment register, assignment-matched marks entry and correction-request tracking (simulated in browser)
- Class-wise daily attendance register with date selection, Present/Absent/Late/Excused/Unmarked statuses, mark-all-present, saved history, print and CSV export (browser-only; attendance roster reads the demo student information profiles)
- Fee ledger with student-linked accounts, class fee structure templates, concessions, partial/full payment recording, balance calculation, payment history, printable demo receipts and CSV reports (browser-only)
- Digital school diary and homework: date/class/subject/teacher, lesson topics, chapter/unit, homework and due dates, syllabus coverage, draft/publish states, editing, filtering and CSV export (browser-only)
- Academic syllabus planner: class/subject-wise units, teacher, planned start and target dates, status tracking, completion percentage, search/filter and CSV export (browser-only)
- Staff management: employee directory, employee IDs, designations, departments, contact and assignment fields, active/inactive status, leave requests, overlap checks, pending approval, approve/reject actions, indicative leave balance and CSV exports (browser-only)
- School calendar and events: monthly calendar, holidays, examinations, school events, meetings, deadlines, date/time ranges, audience and venue, draft/publish states, overlap validation, print and CSV export (browser-only)
- Student and other module demo records
- Local-browser record add/edit/delete and CSV export for supported modules
- Timetable preview and substitution approval demonstration
- Website hero preview editor
- Responsive desktop and mobile layouts

## Run locally
Open `index.html` for the public website. Open `management/index.html` for the staff portal.

## Important limitations
This is a front-end prototype, not a production school system. Demo records are stored in browser localStorage and are not shared between devices or staff. There is no real login, server, database, secure file storage, server-side role enforcement, official notification service or production report-card workflow. The public enquiry form does not send data to the school. Do not enter real student, parent or staff information.

Before production use, the school must authorise the project and provide an approved backend, secure authentication, role-based access controls enforced server-side, private document storage, audit logs, backups, data retention rules and security/privacy testing.

## Planned production implementation
1. Complete student information, admissions, secure document upload and review.
2. Exam setup, teacher marks entry, approval, report card generation and printing.
3. Timetable editor, teacher absence, substitute recommendations, approval and notifications.
4. Attendance, fee records, homework/diary, staff leave and calendar.
5. Full visual website editor with drafts, preview, version history and publishing permissions.
6. Parent/student/teacher portals, secure backend and operational reports.

- Academic sessions and student promotion: session register, date ranges, active-session selection, class strength, bulk student promotion/retention/transfer decisions, student profile update integration and CSV promotion history (browser-only demo).
- Certificate and document desk: student-linked bonafide, character, transfer, school-leaving and study certificate records; configurable print headings/footers/signatory labels; generated document numbers, preview/print, void register and CSV export (browser-only demo; not official issuance).
- Annual school report builder: selectable reporting period, student strength by class, attendance rate from marked records, published examination summaries, fee collections and current outstanding balance, staff/leave, diary and published event counts, print view and CSV export (browser-only demonstration; uses available local records).

- Student withdrawal and transfer desk: submit exit requests, record reasons and supporting-document checklist, review and approve requests, flag indicative outstanding fee balances, complete exit decisions, retain student profiles and export the register (browser-only demo; no official certificate issuance).

- School document register: metadata-only records, categories and folders, owner/reference/tags, review and expiry dates, draft/pending/approved/archived states, metadata version history, overdue review indicators, search/filter and CSV export (browser-only; no file upload or secure storage).

- School command dashboard: dynamic browser-local summaries for student profiles, staff, daily attendance, fee ledger, exam marks, pending substitutions and leave, overdue document reviews, upcoming published calendar events, and quick navigation (prototype metrics only; not verified school-wide data).

- Automatic class and section allocation: configure target-grade sections and maximum capacity, load source-class students, generate balanced allocation previews using existing section strength, block over-capacity allocations, review before applying, update student profiles with progression history, and export allocation history (browser-only prototype; no secure approval or audit controls).


## Backend foundation (setup required)
- Vercel Node.js 22 API routes and Supabase PostgreSQL/Auth integration.
- Public admission enquiry/application submissions now use server APIs.
- Protected staff sign-in and a live backend data console.
- Student API and database schema with Row Level Security.
- Setup instructions: [BACKEND_SETUP.md](BACKEND_SETUP.md).

The Supabase backend and Vercel environment are connected. Staff authentication and several core workflows use server-backed APIs and PostgreSQL Row Level Security. However, this is **not yet approved for school-wide production use**: multiple legacy modules remain browser-local or partially implemented, authenticated end-to-end testing is incomplete, public-form abuse controls and operational monitoring/backups need completion, and the school must approve all content, roles, policies and data handling. Use dummy data until formal approval and the launch checklist are complete.


### Additional backend workflows
- Staff leave requests with date-overlap checks and leadership decisions.
- Substitution assignments with teacher/class conflict checks and approved-leave checks.
- Role-controlled substitution approval and cancellation.
- Private in-app notifications for affected teachers and authorised substitution approvers.
- Notification read/unread handling.
- API setup and role details are maintained in [BACKEND_SETUP.md](BACKEND_SETUP.md).


### Server-backed staff screens
- Attendance register reads active student records and saves attendance through the authenticated API.
- Fee management creates fee accounts, records payments, and shows balances and payment history. Payment writes use an account-level database lock.
- Timetable management creates and edits drafts, publishes with overlap checks, cancels published entries, and deletes drafts only.
- Teacher Schedule reads the signed-in teacher's published timetable, approved substitute duties and private notifications.
- Local demo mode remains available when no authenticated backend session exists. It must not be used as an official school record.
