-- =========================================================
-- ColisConnect — CRM cargo : FAQ clients (28/12/2026)
-- Projet Supabase cftijcrpawnjmmpkigei.
-- =========================================================
--
-- POURQUOI CETTE TABLE : les clients reposent sans cesse les memes questions
-- aux cargos (dates de depart, tarifs par type de colis, produits acceptes,
-- conditions de depot, paiement, reception). Chaque cargo repond UNE FOIS, et
-- la page publique du cargo (crm-client.html?c=<uuid>) affiche ces reponses.
--
-- Une ligne = une question du catalogue (cle 'q1'..'q15', voir crm-faq.js)
-- et la reponse redigee par le cargo. Une reponse vide = question non posee
-- (elle n'apparait pas cote client).
--
-- RETOUR ARRIERE :
--   drop function if exists public.cc_crm_faq_public(uuid);
--   drop table if exists public.crm_faq;

create table if not exists public.crm_faq (
  id uuid primary key default gen_random_uuid(),
  cargo_id uuid not null references public.profiles(id) on delete cascade,
  cle text not null,
  reponse text not null default '',
  updated_at timestamptz not null default now(),
  unique (cargo_id, cle)
);

comment on table public.crm_faq is
  'FAQ du cargo : une reponse par question du catalogue (cle q1..q15). Reponse vide = non affichee cote client.';

alter table public.crm_faq enable row level security;

drop policy if exists crm_faq_owner_select on public.crm_faq;
create policy crm_faq_owner_select on public.crm_faq
  for select using (auth.uid() = cargo_id);

drop policy if exists crm_faq_owner_insert on public.crm_faq;
create policy crm_faq_owner_insert on public.crm_faq
  for insert with check (auth.uid() = cargo_id);

drop policy if exists crm_faq_owner_update on public.crm_faq;
create policy crm_faq_owner_update on public.crm_faq
  for update using (auth.uid() = cargo_id) with check (auth.uid() = cargo_id);

drop policy if exists crm_faq_owner_delete on public.crm_faq;
create policy crm_faq_owner_delete on public.crm_faq
  for delete using (auth.uid() = cargo_id);

-- Lecture publique : uniquement les reponses non vides, sans identifiant interne.
create or replace function public.cc_crm_faq_public(p_cargo uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'cle', f.cle,
    'reponse', f.reponse
  ) order by f.cle), '[]'::jsonb)
  from public.crm_faq f
  where f.cargo_id = p_cargo
    and btrim(coalesce(f.reponse, '')) <> '';
$$;

grant execute on function public.cc_crm_faq_public(uuid) to anon, authenticated;
