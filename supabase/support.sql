-- =========================================================
-- ColisConnect — Support : le client écrit dans le chat, l'équipe répond depuis l'admin
-- Appliqué en base le 13/12/2026 (migrations « support_chat » puis « support_inbox_admin »).
-- =========================================================
--
-- UNE conversation de support par client (index unique partiel). Les litiges, eux,
-- ouvrent automatiquement LEUR conversation (source = 'litige') : l'équipe voit tout
-- au même endroit, et le format dit d'où ça vient.
--
-- RLS : le client ne lit QUE ses fils, ne peut créer qu'un fil « support » à son nom,
-- et ne peut PAS écrire en tant qu'équipe. L'admin passe par check_is_admin().

create table if not exists public.support_threads (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null default 'support' check (source in ('support', 'litige')),
  litige_id bigint references public.litiges(id) on delete set null,
  sujet text,
  statut text not null default 'ouvert' check (statut in ('ouvert', 'ferme')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_messages (
  id bigserial primary key,
  thread_id bigint not null references public.support_threads(id) on delete cascade,
  auteur text not null check (auteur in ('client', 'equipe')),
  auteur_id uuid,
  texte text not null,
  lu_equipe boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists support_messages_thread_idx on public.support_messages (thread_id, created_at);
create index if not exists support_threads_user_idx on public.support_threads (user_id, updated_at desc);

create unique index if not exists support_threads_un_support
  on public.support_threads (user_id) where source = 'support';

alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;

create policy support_threads_lecture_client on public.support_threads
  for select using (user_id = auth.uid() or check_is_admin());

create policy support_threads_creation_client on public.support_threads
  for insert with check (user_id = auth.uid() and source = 'support');

create policy support_threads_maj on public.support_threads
  for update using (user_id = auth.uid() or check_is_admin());

create policy support_messages_lecture on public.support_messages
  for select using (
    check_is_admin()
    or exists (select 1 from public.support_threads t
                where t.id = thread_id and t.user_id = auth.uid())
  );

create policy support_messages_ecriture on public.support_messages
  for insert with check (
    (auteur = 'client' and exists (select 1 from public.support_threads t
                                    where t.id = thread_id and t.user_id = auth.uid()))
    or (auteur = 'equipe' and check_is_admin())
  );

create policy support_messages_maj_admin on public.support_messages
  for update using (check_is_admin());

-- Un litige = une conversation de support, signalement en premier message.
create or replace function public.cc_litige_ouvre_support()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_thread bigint;
  v_texte text;
begin
  v_texte := '🚩 Signalement de litige'
    || E'\n' || 'Personne concernee : ' || coalesce(new.cible_nom, '(sans nom)')
    || ' (' || coalesce(new.cible_id::text, '?') || ')'
    || E'\n' || 'Signale par : ' || coalesce(new.signale_par_email,
         case when new.contact is not null then 'visiteur, contact ' || new.contact else 'visiteur' end)
    || E'\n\n' || new.message;

  if new.signale_par is not null then
    insert into public.support_threads (user_id, source, litige_id, sujet)
    values (new.signale_par, 'litige', new.id, 'Litige signale')
    returning id into v_thread;

    insert into public.support_messages (thread_id, auteur, auteur_id, texte)
    values (v_thread, 'client', new.signale_par, v_texte);
  end if;
  return new;
exception when others then
  raise warning 'cc_litige_ouvre_support: %', sqlerrm;
  return new;
end $$;

drop trigger if exists trg_litige_ouvre_support on public.litiges;
create trigger trg_litige_ouvre_support
  after insert on public.litiges
  for each row execute function public.cc_litige_ouvre_support();

-- Boîte de réception de l'admin : une ligne par conversation, avec la personne
-- (nom, identifiant, mail, numéro), son dernier message et le nombre de non-lus.
-- SECURITY DEFINER avec garde explicite : `where check_is_admin()` — un client qui
-- appelle la fonction ne reçoit AUCUNE ligne.
create or replace function public.support_inbox()
returns table (
  thread_id bigint, user_id uuid, nom text, email text, telephone text,
  source text, statut text, dernier_texte text, dernier_auteur text,
  dernier_le timestamptz, non_lus bigint
)
language sql
security definer
set search_path = public
as $$
  select t.id, t.user_id, p.full_name, p.email, p.phone_number, t.source, t.statut,
         m.texte, m.auteur, m.created_at,
         coalesce((select count(*) from public.support_messages x
                    where x.thread_id = t.id and x.auteur = 'client' and not x.lu_equipe), 0)
    from public.support_threads t
    join public.profiles p on p.id = t.user_id
    left join lateral (
      select texte, auteur, created_at
        from public.support_messages
       where thread_id = t.id
       order by created_at desc
       limit 1
    ) m on true
   where check_is_admin()
   order by coalesce(m.created_at, t.created_at) desc;
$$;

revoke all on function public.support_inbox() from public;
grant execute on function public.support_inbox() to authenticated;

-- =========================================================
-- RETOUR ARRIÈRE
--   drop trigger if exists trg_litige_ouvre_support on public.litiges;
--   drop function if exists public.cc_litige_ouvre_support();
--   drop function if exists public.support_inbox();
--   drop table if exists public.support_messages;
--   drop table if exists public.support_threads;
-- =========================================================
