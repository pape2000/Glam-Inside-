-- Espace de stockage privé pour les photographies (ignoré hors Supabase).
-- Privé : les fichiers ne sont servis que par la route /media de l'application.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('glam-media', 'glam-media', false, 10485760, array['image/webp','image/jpeg','image/png','image/avif'])
    on conflict (id) do nothing;
  end if;
end $$;
