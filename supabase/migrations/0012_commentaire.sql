-- Le client peut laisser une précision libre. « delivery_time » reste pour les anciennes commandes.
alter table orders add column comment text not null default '' check (length(comment) <= 500);
