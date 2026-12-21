-- =========================================================
-- ColisConnect — CRM cargo : types de colis refuses (21/12/2026)
-- Projet Supabase cftijcrpawnjmmpkigei.
-- =========================================================
--
-- POURQUOI CETTE COLONNE : le formulaire d'ajout / modification de service
-- propose desormais le champ « Types de colis refuses » (meme liste et memes
-- regles que le formulaire des offres). La carte de service affiche ces types
-- dans une pastille depliable. La liste est stockee en jsonb (tableau de
-- chaines, ordre de selection conserve).
--
-- Les services existants recoivent un tableau vide (aucun colis refuse).
--
-- RETOUR ARRIERE :
--   1. recreer public.cc_crm_services_public sans la cle 'colis_refuses'
--      (definition dans supabase/crm_services_devise.sql) ;
--   2. alter table public.crm_services drop constraint if exists crm_services_colis_refuses_array;
--   3. alter table public.crm_services drop column if exists colis_refuses;

alter table public.crm_services
  add column if not exists colis_refuses jsonb not null default '[]'::jsonb;

update public.crm_services
  set colis_refuses = '[]'::jsonb
  where colis_refuses is null or jsonb_typeof(colis_refuses) <> 'array';

alter table public.crm_services
  drop constraint if exists crm_services_colis_refuses_array;

alter table public.crm_services
  add constraint crm_services_colis_refuses_array
  check (jsonb_typeof(colis_refuses) = 'array');

comment on column public.crm_services.colis_refuses is
  'Liste ordonnee des types de colis refuses (tableau JSON de chaines, ex. ["Documents","Liquides"]).';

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
        'colis_refuses', s.colis_refuses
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
