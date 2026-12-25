-- Photos d'ambiance : recalcul du cadrage (carré pris dans l'image, autour du sujet). Les fichiers ne changent pas.
update media set frame = null where frame is not null and not coalesce((frame->>'u')::boolean, false);
