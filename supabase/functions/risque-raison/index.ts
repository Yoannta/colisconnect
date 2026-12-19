import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// risque-raison — redige la raison PUBLIQUE d'un signalement (19/12/2026).
// Appelee par l'admin au moment de « Confirmer le signalement » : les faits
// bruts ecrits par le client sont reformules par LIA en 1-2 phrases neutres,
// sans qualification penale et sans ajouter de fait, puis stockes dans
// personnes_risque.raison_publique. La carte publique n'affiche QUE ce texte
// (ou un repli neutre fixe), jamais la cause brute.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CONSIGNE = [
  "Tu es l'équipe ColisConnect (plateforme d'envoi de colis). Tu rédiges les faits signalés,",
  "affichés publiquement sur la fiche d'un signalement de litige non résolu.",
  "Règles obligatoires : français correct avec accents et ponctuation, ton neutre et factuel,",
  "à la troisième personne, une seule voix, 1 à 2 phrases courtes (220 caractères maximum).",
  "Reformule les faits bruts écrits par le client. Conserve les faits importants qu'il a",
  "écrits (objet, date, montant, nombre de relances, absence de livraison, de remboursement",
  "ou de réponse) mais N'AJOUTE AUCUN fait ni détail supplémentaire.",
  "Ne recopie pas ses fautes. N'insulte pas la personne et ne mets jamais son nom, son",
  "adresse, son e-mail, son téléphone, de lien, de titre, de liste ni d'emoji.",
  "Ne qualifie JAMAIS les faits : interdits absolus : vol, volé, voleur, escroc, escroquerie,",
  "arnaque, arnaqueur, fraude, fraudeur, menteur, coupable, criminel, délit, infraction,",
  "prison, représailles, fichage. Si le client emploie un terme accusatoire, décris uniquement",
  "le fait concret sans le qualifier (par exemple : « le client indique que son colis ne lui",
  "a pas été remis et qu'il n'a plus de réponse »).",
  "Si tu ne peux pas reformuler sans accusation, réponds : « Un signalement concernant un",
  "litige non résolu a été enregistré. »",
  "Réponds uniquement par le texte des faits signalés.",
].join(" ");

const TERMES_INTERDITS = /\b(?:vol(?:é|e|er|eur|euse|és|ées|eurs|euses)?|escroc(?:querie|s)?|arnaq(?:ue|uer|eur|euse|ues|eurs|euses)?|fraud(?:e|eur|euse|es|eurs|euses)?|menteur|menteuse|menteurs|menteuses|coupable|coupables|criminel(?:le)?|criminels?|d[ée]lit|d[ée]lits|infraction|infractions|prison|emprisonnement|repr[ée]sailles|fich(?:é|e|age)|bandit|voyou|innocence)\b/i;
const RE_EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const RE_TELEPHONE = /\+?\d[\d\s.\-]{7,}\d/;

function texteNeutre() {
  return "Un signalement concernant un litige non résolu a été enregistré.";
}

function nettoyer(texte: string) {
  let t = String(texte || "").replace(/\s+/g, " ").trim();
  t = t.replace(/^["'«»“”\s]+/, "").replace(/["'«»“”\s]+$/, "").trim();
  if (t.length > 220) {
    let coupe = t.slice(0, 217);
    const espace = coupe.lastIndexOf(" ");
    if (espace > 120) coupe = coupe.slice(0, espace);
    t = coupe.replace(/[,;:.\s]+$/, "") + "…";
  }
  return t;
}

function estSur(texte: string) {
  const t = String(texte || "").trim();
  if (t.length < 20) return false;
  if (TERMES_INTERDITS.test(t)) return false;
  if (RE_EMAIL.test(t) || RE_TELEPHONE.test(t)) return false;
  return true;
}

async function rediger(admin: any, cause: string) {
  const repli = texteNeutre();
  const { data: conf } = await admin.from("config_ia").select("*").eq("actif", true).maybeSingle();
  if (!conf?.cle) return { texte: repli, par: "gabarit" };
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
              `FAITS bruts écrits par le déclarant (fautes comprises, à reformuler sans les recopier) :\n${cause || ""}` },
        ],
      }),
    });
    const brut = await r.text();
    if (!r.ok) return { texte: repli, par: "gabarit (modele indisponible)" };
    const j = JSON.parse(brut);
    const t = nettoyer(String(j?.choices?.[0]?.message?.content || ""));
    if (!estSur(t)) return { texte: repli, par: "gabarit (reponse non conforme)" };
    return { texte: t, par: "deepseek" };
  } catch (_e) {
    return { texte: repli, par: "gabarit (erreur)" };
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
      .select("id, cause, statut")
      .eq("id", risqueId).maybeSingle();
    if (er) throw er;
    if (!r) return rep({ success: false, erreur: "signalement introuvable" }, 404);
    if (String(r.statut) !== "confirme") {
      return rep({ success: false, erreur: "signalement non confirme" }, 409);
    }

    const redige = await rediger(admin, String(r.cause || ""));
    const { error: eu } = await admin.from("personnes_risque")
      .update({ raison_publique: redige.texte }).eq("id", risqueId);
    if (eu) throw eu;
    return rep({ success: true, risque_id: risqueId, raison: redige.texte, par: redige.par });
  } catch (e) {
    return rep({ success: false, erreur: String((e as Error)?.message || e) }, 500);
  }
});
