-- =========================================================
-- ColisConnect — Envois de mail (litige) : file + trace
-- Appliqué en base le 13/12/2026 (migration « envois_mail »).
-- =========================================================
--
-- Chaque envoi laisse une ligne : quel litige, quel destinataire, quel canal, quel
-- statut, l'identifiant chez le fournisseur et l'erreur éventuelle.
--
-- C'est cette trace qui autorise (ou non) une suspension automatique : sans preuve
-- d'envoi, on ne sanctionne personne. Statuts : en_attente, envoye, livre, ouvert,
-- rejete, echec, non_configure.

create table if not exists public.envois_mail (
  id bigserial primary key,
  litige_id bigint references public.litiges(id) on delete cascade,
  destinataire text not null,
  destinataire_nom text,
  sujet text not null,
  corps text,
  canal text not null default 'email' check (canal in ('email', 'sms', 'whatsapp')),
  statut text not null default 'en_attente'
    check (statut in ('en_attente', 'envoye', 'echec', 'non_configure', 'livre', 'ouvert', 'rejete')),
  fournisseur text,
  id_fournisseur text,
  erreur text,
  envoye_le timestamptz,
  cree_le timestamptz not null default now()
);

create index if not exists envois_mail_litige_idx on public.envois_mail (litige_id, cree_le desc);

alter table public.envois_mail enable row level security;

-- Seule l'équipe lit la trace. Aucune policy d'écriture : c'est la fonction serveur
-- (service role) qui écrit, jamais le navigateur.
drop policy if exists envois_mail_lecture_admin on public.envois_mail;
create policy envois_mail_lecture_admin on public.envois_mail
  for select using (check_is_admin());

-- =========================================================
-- RETOUR ARRIÈRE
--   drop table if exists public.envois_mail;
-- =========================================================
