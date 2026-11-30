-- Jalankan seluruh isi file ini di Supabase: SQL Editor > New query > Run.

-- 1. Profil pengguna (nama dan peran admin)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Profil dibuat otomatis saat pengguna mendaftar
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Pemeriksa peran admin (security definer agar tidak memicu rekursi RLS)
create function public.is_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

-- 2. Pengajuan pengembalian dana
create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  bank text not null,
  kind text not null check (kind in ('Bank', 'E-wallet')),
  account_number text not null check (account_number ~ '^[0-9]{6,20}$'),
  account_name text not null check (char_length(account_name) between 3 and 100),
  amount bigint not null check (amount > 0),
  status text not null default 'Menunggu' check (status in ('Menunggu', 'Diproses', 'Selesai', 'Ditolak')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'E-wallet' or char_length(account_number) between 8 and 15)
);
create index refunds_user_idx on public.refunds(user_id);
create index refunds_created_idx on public.refunds(created_at desc);

-- 3. Keamanan baris (RLS)
alter table public.profiles enable row level security;
alter table public.refunds enable row level security;

-- Profil: baca milik sendiri; admin membaca semua. Tidak ada kebijakan update,
-- sehingga pengguna tidak bisa menjadikan dirinya admin.
create policy "profil: baca sendiri atau admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());

-- Pengajuan: pelanggan hanya membuat dan membaca miliknya; hanya admin mengubah/menghapus.
create policy "refund: pelanggan membuat" on public.refunds
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'Menunggu');

create policy "refund: baca milik sendiri atau admin" on public.refunds
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

create policy "refund: admin mengubah" on public.refunds
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "refund: admin menghapus" on public.refunds
  for delete to authenticated using (public.is_admin());

-- 4. Jadikan diri Anda admin SETELAH mendaftar lewat aplikasi.
--    Ganti emailnya, lalu jalankan baris ini sendiri:
-- update public.profiles set is_admin = true
--   where id = (select id from auth.users where email = 'email-anda@contoh.com');
