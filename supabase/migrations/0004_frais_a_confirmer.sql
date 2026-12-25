-- Zone sans tarif fixe : la commande est acceptée, les frais sont convenus par téléphone puis saisis par le propriétaire.
alter table delivery_zones add column on_call boolean not null default false;
alter table orders add column shipping_pending boolean not null default false;
insert into delivery_zones (name, fee, on_call) select 'Toutes destinations', 0, true where not exists (select 1 from delivery_zones);
