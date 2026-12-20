-- =========================================================
-- ColisConnect — CRM cargo : devise du prix (21/12/2026)
-- Projet Supabase cftijcrpawnjmmpkigei.
-- =========================================================
--
-- POURQUOI CETTE COLONNE : le formulaire d'ajout de service propose
-- desormais le selecteur de devise du site (CCDevise), avec les devises
-- des pays de depart et d'arrivee. Le prix doit donc etre enregistre
-- avec sa monnaie pour etre affiche correctement dans la liste du cargo
-- et sur la page client publique.
--
-- Les services deja enregistres recoivent CAD (ancien affichage fixe CA$).
--
-- RETOUR ARRIERE :
--   1. recreer public.cc_crm_services_public sans la cle 'devise'
--      (definition dans supabase/crm_services.sql) ;
--   2. alter table public.crm_services drop column if exists devise;

alter table public.crm_services
  add column if not exists devise text not null default 'CAD';

update public.crm_services
  set devise = 'CAD'
  where devise is null or btrim(devise) = '';

comment on column public.crm_services.devise is
  'Code devise du prix (ex. CNY, XOF, CAD), choisi parmi les devises des pays de depart et d''arrivee.';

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
        'unite_prix', s.unite_prix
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
