-- The receipt wall: every receipt printed on /receipt, with its visitor number, the time spent on
-- each page and (if they left one) the photo, as it came out on the receipt.
--
-- Run once: Supabase → SQL Editor → paste all of this → Run. Safe to run again.
--
-- Visitors can only ADD a receipt (through leave_receipt below) and upload a photo. They can't edit
-- or delete anything. To take one off the wall, tick `hidden` on its row in Table Editor → receipts
-- (and delete its file in Storage → receipts if you want the photo gone too).

-- 1. the table. id is the visitor number: 1, 2, 3 … in the order receipts are printed
create table if not exists public.receipts (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  photo_path  text,                                 -- file in the "receipts" bucket, or null
  home_ms     bigint not null default 0,            -- time on each page, milliseconds
  about_ms    bigint not null default 0,
  resume_ms   bigint not null default 0,
  hidden      boolean not null default false        -- tick to take it off the wall
);

alter table public.receipts enable row level security;

-- anyone can read the receipts that aren't hidden (the wall)
drop policy if exists "wall reads receipts" on public.receipts;
create policy "wall reads receipts" on public.receipts
  for select to anon, authenticated
  using (hidden = false);

-- no insert/update/delete policies: visitors add a receipt only through this function, which
-- checks what it's given and hands back the new visitor number
create or replace function public.leave_receipt(
  p_photo  text,
  p_home   bigint,
  p_about  bigint,
  p_resume bigint
) returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  n bigint;
  cap constant bigint := 2592000000::bigint;   -- 30 days in ms, so nobody prints a silly number
begin
  if p_photo is not null and p_photo !~ '^[0-9a-f-]{36}\.(png|jpg)$' then
    raise exception 'bad photo name';
  end if;
  insert into receipts (photo_path, home_ms, about_ms, resume_ms)
  values (
    p_photo,
    least(greatest(coalesce(p_home, 0), 0), cap),
    least(greatest(coalesce(p_about, 0), 0), cap),
    least(greatest(coalesce(p_resume, 0), 0), cap)
  )
  returning id into n;
  return n;
end;
$$;

revoke all on function public.leave_receipt(text, bigint, bigint, bigint) from public;
grant execute on function public.leave_receipt(text, bigint, bigint, bigint) to anon, authenticated;

-- 2. the photos: a public bucket (anyone can see them), images only, 2 MB at most
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', true, 2097152, array['image/png', 'image/jpeg'])
on conflict (id) do update
  set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/png', 'image/jpeg'];

-- visitors can upload a new photo there, but not replace or delete one
drop policy if exists "visitors upload receipt photos" on storage.objects;
create policy "visitors upload receipt photos" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'receipts');
