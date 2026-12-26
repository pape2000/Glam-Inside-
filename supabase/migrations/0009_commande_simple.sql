-- Commande simplifiée : une seule adresse, et un moment de livraison facultatif. Les anciennes commandes gardent leur quartier et leur ville.
alter table orders add column delivery_time text not null default '' check (length(delivery_time) <= 120);
alter table orders alter column city set default '';
alter table orders alter column district set default '';
-- Accueil : la vidéo, les univers, la sélection, les derniers arrivages, puis le reste.
do $$
declare auteur text := (select author from section_publications order by id desc limit 1);
begin
  if auteur in ('Installation', 'Refonte noir et blanc', 'Finalisation') then
    update sections s set position = o.p from (values ('hero', 'Grande bannière', 0), ('categories', 'Les univers', 1), ('promotions', 'Sélection précieuse', 2), ('new', 'Nouveautés', 3), ('products', 'Parfums à l''honneur', 4), ('editorial', 'Montres Glam''Inside', 5),
      ('bestsellers', 'Meilleures ventes', 6), ('brand', 'La maison', 7), ('newsletter', 'Newsletter', 8), ('products', 'Bracelets', 9), ('reassurance', 'Nos engagements', 10)) o(t, n, p) where s.type = o.t and s.name = o.n;
    -- Neuf photographies choisies pour leur lumière ; un produit absent de la base est simplement ignoré.
    update sections set content = content || jsonb_build_object('layout', 'defile', 'theme', 'noir', 'pieces', coalesce((
      select jsonb_agg(jsonb_build_object('product', jsonb_build_array(p.id), 'image', null, 'fx', 50, 'fy', 50, 'zoom', 100) order by c.n)
      from (values (1, 'Louis vuitton ombre nomade'), (2, 'SERAPHINE'), (3, 'TAJIRI'), (4, 'DIOR HOMME'), (5, 'JPG Le Mâle Elixir'), (6, 'SAFARI'), (7, 'HUGO BOSS THE SCENT ELIXIR'), (8, 'CELESTIA'), (9, 'AZZARO WANTED BY NIGHT')) c(n, nom)
      join lateral (select id from products where name = c.nom and status = 'published' and (c.nom <> 'SAFARI' or kind = 'Montre') order by id limit 1) p on true), '[]'::jsonb)) where type = 'promotions' and name = 'Sélection précieuse';
    insert into section_publications (snapshot, author)
      select jsonb_agg(jsonb_build_object('id', id, 'type', type, 'name', name, 'content', content, 'enabled', enabled) order by position, id), 'Perfectionnement' from sections;
  end if;
end $$;
