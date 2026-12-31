alter table public.admission_enquiries
  add column if not exists email text,
  add column if not exists enquiry_type text not null default 'Admissions',
  add column if not exists message text not null default '',
  add column if not exists privacy_consent boolean not null default false,
  add column if not exists privacy_consent_at timestamptz;

alter table public.admission_applications
  add column if not exists privacy_consent boolean not null default false,
  add column if not exists privacy_consent_at timestamptz;

alter table public.admission_enquiries
  drop constraint if exists admission_enquiries_email_length,
  add constraint admission_enquiries_email_length check (email is null or char_length(email) <= 160),
  drop constraint if exists admission_enquiries_message_length,
  add constraint admission_enquiries_message_length check (char_length(message) <= 3000),
  drop constraint if exists admission_enquiries_type_length,
  add constraint admission_enquiries_type_length check (char_length(enquiry_type) between 1 and 60);

alter table public.admission_applications
  drop constraint if exists admission_applications_email_length,
  add constraint admission_applications_email_length check (email is null or char_length(email) <= 160);
