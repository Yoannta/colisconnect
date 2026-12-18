-- =========================================================
-- ColisConnect — CARTE PUBLIQUE PERSONNE A RISQUE v2 (19/12/2026, demande Yoyo)
--   * raison_publique : texte reformule par l'IA a la confirmation admin
--     (Edge Function risque-raison) ; la carte affiche raison_publique, avec
--     repli sur la cause brute si l'IA n'a pas encore repondu ;
--   * j'aime sur une publication (risque_likes) ;
--   * commentaires (risque_commentaires) et likes des commentaires
--     (risque_commentaire_likes) ;
--   * cc_risques_publics expose les champs de la carte (identite, nationalite
--     ou trajet, telephone, email, raison, compteurs et etat aime du lecteur) ;
--   * RPC d'interaction reservees aux utilisateurs connectes, publication
--     confirmee uniquement.
-- =========================================================

alter table public.personnes_risque add column if not exists raison_publique text;

create table if not exists public.risque_likes (
  risque_id bigint not null references public.personnes_risque(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (risque_id, user_id)
);
create index if not exists risque_likes_risque_idx on public.risque_likes (risque_id);

create table if not exists public.risque_commentaires (
  id bigserial primary key,
  risque_id bigint not null references public.personnes_risque(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  texte text not null check (char_length(btrim(texte)) between 1 and 400),
  created_at timestamptz not null default now()
);
create index if not exists risque_commentaires_risque_idx
  on public.risque_commentaires (risque_id, created_at, id);

create table if not exists public.risque_commentaire_likes (
  commentaire_id bigint not null references public.risque_commentaires(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (commentaire_id, user_id)
);
create index if not exists risque_commentaire_likes_commentaire_idx
  on public.risque_commentaire_likes (commentaire_id);

-- Acces uniquement par les fonctions security definer ci-dessous.
alter table public.risque_likes enable row level security;
alter table public.risque_commentaires enable row level security;
alter table public.risque_commentaire_likes enable row level security;

-- Page publique « Personnes a risque » : publications ACTIVES et champs de la carte.
drop function if exists public.cc_risques_publics();
create function public.cc_risques_publics()
returns table (
  id bigint,
  reference text,
  nom text,
  raison text,
  pays text,
  nationalite text,
  pays_depart text,
  pays_arrivee text,
  telephone text,
  email text,
  nb_likes integer,
  nb_commentaires integer,
  aime boolean,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select p.id,
         public.cc_risque_ref(p.id),
         p.nom,
         coalesce(nullif(btrim(p.raison_publique), ''), p.cause) as raison,
         case
           when p.pays_inconnu then null
           when p.nationalite is not null then p.nationalite
           when p.pays_depart is not null or p.pays_arrivee is not null
             then trim(both ' ' from coalesce(p.pays_depart, '') || ' -> ' || coalesce(p.pays_arrivee, ''))
           else null
         end as pays,
         p.nationalite,
         p.pays_depart,
         p.pays_arrivee,
         p.telephone,
         p.email,
         (select count(*)::int from public.risque_likes l where l.risque_id = p.id) as nb_likes,
         (select count(*)::int from public.risque_commentaires c where c.risque_id = p.id) as nb_commentaires,
         exists(
           select 1 from public.risque_likes l
            where l.risque_id = p.id and l.user_id = auth.uid()
         ) as aime,
         p.created_at
    from public.personnes_risque p
   where p.statut = 'confirme'
   order by p.created_at desc;
$$;
revoke all on function public.cc_risques_publics() from public;
grant execute on function public.cc_risques_publics() to anon, authenticated;

-- J'aime / retirer mon j'aime sur une publication confirmee.
create or replace function public.cc_risque_like(p_risque bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_aime boolean;
begin
  if v_uid is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.personnes_risque where id = p_risque and statut = 'confirme'
  ) then
    raise exception 'publication introuvable ou non publiee' using errcode = 'P0002';
  end if;
  if exists (
    select 1 from public.risque_likes where risque_id = p_risque and user_id = v_uid
  ) then
    delete from public.risque_likes where risque_id = p_risque and user_id = v_uid;
    v_aime := false;
  else
    insert into public.risque_likes (risque_id, user_id)
    values (p_risque, v_uid)
    on conflict do nothing;
    v_aime := true;
  end if;
  return jsonb_build_object(
    'success', true,
    'aime', v_aime,
    'nb_likes', (select count(*)::int from public.risque_likes where risque_id = p_risque)
  );
end $$;
revoke all on function public.cc_risque_like(bigint) from public;
grant execute on function public.cc_risque_like(bigint) to authenticated;

-- Liste des commentaires d'une publication confirmee (lecture publique).
create or replace function public.cc_risque_commentaires(p_risque bigint)
returns table (
  id bigint,
  nom text,
  texte text,
  created_at timestamptz,
  nb_likes integer,
  aime boolean
)
language sql
stable
security definer
set search_path = public
as $$
  select c.id,
         coalesce(nullif(btrim(pr.full_name), ''), 'Membre ColisConnect') as nom,
         c.texte,
         c.created_at,
         (select count(*)::int from public.risque_commentaire_likes cl
           where cl.commentaire_id = c.id) as nb_likes,
         exists(
           select 1 from public.risque_commentaire_likes cl
            where cl.commentaire_id = c.id and cl.user_id = auth.uid()
         ) as aime
    from public.risque_commentaires c
    join public.personnes_risque p on p.id = c.risque_id and p.statut = 'confirme'
    left join public.profiles pr on pr.id = c.user_id
   where c.risque_id = p_risque
   order by c.created_at asc, c.id asc;
$$;
revoke all on function public.cc_risque_commentaires(bigint) from public;
grant execute on function public.cc_risque_commentaires(bigint) to anon, authenticated;

-- Ajouter un commentaire (utilisateur connecte, 1 a 400 caracteres).
create or replace function public.cc_risque_commenter(p_risque bigint, p_texte text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_txt text := btrim(coalesce(p_texte, ''));
  v_id bigint;
  v_date timestamptz;
  v_nom text;
begin
  if v_uid is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  if char_length(v_txt) < 1 then
    raise exception 'commentaire vide';
  end if;
  if char_length(v_txt) > 400 then
    raise exception 'commentaire trop long (400 caracteres maximum)';
  end if;
  if not exists (
    select 1 from public.personnes_risque where id = p_risque and statut = 'confirme'
  ) then
    raise exception 'publication introuvable ou non publiee' using errcode = 'P0002';
  end if;
  insert into public.risque_commentaires (risque_id, user_id, texte)
  values (p_risque, v_uid, v_txt)
  returning id, created_at into v_id, v_date;
  select coalesce(nullif(btrim(full_name), ''), 'Membre ColisConnect')
    into v_nom from public.profiles where id = v_uid;
  return jsonb_build_object(
    'success', true,
    'id', v_id,
    'nom', coalesce(v_nom, 'Membre ColisConnect'),
    'texte', v_txt,
    'created_at', v_date,
    'nb_likes', 0,
    'aime', false
  );
end $$;
revoke all on function public.cc_risque_commenter(bigint, text) from public;
grant execute on function public.cc_risque_commenter(bigint, text) to authenticated;

-- J'aime / retirer mon j'aime sur un commentaire d'une publication confirmee.
create or replace function public.cc_risque_commentaire_like(p_commentaire bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_aime boolean;
begin
  if v_uid is null then
    raise exception 'connexion requise' using errcode = '42501';
  end if;
  if not exists (
    select 1
      from public.risque_commentaires c
      join public.personnes_risque p on p.id = c.risque_id and p.statut = 'confirme'
     where c.id = p_commentaire
  ) then
    raise exception 'commentaire introuvable ou publication non publiee' using errcode = 'P0002';
  end if;
  if exists (
    select 1 from public.risque_commentaire_likes
     where commentaire_id = p_commentaire and user_id = v_uid
  ) then
    delete from public.risque_commentaire_likes
     where commentaire_id = p_commentaire and user_id = v_uid;
    v_aime := false;
  else
    insert into public.risque_commentaire_likes (commentaire_id, user_id)
    values (p_commentaire, v_uid)
    on conflict do nothing;
    v_aime := true;
  end if;
  return jsonb_build_object(
    'success', true,
    'aime', v_aime,
    'nb_likes', (select count(*)::int from public.risque_commentaire_likes
                  where commentaire_id = p_commentaire)
  );
end $$;
revoke all on function public.cc_risque_commentaire_like(bigint) from public;
grant execute on function public.cc_risque_commentaire_like(bigint) to authenticated;

-- =========================================================
-- RETOUR ARRIERE :
--   drop function if exists public.cc_risque_commentaire_like(bigint);
--   drop function if exists public.cc_risque_commenter(bigint, text);
--   drop function if exists public.cc_risque_commentaires(bigint);
--   drop function if exists public.cc_risque_like(bigint);
--   rejouer cc_risques_publics() depuis supabase/personnes_risque_cycle.sql
--   drop table if exists public.risque_commentaire_likes;
--   drop table if exists public.risque_commentaires;
--   drop table if exists public.risque_likes;
--   alter table public.personnes_risque drop column if exists raison_publique;
-- =========================================================
