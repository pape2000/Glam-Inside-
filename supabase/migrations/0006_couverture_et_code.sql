-- Vidéos de couverture.
create table videos (
  id uuid primary key default gen_random_uuid(),
  storage_key text not null unique, mime text not null check (mime in ('video/mp4', 'video/webm')),
  name text not null default '', bytes bigint not null check (bytes > 0),
  width int not null default 0, height int not null default 0, duration real not null default 0,
  created_at timestamptz not null default now()
);
alter table videos enable row level security;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on videos from anon, authenticated; end if;
  if to_regclass('storage.buckets') is not null then
    update storage.buckets set file_size_limit = 52428800, allowed_mime_types = array['image/webp','image/jpeg','image/png','image/avif','video/mp4','video/webm','application/octet-stream'] where id = 'glam-media';
  end if;
end $$;
-- Accès par code unique : l'adresse e-mail devient un simple identifiant interne.
alter table admin_users alter column email set default 'proprietaire';

-- Page d'accueil resserrée et palette noir, blanc, ivoire. Sans effet si le propriétaire a déjà publié sa propre version.
do $$
begin
  if (select author from section_publications order by id desc limit 1) = 'Installation' then
    update sections set content = content || '{"theme":"noir"}' where content->>'theme' = 'nuit';
    update sections set content = content || '{"theme":"ivoire"}' where content->>'theme' = 'champagne';
    update sections set content = content || '{"theme":"noir"}' where type = 'hero';
    update sections set content = content || '{"theme":"blanc"}' where type = 'reassurance';
    update sections set content = content || '{"layout":"editoriale","limit":5}' where name = 'Parfums à l''honneur';
    update sections set content = content || '{"limit":4}' where type in ('new', 'promotions');
    update sections set enabled = false where name = 'Bracelets' and type = 'products';
    insert into section_publications (snapshot, author)
      select jsonb_agg(jsonb_build_object('id', id, 'type', type, 'name', name, 'content', content, 'enabled', enabled) order by position, id), 'Refonte noir et blanc' from sections;
  end if;
end $$;
update tags set tone = case tone when 'nuit' then 'noir' when 'bordeaux' then 'ivoire' else tone end where tone in ('nuit', 'bordeaux');
