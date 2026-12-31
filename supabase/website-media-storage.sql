-- CBS website media library.
-- Public reads are allowed by the public bucket; mutations are limited by staff-role RLS.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cbs-website-media',
  'CBS Website Media',
  true,
  10485760,
  array['image/jpeg','image/png','image/webp','image/avif']
)
on conflict (id) do update
set name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "CBS website media editors read" on storage.objects;
create policy "CBS website media editors read"
on storage.objects for select to authenticated
using (
  bucket_id = 'cbs-website-media'
  and public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office')
);

drop policy if exists "CBS website media editors upload" on storage.objects;
create policy "CBS website media editors upload"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'cbs-website-media'
  and public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office')
);

drop policy if exists "CBS website media editors update" on storage.objects;
create policy "CBS website media editors update"
on storage.objects for update to authenticated
using (
  bucket_id = 'cbs-website-media'
  and public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office')
)
with check (
  bucket_id = 'cbs-website-media'
  and public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office')
);

drop policy if exists "CBS website media editors delete" on storage.objects;
create policy "CBS website media editors delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'cbs-website-media'
  and public.cbs_staff_role() in ('super_admin','principal','vice_principal','admissions','office')
);
