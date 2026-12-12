-- =========================================================
-- ColisConnect — Litiges : le client nous contacte au sujet d'une personne
-- Première étape de l'idée 9 (« pénalité pour litige »). Appliqué en base le
-- 12/12/2026 (migrations « litiges_signalement » puis « litiges_alerte_pgnet »).
-- =========================================================
--
-- POURQUOI LA TABLE EST FERMÉE : un signalement contient parfois des propos
-- durs, des noms, des numéros. Aucune policy RLS n'est créée — ni lecture ni
-- écriture depuis le site. La ligne est écrite par la fonction `signaler-litige`
-- (service role) et lue par l'admin.
--
-- POURQUOI L'ALERTE PASSE PAR UN DÉCLENCHEUR : un `fetch` Deno vers ntfy depuis
-- une Edge Function n'atteignait pas le canal (constaté au test réel du 12/12 :
-- ligne bien en base, rien sur ntfy). On réutilise donc le mécanisme déjà prouvé
-- du site — `net.http_post` via pg_net — celui des notifications de trajets.

create table if not exists public.litiges (
  id bigserial primary key,
  cible_id uuid references public.profiles(id) on delete set null,
  cible_nom text,
  signale_par uuid,
  signale_par_email text,
  message text not null,
  contact text,
  statut text not null default 'nouveau'
    check (statut in ('nouveau', 'en_cours', 'traite', 'rejete')),
  reponse_voyageur text,
  contacte_le timestamptz,
  traite_le timestamptz,
  created_at timestamptz not null default now()
);

alter table public.litiges enable row level security;

create index if not exists litiges_cible_idx on public.litiges (cible_id, created_at desc);
create index if not exists litiges_statut_idx on public.litiges (statut, created_at desc);

comment on table public.litiges is
  'Signalements de clients au sujet d''une personne (idee 9 : penalite pour litige).';

-- Alerte : même canal que les notifications de trajets (ntfy -> pont WhatsApp).
create or replace function public.cc_litige_alerte()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_texte text;
begin
  v_texte := '🚩 LITIGE signale sur ColisConnect'
    || E'\n' || 'Personne concernee : ' || coalesce(new.cible_nom, '(sans nom)')
    || ' — ' || coalesce(new.cible_id::text, '?')
    || E'\n' || 'Signale par : ' || coalesce(new.signale_par_email,
         case when new.contact is not null then 'visiteur, contact ' || new.contact else 'visiteur' end)
    || E'\n\n' || new.message
    || E'\n\n' || 'Signalement n°' || new.id::text;

  perform net.http_post(
    url := 'https://ntfy.sh/cc-notifs-7f3a91c2d84b',
    body := jsonb_build_object('id', 'litige-' || new.id::text, 'texte', v_texte),
    headers := '{"Content-Type": "application/json"}'::jsonb);
  return new;
exception when others then
  -- Un signalement ne doit jamais être perdu parce que l'alerte a échoué :
  -- la ligne est déjà écrite, on se contente d'un avertissement.
  raise warning 'cc_litige_alerte: %', sqlerrm;
  return new;
end $$;

drop trigger if exists trg_litige_alerte on public.litiges;
create trigger trg_litige_alerte
  after insert on public.litiges
  for each row execute function public.cc_litige_alerte();

-- =========================================================
-- RETOUR ARRIÈRE
--   drop trigger if exists trg_litige_alerte on public.litiges;
--   drop function if exists public.cc_litige_alerte();
--   drop table if exists public.litiges;
--   (supprimer aussi la fonction Edge `signaler-litige` dans le dashboard)
-- =========================================================
