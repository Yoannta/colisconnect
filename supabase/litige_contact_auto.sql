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
