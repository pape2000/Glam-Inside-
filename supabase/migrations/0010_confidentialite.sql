-- La page de confidentialité suit le nouveau formulaire. Un texte déjà personnalisé n'est pas touché.
update settings set value = jsonb_set(value, '{confidentialite,body}', to_jsonb(
  replace(replace(value->'confidentialite'->>'body',
    'nom, téléphone, adresse, ville, quartier et instructions de livraison.', 'nom, téléphone, adresse de livraison et, si vous l’indiquez, heure souhaitée.'),
    'Nous ne vous recontactons au sujet d’un panier que si vous avez coché la case prévue à cet effet.', 'Votre nom, votre téléphone et votre adresse ne sont enregistrés qu’au moment où vous confirmez la commande.')))
where key = 'pages' and value->'confidentialite'->>'body' is not null;
