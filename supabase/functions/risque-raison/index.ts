import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// risque-raison — redige la raison PUBLIQUE d'une personne a risque.
// Appelee par l'admin au moment de « Confirmer le risque » : la cause brute
// ecrite par le client est reformulee par LIA en 1-2 phrases neutres, sans
// ajouter de fait, puis stockee dans personnes_risque.raison_publique.
// La carte publique affiche ce texte (repli : cause brute si l'IA n'a pas repondu).

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CONSIGNE = [
  "Tu es l'équipe ColisConnect (plateforme d'envoi de colis). Tu rédiges la raison",
  "du signalement affichée publiquement sur la carte d'une personne à risque.",
  "Règles : français correct, ton neutre et factuel, à la troisième personne, une seule voix.",
  "Reformule la raison brute écrite par le client en une ou deux phrases courtes.",
  "N'ajoute AUCUN fait ni détail que le client n'a pas écrit. Ne recopie pas ses fautes.",
  "N'insulte pas la personne et ne mets pas son nom. Pas de titre, pas de liste, pas d'émoji.",
  "220 caractères maximum. Réponds uniquement par le texte de la raison.",
].join(" ");

function repli(cause: string) {
  const t = String(cause || "").replace(/\s+/g, " ").trim();
  if (!t) return "Signalement enregistré par un client.";
  if (t.length <= 220) return t.charAt(0).toUpperCase() + t.slice(1);
  let coupe = t.slice(0, 217);
  const espace = coupe.lastIndexOf(" ");
  if (espace > 120) coupe = coupe.slice(0, espace);
  return coupe.replace(/[,;:.\s]+$/, "") + "…";
}

function nettoyer(texte: string) {
  let t = String(texte || "").replace(/\s+/g, " ").trim();
  t = t.replace(/^["'«»“”\s]+/, "").replace(/["'«»“”\s]+$/, "").trim();
  if (t.length > 320) {
    let coupe = t.slice(0, 317);
    const espace = coupe.lastIndexOf(" ");
    if (espace > 160) coupe = coupe.slice(0, espace);
    t = coupe.replace(/[,;:.\s]+$/, "") + "…";
  }
  return t;
}

async function rediger(admin: any, nom: string, cause: string) {
  const gabarit = repli(cause);
  const { data: conf } = await admin.from("config_ia").select("*").eq("actif", true).maybeSingle();
  if (!conf?.cle) return { texte: gabarit, par: "gabarit" };
  try {
    const r = await fetch(conf.api_url || "https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${conf.cle}` },
      body: JSON.stringify({
        model: conf.modele || "deepseek-chat",
        temperature: 0.2,
        max_tokens: 180,
        messages: [
          { role: "system", content: CONSIGNE },
          { role: "user", content:
              `NOM de la personne signalée : ${nom || "cette personne"}\n` +
              `RAISON brute écrite par le client (fautes comprises) : ${cause || ""}` },
        ],
      }),
    });
    const brut = await r.text();
    if (!r.ok) return { texte: gabarit, par: "gabarit (modele indisponible)" };
    const j = JSON.parse(brut);
    const t = nettoyer(String(j?.choices?.[0]?.message?.content || ""));
    if (t.length < 20) return { texte: gabarit, par: "gabarit (reponse vide)" };
    return { texte: t, par: "deepseek" };
  } catch (_e) {
    return { texte: gabarit, par: "gabarit (erreur)" };
  }
}

async function utilisateur(admin: any, req: Request) {
  const h = req.headers.get("Authorization") || req.headers.get("authorization") || "";
  const token = h.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const rep = (o: unknown, code = 200) =>
    new Response(JSON.stringify(o), { status: code, headers: { ...CORS, "content-type": "application/json" } });

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } });

  try {
    const c = await req.json().catch(() => ({}));
    const risqueId = Number(c.risque_id || 0);
    if (!risqueId) return rep({ success: false, erreur: "risque_id requis" }, 400);

    const user = await utilisateur(admin, req);
    if (!user) return rep({ success: false, erreur: "connexion requise" }, 401);
    const { data: prof, error: ep } = await admin.from("profiles")
      .select("role").eq("id", user.id).maybeSingle();
    if (ep) throw ep;
    if (String(prof?.role || "").toLowerCase() !== "admin") {
      return rep({ success: false, erreur: "reserve a l'administration" }, 403);
    }

    const { data: r, error: er } = await admin.from("personnes_risque")
      .select("id, nom, cause, statut")
      .eq("id", risqueId).maybeSingle();
    if (er) throw er;
    if (!r) return rep({ success: false, erreur: "publication introuvable" }, 404);
    if (String(r.statut) !== "confirme") {
      return rep({ success: false, erreur: "publication non confirmee" }, 409);
    }

    const redige = await rediger(admin, String(r.nom || ""), String(r.cause || ""));
    const { error: eu } = await admin.from("personnes_risque")
      .update({ raison_publique: redige.texte }).eq("id", risqueId);
    if (eu) throw eu;
    return rep({ success: true, risque_id: risqueId, raison: redige.texte, par: redige.par });
  } catch (e) {
    return rep({ success: false, erreur: String((e as Error)?.message || e) }, 500);
  }
});
