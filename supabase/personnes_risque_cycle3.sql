-- =========================================================
-- ColisConnect — CYCLE RISQUE v3 (19/12/2026, demande Yoyo)
--   * l'etat « supprimer » distingue son origine via supprime_par :
--     'admin' (Annuler le risque cote admin) ou 'user' (Retirer cote client) ;
--   * backfill des lignes deja annulees : raison_retrait renseignee => 'user',
--     sinon 'admin' ;
--   * cc_risque_modifier : une publication supprimee par l'admin reste modifiable
--     dans son contenu, mais son etat (statut 'annule' + supprime_par 'admin') ne
--     change jamais ; une publication supprimee par le user reste non modifiable.
-- Le verrou cote serveur du retrait et de la republication vit dans l'Edge
-- Function risque-message (action=retirer / action=republier).
-- =========================================================

alter table public.personnes_risque add column if not exists supprime_par text;

alter table public.personnes_risque drop constraint if exists personnes_risque_supprime_par_check;
alter table public.personnes_risque
  add constraint personnes_risque_supprime_par_check
  check (supprime_par is null or supprime_par in ('admin', 'user'));

update public.personnes_risque
   set supprime_par = case when raison_retrait is not null then 'user' else 'admin' end
 where statut = 'annule' and supprime_par is null;

-- Le client modifie SA publication (proprietaire uniquement).
-- Une publication deja confirmee (active) repasse en attente : l'admin revalide
-- les nouvelles informations avant qu'elle reapparaisse sur la page publique.
-- Une publication supprimee par l'admin garde son etat verrouille.
create or replace function public.cc_risque_modifier(
  p_id bigint,
  p_nom text,
  p_cause text,
  p_nationalite text default null,
  p_pays_depart text default null,
  p_pays_arrivee text default null,
  p_pays_inconnu boolean default false,
  p_telephone text default null,
  p_email text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nat text := nullif(trim(coalesce(p_nationalite, '')), '');
  v_dep text := nullif(trim(coalesce(p_pays_depart, '')), '');
  v_arr text := nullif(trim(coalesce(p_pays_arrivee, '')), '');
  v_tel text := nullif(trim(coalesce(p_telephone, '')), '');
  v_mail text := nullif(trim(coalesce(p_email, '')), '');
  v_n text := nullif(trim(coalesce(p_nom, '')), '');
  v_c text := nullif(trim(coalesce(p_cause, '')), '');
  v_inconnu boolean := coalesce(p_pays_inconnu, false);
  v_row public.personnes_risque;
begin
  if auth.uid() is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  if v_n is null or v_c is null then
    raise exception 'nom et cause obligatoires';
  end if;
  if v_inconnu then
    v_nat := null; v_dep := null; v_arr := null;
  end if;
  select * into v_row from public.personnes_risque
   where id = p_id and cree_par = auth.uid() and source = 'client';
  if v_row.id is null then
    raise exception 'publication introuvable' using errcode = '42501';
  end if;
  -- 19/12/2026 — supprimee par l'admin : le user peut modifier le contenu,
  -- mais l'etat reste 'annule' + supprime_par 'admin' (aucun retour en attente).
  if v_row.statut = 'annule' and coalesce(v_row.supprime_par, '') = 'admin' then
    update public.personnes_risque
       set nom = v_n,
           cause = v_c,
           nationalite = v_nat,
           pays_depart = v_dep,
           pays_arrivee = v_arr,
           pays_inconnu = v_inconnu,
           telephone = v_tel,
           email = v_mail
     where id = p_id;
    return jsonb_build_object('success', true, 'id', p_id, 'statut', 'annule',
                              'supprime_par', 'admin',
                              'reference', public.cc_risque_ref(p_id));
  end if;
  if v_row.statut not in ('en_attente', 'confirme') then
    raise exception 'publication retiree : modification impossible';
  end if;
  update public.personnes_risque
     set nom = v_n,
         cause = v_c,
         nationalite = v_nat,
         pays_depart = v_dep,
         pays_arrivee = v_arr,
         pays_inconnu = v_inconnu,
         telephone = v_tel,
         email = v_mail,
         statut = 'en_attente',
         traite_le = null,
         traite_par = null,
         supprime_par = null
   where id = p_id;
  return jsonb_build_object('success', true, 'id', p_id, 'statut', 'en_attente',
                            'reference', public.cc_risque_ref(p_id));
end $$;
grant execute on function public.cc_risque_modifier(bigint, text, text, text, text, text, boolean, text, text) to authenticated;

-- =========================================================
-- RETOUR ARRIERE :
--   alter table public.personnes_risque drop constraint if exists personnes_risque_supprime_par_check;
--   alter table public.personnes_risque drop column if exists supprime_par;
--   recreer cc_risque_modifier depuis supabase/personnes_risque_cycle.sql
-- =========================================================
