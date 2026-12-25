-- Cadrage des photographies : zone carrée centrée sur le produit et teinte du fond, calculées une fois par photo.
alter table media add column frame jsonb;
comment on column media.frame is 'x, y, s : carré en pixels de l''original ; bg : teinte du fond ; u : fond uni ; c : fond clair et uni';

-- Étiquettes : couleurs de la palette ou couleur libre (#rrggbb).
alter table tags drop constraint tags_tone_check;
alter table tags add constraint tags_tone_check check (tone ~ '^(champagne|noir|ivoire|blanc|beige|gris|bordeaux|rose|nuit)$' or tone ~ '^#[0-9a-f]{6}$');

-- Variantes : types d'options (Couleur, Taille…), valeurs, et combinaisons vendues sur chaque produit.
create table option_types (
  id bigint generated always as identity primary key,
  name text not null unique check (length(name) between 1 and 60),
  display text not null default 'texte' check (display in ('texte', 'couleur')),
  position int not null default 0
);
create table option_values (
  id bigint generated always as identity primary key,
  type_id bigint not null references option_types(id) on delete cascade,
  name text not null check (length(name) between 1 and 60),
  color text check (color ~ '^#[0-9a-f]{6}$'),
  position int not null default 0,
  unique (type_id, name)
);
create table variant_values (
  variant_id bigint not null references product_variants(id) on delete cascade,
  value_id bigint not null references option_values(id) on delete restrict,
  primary key (variant_id, value_id)
);
create index on variant_values(value_id);
alter table product_variants add column sku text;
alter table option_types enable row level security;
alter table option_values enable row level security;
alter table variant_values enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then revoke all on option_types, option_values, variant_values from anon, authenticated; end if;
end $$;
insert into option_types (name, display, position) values ('Couleur', 'couleur', 0), ('Taille', 'texte', 1), ('Contenance', 'texte', 2);
insert into option_values (type_id, name, color, position)
  select t.id, v.name, v.color, v.position from option_types t join (values
    ('Couleur', 'Noir', '#0a0a0a', 0), ('Couleur', 'Or', '#c9a24b', 1), ('Couleur', 'Argent', '#c4c6c8', 2), ('Couleur', 'Marron', '#5b3a26', 3),
    ('Taille', 'Petit', null, 0), ('Taille', 'Moyen', null, 1), ('Taille', 'Grand', null, 2),
    ('Contenance', '30 ml', null, 0), ('Contenance', '50 ml', null, 1), ('Contenance', '100 ml', null, 2)) v(type, name, color, position) on v.type = t.name;

-- Page d'accueil : hiérarchie resserrée. Sans effet si le propriétaire a publié sa propre version.
do $$
begin
  if (select author from section_publications order by id desc limit 1) in ('Installation', 'Refonte noir et blanc') then
    update sections set enabled = false where type = 'reassurance';
    update sections set name = 'Sélection précieuse', content = content || jsonb_build_object('title', 'La sélection précieuse', 'text', 'Des pièces choisies, à un prix d’exception, tant qu’elles sont là.', 'button', 'Voir toute la sélection', 'layout', 'vitrine', 'theme', 'ivoire', 'limit', 4) where type = 'promotions';
    update sections s set position = o.p from (values ('hero', 'Grande bannière', 0), ('new', 'Nouveautés', 1), ('categories', 'Les univers', 2), ('products', 'Parfums à l''honneur', 3), ('editorial', 'Montres Glam''Inside', 4),
      ('promotions', 'Sélection précieuse', 5), ('bestsellers', 'Meilleures ventes', 6), ('brand', 'La maison', 7), ('newsletter', 'Newsletter', 8), ('products', 'Bracelets', 9), ('reassurance', 'Nos engagements', 10)) o(t, n, p) where s.type = o.t and s.name = o.n;
    update sections set content = content || jsonb_build_object('text', '') where type = 'categories';
    update sections set content = content || '{"theme":"blanc"}' where type = 'brand';
    insert into section_publications (snapshot, author)
      select jsonb_agg(jsonb_build_object('id', id, 'type', type, 'name', name, 'content', content, 'enabled', enabled) order by position, id), 'Finalisation' from sections;
    update settings set value = value || '{"announcement":""}' where key = 'brand' and value->>'announcement' like 'Livraison en moins de 24%';
  end if;
end $$;
