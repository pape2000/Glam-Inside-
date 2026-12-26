-- Sauvegardes indépendantes de la base : le fichier est dans le stockage privé, cette table en garde l'empreinte.
create table backups (
  id bigint generated always as identity primary key, created_at timestamptz not null default now(),
  kind text not null check (kind in ('auto','manuelle')), storage_key text not null unique, bytes int not null check (bytes > 0),
  sha256 text not null, tables int not null, rows int not null, verified boolean not null default false
);
alter table backups enable row level security;
-- « Dernières arrivées » passe en liste et grande photo. La version publiée est reprise telle quelle : aucun brouillon n'est publié au passage.
update sections set content = content || '{"layout":"liste"}' where type = 'new' and coalesce(nullif(content->>'layout', ''), 'grille') = 'grille';
insert into section_publications (snapshot, author)
  select jsonb_agg(case when e->>'type' = 'new' and coalesce(nullif(e->'content'->>'layout', ''), 'grille') = 'grille' then jsonb_set(e, '{content,layout}', '"liste"') else e end order by o), 'Perfectionnement'
  from (select snapshot from section_publications order by id desc limit 1) p, jsonb_array_elements(p.snapshot) with ordinality x(e, o) having count(*) > 0;
