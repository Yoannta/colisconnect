-- =========================================================
-- ColisConnect — Offre spéciale, PHASE 2 : la réservation et le paiement
-- Appliqué en base le 12/12/2026 (migrations « special_offers_checkout_route »
-- puis « special_offers_statut_paid »).
-- =========================================================
--
-- POURQUOI `reservations.offer_id` DEVIENT FACULTATIF :
--   le paiement du site (`initiate-payment`) exige un `reservationId`, et une
--   réservation doit désigner une offre. Une offre SPÉCIALE n'est pas dans
--   `offers` — c'est tout son intérêt, elle est nominative et hors carte
--   publique. Sans ça, il fallait soit injecter une fausse offre publique (deux
--   sources de vérité), soit dupliquer la logique de paiement.
--   `special_offer_id` dit d'où vient la réservation, et un déclencheur propage
--   le paiement vers l'offre spéciale — sans toucher au code du paiement.
--
-- RETOUR ARRIÈRE : voir la fin du fichier.

alter table public.reservations alter column offer_id drop not null;

alter table public.reservations
  add column if not exists special_offer_id bigint references public.special_offers(id) on delete cascade;

alter table public.special_offers add column if not exists paid_at timestamptz;

create index if not exists reservations_special_offer_idx
  on public.reservations (special_offer_id) where special_offer_id is not null;

-- Une seule réservation vivante par (offre spéciale, client) : la route est idempotente.
create unique index if not exists reservations_special_unique_idx
  on public.reservations (special_offer_id, user_id)
  where special_offer_id is not null and status <> 'cancelled';

-- Réservation payée -> offre spéciale « payée », quel que soit le chemin serveur.
create or replace function public.marquer_offre_speciale_payee()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.special_offer_id is not null
     and lower(coalesce(new.status, '')) in ('paid', 'voyageur_paye', 'colisconnect_paye', 'livre', 'delivered')
     and (old.status is distinct from new.status) then
    update public.special_offers
       set status = 'paid', paid_at = now()
     where id = new.special_offer_id and status <> 'paid';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_offre_speciale_payee on public.reservations;
create trigger trg_offre_speciale_payee
  after update of status on public.reservations
  for each row execute function public.marquer_offre_speciale_payee();

-- Le statut « paid » doit être accepté par la contrainte (défaut trouvé en test réel).
alter table public.special_offers drop constraint if exists special_offers_statut;
alter table public.special_offers
  add constraint special_offers_statut
  check (status in ('active', 'paid', 'used', 'expired', 'cancelled'));

-- Lecture par jeton pour la page du client (avant même sa connexion) : la table
-- reste fermée, cette fonction n'expose que les champs d'affichage.
create or replace function public.offre_speciale_par_jeton(jeton text)
returns table (
  id bigint, origin text, destination text, city_origin text, city_destination text,
  wanted_kg integer, total_price numeric, currency text, status text,
  expires_at timestamptz, est_expiree boolean, travelername text
)
language sql
security definer
set search_path = public
as $$
  select o.id, o.origin, o.destination, o.city_origin, o.city_destination,
         o.wanted_kg, o.total_price, o.currency, o.status, o.expires_at,
         (o.expires_at < now()) as est_expiree,
         coalesce(p.full_name, 'Voyageur') as travelername
    from public.special_offers o
    left join public.profiles p on p.id = o.user_id
   where o.token = jeton
   limit 1;
$$;

revoke all on function public.offre_speciale_par_jeton(text) from public;
grant execute on function public.offre_speciale_par_jeton(text) to anon, authenticated;

-- =========================================================
-- RETOUR ARRIÈRE
--   drop trigger if exists trg_offre_speciale_payee on public.reservations;
--   drop function if exists public.marquer_offre_speciale_payee();
--   drop function if exists public.offre_speciale_par_jeton(text);
--   alter table public.reservations drop column if exists special_offer_id;
--   alter table public.special_offers drop column if exists paid_at;
--   -- offer_id ne peut redevenir NOT NULL qu'une fois les réservations
--   -- d'offres spéciales supprimées.
-- =========================================================
