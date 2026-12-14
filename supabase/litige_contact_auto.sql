-- =========================================================
-- ColisConnect — Contact automatique du litige (+ bouton « retirer ma plainte »)
-- Appliqué en base le 13/12/2026 (migrations litige_contact_auto, envois_mail_canal_chat).
-- =========================================================
--
-- 1. config_mail : identifiants SMTP lus par la fonction serveur. Aucune policy de
--    lecture : seul le service role y accède — le navigateur ne doit jamais les voir.
--    En attendant un vrai fournisseur, on y met un SMTP de test ; il suffira de
--    remplacer la ligne (aucun code à changer).
--
-- 2. support_messages.action / action_ref : permettent d'afficher un BOUTON dans la
--    conversation (« Retirer ma plainte ») au lieu d'un simple texte.
--
-- 3. envois_mail.canal accepte « chat » : le message posté dans la conversation est
--    une trace au même titre que le mail.

create table if not exists public.config_mail (
  id bigserial primary key,
  fournisseur text not null,
  host text not null,
  port int not null default 587,
  utilisateur text,
  mot_de_passe text,
  expediteur text not null,
  expediteur_nom text not null default 'ColisConnect',
  actif boolean not null default true,
  maj_le timestamptz not null default now()
);

alter table public.config_mail enable row level security;

create unique index if not exists config_mail_actif on public.config_mail (actif) where actif;

alter table public.support_messages
  add column if not exists action text,
  add column if not exists action_ref text;

alter table public.envois_mail drop constraint if exists envois_mail_canal_check;
alter table public.envois_mail add constraint envois_mail_canal_check
  check (canal in ('email', 'sms', 'whatsapp', 'chat'));

-- =========================================================
-- RETOUR ARRIÈRE
--   drop table if exists public.config_mail;
--   alter table public.support_messages drop column if exists action, drop column if exists action_ref;
--   (remettre la contrainte envois_mail_canal_check sans 'chat')
-- =========================================================

-- =========================================================
-- DECLENCHEUR : contacter des qu'un litige est signale
-- ---------------------------------------------------------
-- Sans lui, le contact attendait qu'un humain (ou le modele) lance l'outil :
-- Yoyo a signale un litige et personne n'a repondu. Desormais l'insertion suffit.
create or replace function public.cc_litige_contact_auto() returns trigger
language plpgsql security definer set search_path to 'public'
as $$
begin
  perform net.http_post(
    url := 'https://cftijcrpawnjmmpkigei.supabase.co/functions/v1/traiter-litige',
    body := jsonb_build_object('litige_id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb);
  return new;
exception when others then
  raise warning 'cc_litige_contact_auto: %', sqlerrm;
  return new;
end $$;

drop trigger if exists trg_litige_contact_auto on public.litiges;
create trigger trg_litige_contact_auto after insert on public.litiges
  for each row when (new.cible_id is not null)
  execute function public.cc_litige_contact_auto();

-- =========================================================
-- STATUTS : la contrainte n'acceptait que nouveau/en_cours/traite/rejete, donc les
-- ecritures 'contacte' et 'retire' echouaient EN SILENCE (et le message partait deux fois,
-- le garde « deja contacte » ne voyant rien). Corrige le 14/12/2026.
alter table public.litiges drop constraint if exists litiges_statut_check;
alter table public.litiges add constraint litiges_statut_check
  check (statut = any (array['nouveau','en_cours','contacte','traite','rejete','retire']));

-- =========================================================
-- REDACTION PAR LE MODELE (DeepSeek) : cle + consigne en base
-- ---------------------------------------------------------
-- La cle n'est lisible que par le service role (aucune policy). La consigne vit ici
-- pour pouvoir etre ajustee sans redeployer la fonction.
create table if not exists public.config_ia (
  id bigserial primary key,
  fournisseur text not null default 'deepseek',
  api_url text not null default 'https://api.deepseek.com/chat/completions',
  modele text not null default 'deepseek-chat',
  cle text not null,
  consigne text,
  actif boolean not null default true,
  maj_le timestamptz not null default now()
);
alter table public.config_ia enable row level security;

-- RETOUR ARRIERE : drop table public.config_ia;

-- =========================================================
-- RETRAIT DE PLAINTE : raison + proposition de plainte en retour (14/12/2026)
alter table public.litiges add column if not exists raison_retrait text;
alter table public.litiges add column if not exists retire_le timestamptz;
alter table public.support_messages add column if not exists action_cible uuid;
-- RETOUR ARRIERE : retirer ces trois colonnes.
