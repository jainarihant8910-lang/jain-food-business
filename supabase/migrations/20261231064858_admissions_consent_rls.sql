drop policy if exists "public submit enquiry" on public.admission_enquiries;
create policy "public submit enquiry" on public.admission_enquiries
for insert to anon, authenticated
with check (status = 'new' and privacy_consent = true);

drop policy if exists "public submit application" on public.admission_applications;
create policy "public submit application" on public.admission_applications
for insert to anon, authenticated
with check (status = 'received' and privacy_consent = true);
