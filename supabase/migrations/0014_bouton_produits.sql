-- « La maison », juste avant le pied de page : le bouton mène à tous les produits. Un bouton déjà personnalisé n'est pas touché.
update sections set content = content || '{"button":"Découvrir nos produits","link":"/recherche"}', updated_at = now() where type = 'brand' and content->>'link' = 'whatsapp';
-- La version publiée est reprise telle quelle, avec ce seul bouton changé : aucun brouillon n'est publié au passage.
insert into section_publications (snapshot, author)
  select jsonb_agg(case when e->>'type' = 'brand' and e->'content'->>'link' = 'whatsapp' then jsonb_set(e, '{content}', (e->'content') || '{"button":"Découvrir nos produits","link":"/recherche"}') else e end order by o), 'Bouton produits'
  from (select snapshot from section_publications order by id desc limit 1) p, jsonb_array_elements(p.snapshot) with ordinality x(e, o)
  having bool_or(e->>'type' = 'brand' and e->'content'->>'link' = 'whatsapp');
