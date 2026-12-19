-- =========================================================
-- ColisConnect — SIGNALEMENTS PUBLICS v4 (19/12/2026, demande Yoyo)
-- Reduction du risque juridique, sans attendre de reponse de la personne visee :
--   * prenom public unique (colonne prenom + reprise des lignes existantes ;
--     le nom complet interne reste dans nom pour l'admin seulement) ;
--   * la page publique ne recoit JAMAIS le telephone complet : il est masque
--     cote serveur (indicatif + 3 premiers chiffres + etoiles + dernier) ;
--   * la page publique n'affiche JAMAIS la cause brute : uniquement
--     raison_publique, avec un repli neutre fixe si elle est vide ;
--   * l'ancienne RPC cc_risque_commenter est fermee aux clients : les
--     commentaires passent obligatoirement par la reecriture LIA (Edge
--     Function risque-commentaire, service_role).
-- =========================================================

-- 1) Prenom public + reprise des lignes existantes
alter table public.personnes_risque add column if not exists prenom text;

update public.personnes_risque
   set prenom = split_part(btrim(nom), ' ', 1)
 where (prenom is null or btrim(prenom) = '')
   and btrim(coalesce(nom, '')) <> '';

-- 2) Masquage telephone cote serveur (meme regle que l'affichage historique :
--    indicatif conserve, 3 premiers chiffres visibles, etoiles, dernier visible)
create or replace function public.cc_masquer_telephone_risque(p_valeur text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  v text := btrim(coalesce(p_valeur, ''));
  ind text := '';
  num text;
  chiffres text;
  pos int;
begin
  if v = '' then
    return null;
  end if;
  num := v;
  if left(v, 1) = '+' and position(' ' in v) > 0 then
    pos := position(' ' in v);
    ind := left(v, pos - 1);
    num := btrim(substr(v, pos + 1));
  end if;
  chiffres := regexp_replace(num, '[^0-9]', '', 'g');
  if chiffres = '' then
    return null;
  end if;
  if length(chiffres) <= 4 then
    return btrim((case when ind <> '' then ind || ' ' else '' end) || chiffres);
  end if;
  return btrim(
    (case when ind <> '' then ind || ' ' else '' end) ||
    substr(chiffres, 1, 3) ||
    repeat('*', length(chiffres) - 4) ||
    right(chiffres, 1)
  );
end $$;
revoke all on function public.cc_masquer_telephone_risque(text) from public;

-- 3) Page publique : prenom public, raison publique ou repli neutre, telephone masque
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
         coalesce(nullif(btrim(p.prenom), ''), split_part(btrim(p.nom), ' ', 1)) as nom,
         coalesce(
           nullif(btrim(p.raison_publique), ''),
           'Un signalement concernant un litige non résolu a été enregistré.'
         ) as raison,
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
         public.cc_masquer_telephone_risque(p.telephone) as telephone,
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

-- 4) Les commentaires ne peuvent plus etre inseres en contournant la LIA
revoke execute on function public.cc_risque_commenter(bigint, text) from authenticated;
revoke execute on function public.cc_risque_commenter(bigint, text) from anon;
revoke all on function public.cc_risque_commenter(bigint, text) from public;

-- =========================================================
-- RETOUR ARRIERE :
--   rejouer cc_risques_publics() depuis supabase/personnes_risque_public_v3.sql
--   grant execute on function public.cc_risque_commenter(bigint, text) to authenticated;
--   drop function if exists public.cc_masquer_telephone_risque(text);
--   alter table public.personnes_risque drop column if exists prenom;
-- =========================================================
