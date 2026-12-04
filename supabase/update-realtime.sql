-- ============================================================================
-- BEST 3PL PORTAL — database update: live messages and notifications
--
-- How to use: Supabase dashboard -> SQL Editor -> new snippet -> paste this
-- whole file -> Run. Run it after update-client-portal.sql. Safe to run again.
--
-- It lets the portal receive new messages and notifications the moment they
-- are saved, instead of waiting for the next refresh. The same access rules
-- still apply: each login only receives rows it is allowed to read.
-- ============================================================================

do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['messages', 'notifications'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
