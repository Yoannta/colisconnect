-- =========================================================
-- ColisConnect — PERSONNES A RISQUE (table unique, 3 sources)
-- 19/12/2026. Demande Yoyo : le formulaire public « Ajouter une
-- personne a risque » enregistre ici ; la page admin « Personnes
-- a risque en attente » lit les lignes 'en_attente' et permet
-- Confirmer le risque (statut 'confirme') ou Annuler le risque
-- (statut 'annule', la ligne sort de la liste sans etre effacee).
--
-- Trois sources dans la MEME table (colonne source) :
--   client : formulaire public (results.html) -> en_attente
--   admin  : action Risque depuis la page admin -> confirme (cc_risque_admin)
--   litige : suspension apres 4 jours sans reponse -> confirme (trigger)
-- =========================================================

create table if not exists public.personnes_risque (
  id bigserial primary key,
  source text not null default 'client'
    check (source in ('client', 'admin', 'litige')),
  statut text not null default 'en_attente'
    check (statut in ('en_attente', 'confirme', 'annule')),
  -- Client qui a rempli le formulaire (pour le retrouver en cas de mensonge)
  cree_par uuid references public.profiles(id) on delete set null,
  -- Profil de la personne visee quand elle est sur la plateforme (admin / litige)
  cible_id uuid references public.profiles(id) on delete set null,
  nom text not null,
  nationalite text,
  pays_depart text,
  pays_arrivee text,
  -- true quand le client a repondu « Je ne sais pas » a la nationalite
  -- ET a la question du trajet de disparition
  pays_inconnu boolean not null default false,
  telephone text,
  email text,
  cause text not null,
  traite_le timestamptz,
  traite_par uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists personnes_risque_statut_idx
  on public.personnes_risque (statut, created_at desc);
create index if not exists personnes_risque_cible_idx
  on public.personnes_risque (cible_id);

alter table public.personnes_risque enable row level security;

-- 1) Le client authentifie peut creer SA demande en attente uniquement.
drop policy if exists personnes_risque_insert_client on public.personnes_risque;
create policy personnes_risque_insert_client on public.personnes_risque
  for insert to authenticated
  with check (source = 'client' and statut = 'en_attente' and cree_par = auth.uid());

-- 2) Seul l'admin lit toute la table et fait evoluer le statut.
drop policy if exists personnes_risque_admin_select on public.personnes_risque;
create policy personnes_risque_admin_select on public.personnes_risque
  for select to authenticated using (check_is_admin());

drop policy if exists personnes_risque_admin_update on public.personnes_risque;
create policy personnes_risque_admin_update on public.personnes_risque
  for update to authenticated using (check_is_admin()) with check (check_is_admin());

-- =========================================================
-- Source ADMIN : la future action « Risque » de la section Utilisateurs
-- (formulaire pre-rempli nom/email/numero/nationalite + raison) passe par ici.
-- La personne est directement mise en risque (statut 'confirme').
-- =========================================================
create or replace function public.cc_risque_admin(
  p_cible uuid,
  p_cause text,
  p_nom text default null,
  p_email text default null,
  p_telephone text default null,
  p_nationalite text default null
)
returns public.personnes_risque
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.personnes_risque;
  n text;
begin
  if not check_is_admin() then
    raise exception 'reserve a l''administration' using errcode = '42501';
  end if;
  if p_cible is null then
    raise exception 'personne visee obligatoire';
  end if;
  select full_name into n from public.profiles where id = p_cible;
  insert into public.personnes_risque
    (source, statut, cree_par, cible_id, nom, nationalite, telephone, email, cause, traite_le, traite_par)
  values
    ('admin', 'confirme', auth.uid(), p_cible,
     coalesce(nullif(trim(p_nom), ''), nullif(trim(n), ''), 'Personne concernee'),
     nullif(trim(p_nationalite), ''), nullif(trim(p_telephone), ''), nullif(trim(p_email), ''),
     coalesce(nullif(trim(p_cause), ''), 'Signalement admin'),
     now(), auth.uid())
  returning * into v;
  return v;
end $$;

grant execute on function public.cc_risque_admin(uuid, text, text, text, text, text) to authenticated;

-- =========================================================
-- Source LITIGE : quand une suspension pour litige passe en 'suspendu'
-- (silence de 4 jours ou traitement), la personne est aussi ajoutee a la
-- liste des personnes a risque (statut 'confirme'). Idempotent par cible.
-- =========================================================
create or replace function public.cc_risque_depuis_suspension()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n text;
  cause_txt text;
begin
  if new.statut = 'suspendu'
     and coalesce(new.origine, 'litige') = 'litige'
     and new.litige_id is not null then
    if not exists (
      select 1 from public.personnes_risque
       where source = 'litige' and cible_id = new.cible_id
    ) then
      select full_name into n from public.profiles where id = new.cible_id;
      cause_txt := 'Litige ' || coalesce(new.reference, 'LIT-' || new.litige_id::text)
                   || ' : compte suspendu apres 4 jours sans reponse.';
      insert into public.personnes_risque
        (source, statut, cible_id, nom, cause, traite_le)
      values
        ('litige', 'confirme', new.cible_id,
         coalesce(nullif(trim(n), ''), 'Personne concernee'), cause_txt, now());
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_risque_depuis_suspension on public.suspensions_litige;
create trigger trg_risque_depuis_suspension
  after insert or update on public.suspensions_litige
  for each row execute function public.cc_risque_depuis_suspension();

-- =========================================================
-- RETOUR ARRIERE :
--   drop trigger if exists trg_risque_depuis_suspension on public.suspensions_litige;
--   drop function if exists public.cc_risque_depuis_suspension();
--   drop function if exists public.cc_risque_admin(uuid, text, text, text, text, text);
--   drop table if exists public.personnes_risque;
-- =========================================================
