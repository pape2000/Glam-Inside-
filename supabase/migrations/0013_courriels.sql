-- File d'envoi de l'e-mail « nouvelle commande ». La ligne naît dans la même transaction que la commande : pas de commande enregistrée, pas d'e-mail.
-- Une seule ligne par commande : deux envois simultanés sont impossibles. Aucun e-mail n'est créé pour les commandes antérieures.
create table order_emails (
  order_id bigint primary key references orders(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','sending','sent','failed')),
  attempts int not null default 0, doubt boolean not null default false, error text not null default '' check (length(error) <= 240),
  next_at timestamptz not null default now(), claimed_at timestamptz, sent_at timestamptz, created_at timestamptz not null default now()
);
create index order_emails_due on order_emails (next_at) where status <> 'sent';
alter table order_emails enable row level security;
-- La page de confidentialité décrit ce qui se passe réellement. Un texte déjà réécrit par le propriétaire n'est pas touché.
update settings set value = jsonb_set(value, '{confidentialite,body}', to_jsonb(replace(value->'confidentialite'->>'body',
  'adresse de livraison et, si vous l’indiquez, heure souhaitée.', 'adresse de livraison et, si vous en laissez un, votre commentaire. Notre équipe reçoit ces informations dans le gestionnaire de la boutique et par e-mail, au moyen des services EmailJS et Gmail.')))
where key = 'pages' and value->'confidentialite'->>'body' is not null;
