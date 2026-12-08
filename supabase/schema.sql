-- Portal Pengaduan Tanah Kota Bitung
-- Jalankan seluruh file ini di Supabase SQL Editor sebagai project owner.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'Pegawai',
  role text not null default 'petugas' check (role in ('admin','petugas')),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  report_number text not null unique,
  name text not null,
  phone text not null,
  district text not null check (district in ('Aertembaga','Girian','Lembeh Selatan','Lembeh Utara','Madidir','Maesa','Matuari','Ranowulu')),
  address text not null,
  category text not null,
  title text not null,
  description text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  geometry jsonb, -- GeoJSON Polygon hasil digitasi warga (perkiraan, bukan batas kadastral resmi)
  photo_path text,
  status text not null default 'menunggu' check (status in ('menunggu','diperiksa','terkonfirmasi','ditolak')),
  response text,
  verified_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists reports_created_at_idx on public.reports(created_at desc);
create index if not exists reports_district_idx on public.reports(district);
create index if not exists reports_status_idx on public.reports(status);

alter table public.reports add column if not exists geometry jsonb;

-- Otomatis membuat profil petugas untuk akun baru. Administrator dapat mengubah role melalui SQL.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles(id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)), 'petugas')
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.current_staff_role()
returns text language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

alter table public.profiles enable row level security;
alter table public.reports enable row level security;

-- Pegawai dapat membaca profil sendiri; admin dapat membaca dan mengubah semua profil.
drop policy if exists "profile self read" on public.profiles;
create policy "profile self read" on public.profiles for select to authenticated using (id = auth.uid() or public.current_staff_role() = 'admin');
drop policy if exists "admin manages profiles" on public.profiles;
create policy "admin manages profiles" on public.profiles for all to authenticated using (public.current_staff_role() = 'admin') with check (public.current_staff_role() = 'admin');

-- Data laporan lengkap hanya dapat dibaca dan diperbarui oleh pegawai terautentikasi.
drop policy if exists "staff reads reports" on public.reports;
create policy "staff reads reports" on public.reports for select to authenticated using (public.current_staff_role() in ('admin','petugas'));
drop policy if exists "staff updates reports" on public.reports;
create policy "staff updates reports" on public.reports for update to authenticated using (public.current_staff_role() in ('admin','petugas')) with check (public.current_staff_role() in ('admin','petugas'));

-- Warga mengirim laporan melalui RPC agar tidak memperoleh akses SELECT ke data pribadi.
create or replace function public.submit_public_report(
  p_report_number text, p_name text, p_phone text, p_district text, p_address text,
  p_category text, p_title text, p_description text, p_latitude double precision,
  p_longitude double precision, p_geometry jsonb default null, p_photo_path text default null
) returns jsonb language plpgsql security definer set search_path = public
as $$
declare inserted_number text;
begin
  if length(trim(coalesce(p_name,''))) < 2 or length(trim(coalesce(p_title,''))) < 4 or length(trim(coalesce(p_description,''))) < 20 then
    raise exception 'Mohon lengkapi nama, judul, dan deskripsi laporan.';
  end if;
  if p_district not in ('Aertembaga','Girian','Lembeh Selatan','Lembeh Utara','Madidir','Maesa','Matuari','Ranowulu') then
    raise exception 'Kecamatan tidak valid.';
  end if;
  if p_latitude not between -90 and 90 or p_longitude not between -180 and 180 then
    raise exception 'Koordinat tidak valid.';
  end if;
  if p_geometry is null or p_geometry->>'type' <> 'Polygon' or jsonb_array_length(p_geometry->'coordinates'->0) < 4 then
    raise exception 'Batas bidang harus berupa poligon dengan minimal tiga titik.';
  end if;
  insert into public.reports(report_number,name,phone,district,address,category,title,description,latitude,longitude,geometry,photo_path)
  values (left(regexp_replace(p_report_number,'[^A-Za-z0-9-]','','g'),32),left(trim(p_name),120),left(trim(p_phone),24),p_district,left(trim(p_address),220),left(trim(p_category),120),left(trim(p_title),100),left(trim(p_description),3000),p_latitude,p_longitude,p_geometry,p_photo_path)
  returning report_number into inserted_number;
  return jsonb_build_object('report_number', inserted_number);
end;
$$;

-- Hanya informasi yang aman untuk publik yang dikembalikan pada peta.
create or replace function public.get_public_map_reports()
returns jsonb language sql stable security definer set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',id,'report_number',report_number,'title',title,'district',district,
    'latitude',latitude,'longitude',longitude,'geometry',geometry,'status',status
  ) order by created_at desc), '[]'::jsonb)
  from public.reports;
$$;

-- Nomor laporan menjadi token pencarian; hanya status dan informasi non-sensitif yang dikembalikan.
create or replace function public.track_public_report(p_report_number text)
returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object('report_number',report_number,'title',title,'category',category,'district',district,
    'status',status,'response',response,'created_at',created_at,'updated_at',updated_at)
  from public.reports where upper(report_number) = upper(trim(p_report_number)) limit 1;
$$;

drop function if exists public.submit_public_report(text,text,text,text,text,text,text,text,double precision,double precision,text);
revoke all on function public.submit_public_report(text,text,text,text,text,text,text,text,double precision,double precision,jsonb,text) from public;
grant execute on function public.submit_public_report(text,text,text,text,text,text,text,text,double precision,double precision,jsonb,text) to anon, authenticated;
revoke all on function public.get_public_map_reports() from public;
grant execute on function public.get_public_map_reports() to anon, authenticated;
revoke all on function public.track_public_report(text) from public;
grant execute on function public.track_public_report(text) to anon, authenticated;
revoke all on function public.current_staff_role() from public;
grant execute on function public.current_staff_role() to authenticated;

-- Bucket foto. Foto laporan bersifat privat; akses unduh untuk pegawai terautentikasi.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('report-photos','report-photos',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false, file_size_limit=5242880, allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists "public uploads report photos" on storage.objects;
create policy "public uploads report photos" on storage.objects for insert to anon, authenticated
with check (bucket_id = 'report-photos');
drop policy if exists "staff reads report photos" on storage.objects;
create policy "staff reads report photos" on storage.objects for select to authenticated
using (bucket_id = 'report-photos' and public.current_staff_role() in ('admin','petugas'));
drop policy if exists "staff deletes report photos" on storage.objects;
create policy "staff deletes report photos" on storage.objects for delete to authenticated
using (bucket_id = 'report-photos' and public.current_staff_role() = 'admin');

-- Setelah membuat akun pertama melalui Authentication > Users, jalankan:
-- update public.profiles set role = 'admin', full_name = 'Administrator' where id = 'UUID-AKUN-ANDA';

-- Aktifkan perubahan tabel reports untuk Supabase Realtime.
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reports') then
    alter publication supabase_realtime add table public.reports;
  end if;
end $$;
