import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// risque-commentaire — reecriture LIA des commentaires publics (19/12/2026).
// Appelee par un utilisateur connecte depuis la fiche de signalement.
// Le commentaire n'est JAMAIS enregistre brut : LIA le reformule en francais
// correct et neutre (sans insulte, menace, qualification penale ni donnees
// personnelles), ou le refuse (REFUSER). En cas d'indisponibilite de LIA, le
// commentaire est refuse proprement plutot que publie sans controle.
// L'insertion se fait en service_role : l'ancienne RPC directe est revoquee.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CONSIGNE = [
  "Tu es l'équipe ColisConnect (plateforme d'envoi de colis). Tu réécris le commentaire",
  "d'un membre publié sous une fiche de signalement de litige non résolu.",
  "Règles obligatoires : français correct avec accents et ponctuation, ton respectueux et",
  "neutre, vouvoiement, 1 à 3 phrases, 400 caractères maximum.",
  "Conserve le sens et les faits importants écrits par le membre (date, montant, objet,",
  "absence de réponse ou de remboursement) sans en ajouter et sans recopier ses fautes.",
  "N'ajoute AUCUN fait ni détail. Ne mets aucun nom de personne, adresse, e-mail, téléphone,",
  "lien, emoji, titre ni liste.",
  "Ne qualifie JAMAIS les faits : interdits absolus : vol, volé, voleur, escroc, escroquerie,",
  "arnaque, arnaqueur, fraude, fraudeur, menteur, coupable, criminel, délit, infraction,",
  "prison, représailles, fichage, bandit, voyou.",
  "Refuse (réponds exactement REFUSER) si le commentaire est une insulte, une menace, du",
  "harcèlement, du spam, de la publicité, une accusation pénale directe, des données",
  "personnelles, ou s'il ne contient aucun contenu utile au signalement.",
  "Réponds uniquement par le commentaire réécrit, ou exactement REFUSER.",
].join(" ");

const TERMES_INTERDITS = /\b(?:vol(?:é|e|er|eur|euse|és|ées|eurs|euses)?|escroc(?:querie|s)?|arnaq(?:ue|uer|eur|euse|ues|eurs|euses)?|fraud(?:e|eur|euse|es|eurs|euses)?|menteur|menteuse|menteurs|menteuses|coupable|coupables|criminel(?:le)?|criminels?|d[ée]lit|d[ée]lits|infraction|infractions|prison|emprisonnement|repr[ée]sailles|fich(?:é|e|age)|bandit|voyou|innocence|connard|con|salaud|salope|pute|merde|encul[ée]|fils de pute)\b/i;
const RE_EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const RE_TELEPHONE = /\+?\d[\d\s.\-]{7,}\d/;
const RE_URL = /(?:https?:\/\/|www\.)\S+/i;

function nettoyer(texte: string) {
  let t = String(texte || "").replace(/\s+/g, " ").trim();
  t = t.replace(/^["'«»“”\s]+/, "").replace(/["'«»“”\s]+$/, "").trim();
  if (t.length > 400) {
    let coupe = t.slice(0, 397);
    const espace = coupe.lastIndexOf(" ");
    if (espace > 200) coupe = coupe.slice(0, espace);
    t = coupe.replace(/[,;:.\s]+$/, "") + "…";
  }
  return t;
}

function estSur(texte: string) {
  const t = String(texte || "").trim();
  if (t.length < 3) return false;
  if (TERMES_INTERDITS.test(t)) return false;
  if (RE_EMAIL.test(t) || RE_TELEPHONE.test(t) || RE_URL.test(t)) return false;
  return true;
}

async function reecrire(admin: any, texte: string) {
  const { data: conf } = await admin.from("config_ia").select("*").eq("actif", true).maybeSingle();
  if (!conf?.cle) return { texte: "", par: "gabarit", refuse: true };
  try {
    const r = await fetch(conf.api_url || "https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${conf.cle}` },
      body: JSON.stringify({
        model: conf.modele || "deepseek-chat",
        temperature: 0.2,
        max_tokens: 240,
        messages: [
          { role: "system", content: CONSIGNE },
          { role: "user", content: `COMMENTAIRE brut du membre (fautes comprises) :\n${texte}` },
        ],
      }),
    });
    const brut = await r.text();
    if (!r.ok) return { texte: "", par: "gabarit (modele indisponible)", refuse: true };
    const j = JSON.parse(brut);
    const t = nettoyer(String(j?.choices?.[0]?.message?.content || ""));
    if (!t || /^REFUSER$/i.test(t) || !estSur(t)) {
      return { texte: "", par: "refus", refuse: true };
    }
    return { texte: t, par: "deepseek", refuse: false };
  } catch (_e) {
    return { texte: "", par: "gabarit (erreur)", refuse: true };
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
    const texte = String(c.texte || "").trim();
    if (!risqueId) return rep({ success: false, erreur: "risque_id requis" }, 400);
    if (!texte) return rep({ success: false, erreur: "Écrivez un commentaire." }, 200);
    if (texte.length > 400) {
      return rep({ success: false, erreur: "Commentaire trop long (400 caractères maximum)." }, 200);
    }

    const user = await utilisateur(admin, req);
    if (!user) return rep({ success: false, erreur: "connexion requise" }, 401);

    const { data: risque, error: er } = await admin.from("personnes_risque")
      .select("id, statut").eq("id", risqueId).maybeSingle();
    if (er) throw er;
    if (!risque || String(risque.statut) !== "confirme") {
      return rep({ success: false, erreur: "signalement introuvable ou non publié" }, 200);
    }

    const redige = await reecrire(admin, texte);
    if (redige.refuse) {
      return rep({
        success: false,
        erreur: "Ce commentaire ne peut pas être publié. Merci d'écrire un message respectueux, factuel et sans insulte.",
      }, 200);
    }

    const { data: insere, error: ei } = await admin.from("risque_commentaires")
      .insert({ risque_id: risqueId, user_id: user.id, texte: redige.texte })
      .select("id, created_at").maybeSingle();
    if (ei) throw ei;

    const { data: prof } = await admin.from("profiles")
      .select("full_name").eq("id", user.id).maybeSingle();
    const nom = String(prof?.full_name || "").trim() || "Membre ColisConnect";
    return rep({
      success: true,
      id: insere?.id || null,
      nom,
      texte: redige.texte,
      created_at: insere?.created_at || new Date().toISOString(),
      nb_likes: 0,
      aime: false,
      par: redige.par,
    });
  } catch (e) {
    return rep({ success: false, erreur: String((e as Error)?.message || e) }, 500);
  }
});
