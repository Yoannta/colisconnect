import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// ============================================================
// special-offer-checkout — la route serveur des offres speciales
// ------------------------------------------------------------
// POURQUOI ELLE EXISTE : le paiement du site exige un `reservationId`
// (`/api/payments/initiate`), et les reservations ne sont creees que par le
// serveur. Une offre speciale n'est pas dans `offers` (elle est nominative, hors
// carte publique), donc le client ne pouvait pas payer.
//
// CE QU'ELLE FAIT, ET RIEN DE PLUS : elle verifie le jeton, verifie que le client
// a le droit de payer cette offre, et cree LA reservation qui manquait. Elle ne
// touche ni au montant, ni au paiement : c'est `initiate-payment` qui encaisse,
// inchange. La reservation porte `special_offer_id`, et un declencheur Postgres
// passe l'offre a « paid » des que la reservation est payee.
//
// IDEMPOTENTE : un meme client qui reclique ne cree pas une deuxieme reservation
// (index unique partiel sur (special_offer_id, user_id) hors 'cancelled').
// ============================================================

const CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: Record<string, unknown>, status = 200): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
}

Deno.serve(async (req: Request) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
    if (req.method !== "POST") return json({ error: "Methode non autorisee." }, 405);

    const supabase = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    try {
        // 1) Qui parle ? Sans jeton utilisateur, on renvoie AUTH : le front ouvre
        //    alors la porte d'authentification du site, jamais un formulaire maison.
        const authHeader = req.headers.get("Authorization") || "";
        const { data: { user }, error: authError } = await supabase.auth.getUser(
            authHeader.replace("Bearer ", ""),
        );
        if (authError || !user) return json({ error: "Non authentifie.", code: "AUTH" }, 401);

        // 2) Quelle offre ? Le jeton est la seule cle : il n'est pas devinable.
        const body = await req.json().catch(() => ({} as Record<string, unknown>));
        const token = String((body as Record<string, unknown>)?.token || "").trim();
        if (!token) return json({ error: "Jeton manquant." }, 400);

        const { data: offre, error: offErr } = await supabase
            .from("special_offers")
            .select("id, user_id, origin, destination, wanted_kg, total_price, currency, status, expires_at")
            .eq("token", token)
            .maybeSingle();
        if (offErr) throw offErr;
        if (!offre) return json({ error: "Ce lien n'existe pas.", code: "INTROUVABLE" }, 404);

        // Le voyageur ne paie pas sa propre offre : ce serait payer pour se contacter.
        if (String(offre.user_id) === String(user.id)) {
            return json({ error: "C'est votre propre offre : rien a payer.", code: "PROPRE_OFFRE" }, 403);
        }
        if (String(offre.status) === "paid") {
            return json({ error: "Cette offre a deja ete payee.", code: "DEJA_PAYE" }, 409);
        }
        if (offre.expires_at && new Date(offre.expires_at).getTime() < Date.now()) {
            return json({
                error: "Ce lien a expire. Demandez au voyageur de le relancer.",
                code: "EXPIRE",
            }, 410);
        }

        // 3) La reservation qui manquait. Meme client + meme offre = la meme ligne.
        const { data: existante } = await supabase
            .from("reservations")
            .select("id, status")
            .eq("special_offer_id", offre.id)
            .eq("user_id", user.id)
            .neq("status", "cancelled")
            .maybeSingle();

        let reservationId = existante?.id as number | undefined;
        if (!reservationId) {
            const { data: creee, error: insErr } = await supabase
                .from("reservations")
                .insert({
                    user_id: user.id,
                    offer_id: null,
                    special_offer_id: offre.id,
                    kg: Number(offre.wanted_kg) || 1,
                    total_amount: Number(offre.total_price) || 0,
                    status: "pending",
                })
                .select("id")
                .single();
            if (insErr) throw insErr;
            reservationId = creee.id as number;
        }

        return json({
            success: true,
            reservationId,
            dejaExistante: Boolean(existante?.id),
            offre: {
                origin: offre.origin,
                destination: offre.destination,
                wanted_kg: offre.wanted_kg,
                total_price: offre.total_price,
                currency: offre.currency,
            },
        });
    } catch (error) {
        console.error("[special-offer-checkout] erreur :", (error as Error)?.message || error);
        return json({ error: "Service momentanement indisponible." }, 500);
    }
});
