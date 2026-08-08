drop policy if exists "Users can read their own profile" on public.profiles;
drop policy if exists "Admins can read all profiles" on public.profiles;

create policy "Authorized users can read profiles"
on public.profiles
for select
to authenticated
using (
  id = (select auth.uid())
  or (select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '')) = 'admin'
);

create index if not exists profiles_created_by_idx
on public.profiles (created_by);
