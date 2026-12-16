-- =========================================================
-- ColisConnect — suspension manuelle par l'admin = MEME systeme que le litige
-- 16/12/2026. Decision Yoyo : le bouton « Suspendre » de la page admin ne doit
-- plus bloquer la connexion (ancien systeme is_active=false) : il restreint les
-- droits, comme une suspension pour litige (le compte se connecte, lit le site,
-- garde le chat support, mais ne publie plus / n'ecrit plus aux membres).
-- =========================================================
alter table public.suspensions_litige alter column litige_id drop not null;
alter table public.suspensions_litige alter column echeance_le drop not null;

alter table public.suspensions_litige add column if not exists origine text not null default 'litige';
alter table public.suspensions_litige add column if not exists motif text;

alter table public.suspensions_litige drop constraint if exists suspensions_litige_origine_check;
alter table public.suspensions_litige add constraint suspensions_litige_origine_check
  check (origine in ('litige', 'admin'));

create or replace function public.cc_suspension_admin(p_cible uuid, p_motif text default null)
returns public.suspensions_litige
language plpgsql
security definer
set search_path = public
as $$
declare v public.suspensions_litige;
begin
  if not check_is_admin() then
    raise exception 'reserve a l''administration' using errcode = '42501';
  end if;
  if exists (select 1 from public.suspensions_litige
              where cible_id = p_cible and statut in ('en_attente', 'suspendu')) then
    select * into v from public.suspensions_litige
     where cible_id = p_cible and statut in ('en_attente', 'suspendu') order by id desc limit 1;
    return v;
  end if;
  insert into public.suspensions_litige
    (cible_id, litige_id, reference, debut_le, echeance_le, statut, suspendu_le, origine, motif)
  values
    (p_cible, null, 'ADM-' || to_char(now(), 'YYYYMMDD-HH24MISS'), now(), null, 'suspendu', now(),
     'admin', p_motif)
  returning * into v;
  return v;
end $$;

grant execute on function public.cc_suspension_admin(uuid, text) to authenticated;

-- Le balayage horaire ne doit plus se casser sur une ligne sans litige : il joint
-- deja litiges (donc les lignes 'admin' ne le concernent pas). Aucun changement.
--
-- RETOUR ARRIERE :
--   drop function if exists public.cc_suspension_admin(uuid, text);
--   alter table public.suspensions_litige drop column if exists origine, drop column if exists motif;
--   (remettre NOT NULL sur litige_id/echeance_le impossible sans nettoyer : assumer)
