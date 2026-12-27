-- =========================================================
-- ColisConnect — CRM cargo : date du prochain depart (28/12/2026)
-- Projet Supabase cftijcrpawnjmmpkigei.
-- =========================================================
--
-- POURQUOI CETTE COLONNE : le formulaire de service du CRM (crm.html) offre
-- un bouton « Date du prochain depart » ; la date choisie est enregistree
-- avec le service. La carte de service affiche alors une pastille depliable
-- « Prochain depart » avec un decompte du temps restant (meme format que le
-- decompte de remise d'une offre). Sans date (ou une fois la date passee),
-- la pastille n'apparait pas.
--
-- La RPC publique cc_crm_services_public expose la cle 'prochain_depart'
-- pour que le profil cargo, le lien client et le chat la recoivent.
--
-- RETOUR ARRIERE :
--   1. recreer public.cc_crm_services_public sans la cle 'prochain_depart'
--      (definition complete dans supabase/crm_services_prix_speciaux.sql) ;
--   2. alter table public.crm_services drop column if exists prochain_depart;

alter table public.crm_services
  add column if not exists prochain_depart date;

comment on column public.crm_services.prochain_depart is
  'Date du prochain depart du service (nullable). Passee, la pastille disparait des cartes.';

create or replace function public.cc_crm_services_public(p_cargo uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'cargo_id', p.id,
    'cargo_nom', coalesce(nullif(btrim(p.full_name), ''), 'Cargo ColisConnect'),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'nom', s.nom,
        'transport', s.transport,
        'duree_jours', s.duree_jours,
        'depart_pays', s.depart_pays,
        'escales', s.escales,
        'arrivee_pays', s.arrivee_pays,
        'prix', s.prix,
        'devise', s.devise,
        'unite_prix', s.unite_prix,
        'colis_refuses', s.colis_refuses,
        'special_prices', s.special_prices,
        'prochain_depart', s.prochain_depart
      ) order by s.created_at asc, s.id asc)
      from public.crm_services s
      where s.cargo_id = p.id
    ), '[]'::jsonb)
  )
  from public.profiles p
  where p.id = p_cargo;
$$;

revoke all on function public.cc_crm_services_public(uuid) from public;
grant execute on function public.cc_crm_services_public(uuid) to anon, authenticated;
