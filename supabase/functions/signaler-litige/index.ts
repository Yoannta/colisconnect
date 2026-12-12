import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// ============================================================
// signaler-litige — le client nous contacte au sujet d'une personne
// ------------------------------------------------------------
// Premier morceau de l'idee 9 (« penalite pour litige ») : le signalement.
//
// CE QU'ELLE FAIT : verifie la demande, puis enregistre le signalement dans
// `litiges` (table fermee : ni lecture ni ecriture depuis le site). L'alerte vers
// l'equipe n'est PAS faite ici : un declencheur Postgres (`trg_litige_alerte`) la
// pousse sur la chaine ntfy que le PC de Yoyo ecoute deja, avec pg_net — le meme
// mecanisme que les notifications de trajets. Une seule chaine d'alerte.
//
// PAS D'AUTHENTIFICATION OBLIGATOIRE : quelqu'un qui n'a pas encore de compte doit
// pouvoir nous ecrire. Si un jeton est fourni, on garde QUI a signale ; sinon la
// ligne porte seulement le contact laisse dans le formulaire.
// ============================================================

const CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MESSAGE_MIN = 10;
const MESSAGE_MAX = 4000;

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
        const body = await req.json().catch(() => ({} as Record<string, unknown>));
        const cibleId = String((body as any)?.cible_id || "").trim();
        const cibleNom = String((body as any)?.cible_nom || "").trim().slice(0, 120);
        const message = String((body as any)?.message || "").trim();
        const contact = String((body as any)?.contact || "").trim().slice(0, 200);

        if (!cibleId) return json({ error: "La personne concernée n'est pas identifiée." }, 400);
        if (message.length < MESSAGE_MIN) {
            return json({
                error: `Expliquez en quelques mots ce qui s'est passé (au moins ${MESSAGE_MIN} caractères).`,
            }, 400);
        }
        if (message.length > MESSAGE_MAX) {
            return json({ error: "Le message est trop long. Résumez les faits." }, 400);
        }

        // La personne existe-t-elle ? On refuse un identifiant inventé.
        const { data: cible } = await supabase
            .from("profiles")
            .select("id, full_name")
            .eq("id", cibleId)
            .maybeSingle();
        if (!cible) return json({ error: "Cette personne n'existe pas." }, 404);

        // Qui signale ? Facultatif : le site doit rester ouvert à ceux qui n'ont pas
        // encore de compte.
        let signalePar: string | null = null;
        let signaleParEmail: string | null = null;
        const authHeader = req.headers.get("Authorization") || "";
        if (authHeader.startsWith("Bearer ")) {
            const { data: { user } } = await supabase.auth.getUser(authHeader.slice(7));
            if (user) {
                signalePar = user.id;
                signaleParEmail = user.email || null;
            }
        }

        const { data: ligne, error: insErr } = await supabase
            .from("litiges")
            .insert({
                cible_id: cible.id,
                cible_nom: cibleNom || cible.full_name || null,
                signale_par: signalePar,
                signale_par_email: signaleParEmail,
                message: message,
                contact: contact || null,
            })
            .select("id")
            .single();
        if (insErr) throw insErr;

        // L'ALERTE NE SE FAIT PAS ICI. Un fetch Deno vers ntfy n'atteignait pas le
        // canal (verifie au test reel du 12/12 : ligne en base, rien sur ntfy). C'est
        // le declencheur Postgres `trg_litige_alerte` qui previent l'equipe, via
        // pg_net — le meme mecanisme que les notifications de trajets, deja prouve.
        // Une seule chaine d'alerte, donc aucun risque de doublon.

        return json({ success: true, id: ligne.id });
    } catch (error) {
        console.error("[signaler-litige] erreur :", (error as Error)?.message || error);
        return json({ error: "Service momentanément indisponible." }, 500);
    }
});
