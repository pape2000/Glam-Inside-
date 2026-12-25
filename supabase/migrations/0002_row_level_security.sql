-- Sécurité au niveau de la base.
-- L'application se connecte exclusivement côté serveur, avec le rôle propriétaire des tables.
-- RLS est activé partout SANS politique pour anon/authenticated : l'API publique Supabase
-- (PostgREST / GraphQL) ne peut donc ni lire ni écrire la moindre ligne.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke all on public.%I from anon, authenticated', t.tablename);
    end if;
  end loop;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema public from anon, authenticated;
    revoke all on all sequences in schema public from anon, authenticated;
    alter default privileges in schema public revoke all on tables from anon, authenticated;
    alter default privileges in schema public revoke all on sequences from anon, authenticated;
  end if;
end $$;
