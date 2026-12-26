-- Paniers : ce que le client saisit dans le formulaire est gardé champ par champ, même s'il ne va pas au bout.
alter table carts add column address text, add column zone_id bigint references delivery_zones(id) on delete set null, add column comment text,
  add column checkout_at timestamptz, add column merged_into uuid references carts(id) on delete set null;
create index on carts(zone_id);
create index on carts(merged_into);
-- Visites : un départ est noté aussitôt, sans attendre deux minutes.
alter table visits add column left_at timestamptz;

-- Reprise des paniers dédoublés : plusieurs ajouts simultanés d'un même visiteur créaient chacun leur panier, à la même seconde.
-- Rien n'est supprimé : le doublon est rattaché au panier que le visiteur a gardé, et ses articles y sont repris si ce panier est encore ouvert.
do $$ declare c record; k record; begin
  for c in select id, created_at from carts where status = 'active' and phone is null order by created_at loop
    select id, status into k from carts x where x.id <> c.id and x.merged_into is null and x.created_at between c.created_at - interval '2 seconds' and c.created_at + interval '2 seconds'
      and (x.status = 'ordered' or x.created_at > c.created_at) order by (x.status = 'ordered') desc, x.created_at desc limit 1;
    if found then
      if k.status = 'active' then insert into cart_items (cart_id, product_id, variant_id, quantity) select k.id, product_id, variant_id, quantity from cart_items where cart_id = c.id on conflict do nothing; end if;
      update carts set merged_into = k.id where id = c.id;
    end if;
  end loop;
end $$;

-- Compteur : visiteurs réels uniquement. L'affichage et les couleurs choisis sont conservés, la simulation disparaît.
update settings set value = value - 'mode' - 'min' - 'max' - 'interval' - 'text' - 'seuil' where key = 'visitors';

-- La page de confidentialité décrit ce nouveau fonctionnement. Un texte déjà personnalisé n'est pas touché.
update settings set value = jsonb_set(value, '{confidentialite,body}', to_jsonb(replace(value->'confidentialite'->>'body',
  'Votre nom, votre téléphone et votre adresse ne sont enregistrés qu’au moment où vous confirmez la commande.',
  'Ce que vous écrivez dans le formulaire de commande est gardé avec votre panier, même si vous ne confirmez pas : vous le retrouvez à votre retour, et notre équipe peut vous aider à finaliser. Vous pouvez l’effacer à tout moment depuis la page de commande. Sans commande de votre part, ces coordonnées sont retirées de votre panier après 90 jours.')))
where key = 'pages' and value->'confidentialite'->>'body' is not null;
