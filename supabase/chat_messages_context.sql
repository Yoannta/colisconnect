-- =========================================================
-- ColisConnect — contexte epingle sur un message de chat (24/12/2026)
-- Projet Supabase cftijcrpawnjmmpkigei.
-- =========================================================
--
-- POURQUOI CETTE COLONNE : quand un client clique « Je suis interesse »
-- sur un service du profil cargo, le premier message du fil porte la carte
-- du service epinglee en miniature au-dessus du texte (style reponse
-- WhatsApp). Le contexte voyage donc avec le message :
--   { "kind": "service",
--     "service": { id, nom, transport, duree_jours, depart_pays, escales,
--                  arrivee_pays, prix, devise, unite_prix, colis_refuses,
--                  special_prices },
--     "kilos": 5 | null,
--     "kilos_inconnu": true|false,
--     "texte_client": "..." }
-- Les messages ordinaires gardent context = null : rien ne change pour eux.
--
-- RETOUR ARRIERE :
--   alter table public.chat_messages drop column if exists context;

alter table public.chat_messages
  add column if not exists context jsonb;

comment on column public.chat_messages.context is
  'Contexte epingle optionnel (ex. carte de service {kind:"service", service:{...}, kilos}).';
