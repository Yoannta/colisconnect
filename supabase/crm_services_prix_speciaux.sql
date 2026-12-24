-- =========================================================
-- ColisConnect — CRM cargo : prix speciaux par type de colis (21/12/2026)
-- Projet Supabase cftijcrpawnjmmpkigei.
-- =========================================================
--
-- POURQUOI CETTE COLONNE : l'etape 3 du formulaire de service reprend les
-- prix speciaux du formulaire d'offre (memes regles : type de colis, mode
-- prix/kilo ou prix/quantite, prix > 0). La carte de service affiche une
-- pastille depliable « N prix speciaux » avec des bulles « type : prix ».
-- Chaque element est { "type": "...", "mode": "kilo"|"qty", "price": nombre }.
--
-- Les services existants recoivent un tableau vide (aucun prix special).
--
-- RETOUR ARRIERE :
--   1. recreer public.cc_crm_services_public sans la cle 'special_prices'
--      (definition dans supabase/crm_services_colis_refuses.sql) ;
--   2. alter table public.crm_services drop constraint if exists crm_services_special_prices_array;
--   3. alter table public.crm_services drop column if exists special_prices;

alter table public.crm_services
  add column if not exists special_prices jsonb not null default '[]'::jsonb;

update public.crm_services
  set special_prices = '[]'::jsonb
  where special_prices is null or jsonb_typeof(special_prices) <> 'array';

alter table public.crm_services
  drop constraint if exists crm_services_special_prices_array;

alter table public.crm_services
  add constraint crm_services_special_prices_array
  check (jsonb_typeof(special_prices) = 'array');

comment on column public.crm_services.special_prices is
  'Prix speciaux par type de colis (tableau JSON d''objets {type, mode: kilo|qty, price}).';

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
        'special_prices', s.special_prices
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
