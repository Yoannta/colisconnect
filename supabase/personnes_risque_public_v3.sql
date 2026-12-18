-- =========================================================
-- ColisConnect — CARTE PUBLIQUE PERSONNE A RISQUE v3 (19/12/2026, demande Yoyo)
--   * l'e-mail n'est JAMAIS expose publiquement (les admins le lisent dans
--     leur tableau admin, via la table personnes_risque) ;
--   * le telephone reste expose pour que la carte l'affiche masque cote client
--     (3 premiers chiffres visibles, le reste en etoiles, indicatif conserve).
-- =========================================================

drop function if exists public.cc_risques_publics();
create function public.cc_risques_publics()
returns table (
  id bigint,
  reference text,
  nom text,
  raison text,
  pays text,
  nationalite text,
  pays_depart text,
  pays_arrivee text,
  telephone text,
  nb_likes integer,
  nb_commentaires integer,
  aime boolean,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id,
         public.cc_risque_ref(p.id),
         p.nom,
         coalesce(nullif(btrim(p.raison_publique), ''), p.cause) as raison,
         case
           when p.pays_inconnu then null
           when p.nationalite is not null then p.nationalite
           when p.pays_depart is not null or p.pays_arrivee is not null
             then trim(both ' ' from coalesce(p.pays_depart, '') || ' -> ' || coalesce(p.pays_arrivee, ''))
           else null
         end as pays,
         p.nationalite,
         p.pays_depart,
         p.pays_arrivee,
         p.telephone,
         (select count(*)::int from public.risque_likes l where l.risque_id = p.id) as nb_likes,
         (select count(*)::int from public.risque_commentaires c where c.risque_id = p.id) as nb_commentaires,
         exists(
           select 1 from public.risque_likes l
            where l.risque_id = p.id and l.user_id = auth.uid()
         ) as aime,
         p.created_at
    from public.personnes_risque p
   where p.statut = 'confirme'
   order by p.created_at desc;
$$;
revoke all on function public.cc_risques_publics() from public;
grant execute on function public.cc_risques_publics() to anon, authenticated;

-- =========================================================
-- RETOUR ARRIERE :
--   rejouer cc_risques_publics() depuis supabase/personnes_risque_public_v2.sql
--   (remet la colonne email).
-- =========================================================
