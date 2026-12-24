import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

// reformuler-requete — redige le premier message d'un client interesse par un
// service du profil cargo (24/12/2026).
// Le client a ecrit ce qu'il veut envoyer et (optionnellement) un poids ;
// l'assistante LIA reformule sa demande en un message clair pour le cargo :
// « Sur votre service « Express » pour le trajet France -> Cote d'Ivoire,
//   ce client veut envoyer : ... Environ 5 kg. »
// Le message ne contient JAMAIS de coordonnees ni d'emoji, et si le poids est
// inconnu (« Je ne sais pas »), aucune mention de poids n'est ajoutee.
// Repli fidele (gabarit) si le modele est indisponible ou repond mal.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MAX_TEXTE_CLIENT = 600;
const MAX_SORTIE = 420;

const CONSIGNE = [
  "Tu es LIA, l'assistante de ColisConnect (plateforme d'envoi de colis).",
  "Un client interesse a rempli un formulaire pour contacter un cargo au sujet d'un service.",
  "Redige SON message au cargo, en francais correct, ton poli et naturel, 1 a 3 phrases courtes.",
  "Commence exactement par : « Sur votre service « {NOM DU SERVICE} » pour le trajet {DEPART} -> {ARRIVEE}, ce client veut envoyer : » puis reformule sa demande.",
  "Reformule fidèlement ce que le client a ecrit, SANS AJOUTER AUCUN fait, prix, delai ou detail qu'il n'a pas donne.",
  "Ne recopie pas ses fautes de frappe.",
  "Si un poids est fourni, termine par une phrase « Environ N kg. ». S'il n'y a PAS de poids, n'ecris AUCUNE mention de poids ni de kilogrammes.",
  "Interdits absolus : telephone, e-mail, lien, reseau social, nom de personne, emoji, liste, titre, guillemets superflus.",
  "Reponds uniquement par le texte du message, sans commentaire.",
].join(" ");

const RE_EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const RE_TELEPHONE = /\+?\d[\d\s.\-]{7,}\d/;
const RE_LIEN = /\b(?:https?:\/\/|www\.|wa\.me|t\.me|instagram|facebook|snapchat|tiktok|whatsapp)\b/i;
const RE_EMOJI = /\p{Extended_Pictographic}/u;
const RE_QUALIF = /\b(?:vol(?:é|e|er|eur)?|escroc|arnaque|fraude|menteur|voleur)\b/i;

function nettoyer(texte: string, max: number) {
  let t = String(texte || "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
  t = t.replace(/^["'«»“”\s]+/, "").replace(/["'«»“”\s]+$/, "").trim();
  if (t.length > max) {
    let coupe = t.slice(0, max - 1);
    const espace = coupe.lastIndexOf(" ");
    if (espace > max * 0.55) coupe = coupe.slice(0, espace);
    t = coupe.replace(/[,;:.\s]+$/, "") + "…";
  }
  return t;
}

function poidsLisible(kilos: unknown) {
  const n = Number(kilos);
  if (!Number.isFinite(n) || n <= 0) return "";
  return String(Math.round(n * 100) / 100).replace(".", ",");
}

function gabarit(service: any, texte: string, kilos: unknown) {
  const nom = nettoyer(service?.nom || "", 60) || "sans nom";
  const depart = nettoyer(service?.depart_pays || "", 60) || "départ";
  const arrivee = nettoyer(service?.arrivee_pays || "", 60) || "arrivée";
  const demande = nettoyer(texte, 300);
  const poids = poidsLisible(kilos);
  return `Sur votre service « ${nom} » pour le trajet ${depart} → ${arrivee}, ce client veut envoyer : ${demande}.${poids ? ` Environ ${poids} kg.` : ""}`;
}

function estSur(texte: string) {
  const t = String(texte || "").trim();
  if (t.length < 20 || t.length > MAX_SORTIE) return false;
  if (RE_EMAIL.test(t) || RE_TELEPHONE.test(t) || RE_LIEN.test(t)) return false;
  if (RE_EMOJI.test(t) || RE_QUALIF.test(t)) return false;
  return true;
}

async function rediger(admin: any, service: any, texte: string, kilos: unknown) {
  const repli = gabarit(service, texte, kilos);
  const { data: conf } = await admin.from("config_ia").select("*").eq("actif", true).maybeSingle();
  if (!conf?.cle) return { text: repli, par: "gabarit" };
  const nom = nettoyer(service?.nom || "", 60) || "sans nom";
  const depart = nettoyer(service?.depart_pays || "", 60) || "départ";
  const arrivee = nettoyer(service?.arrivee_pays || "", 60) || "arrivée";
  const poids = poidsLisible(kilos);
  try {
    const r = await fetch(conf.api_url || "https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${conf.cle}` },
      body: JSON.stringify({
        model: conf.modele || "deepseek-chat",
        temperature: 0.2,
        max_tokens: 220,
        messages: [
          { role: "system", content: CONSIGNE },
          {
            role: "user",
            content:
              `SERVICE : nom = « ${nom} », trajet = ${depart} → ${arrivee}.\n` +
              `POIDS fourni par le client : ${poids ? `${poids} kg` : "NON PRÉCISÉ (ne mentionne aucun poids)"}.\n` +
              `DEMANDE brute écrite par le client (à reformuler sans recopier les fautes) :\n${texte}`,
          },
        ],
      }),
    });
    if (!r.ok) return { text: repli, par: "gabarit (modele indisponible)" };
    const j = await r.json();
    let t = nettoyer(String(j?.choices?.[0]?.message?.content || ""), MAX_SORTIE);
    // Si le modele oublie le cadre attendu, on garde la version gabarit (fidele).
    if (!/^Sur votre service/i.test(t)) return { text: repli, par: "gabarit (cadre non respecte)" };
    // Le poids inconnu ne doit jamais apparaitre ; le poids connu doit y etre.
    if (!poids && /\b(?:kg|kilos?|kilogrammes?)\b/i.test(t)) return { text: repli, par: "gabarit (poids invente)" };
    if (!estSur(t)) return { text: repli, par: "gabarit (reponse non conforme)" };
    return { text: t, par: "deepseek" };
  } catch (_e) {
    return { text: repli, par: "gabarit (erreur)" };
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

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  try {
    const user = await utilisateur(admin, req);
    if (!user) return rep({ success: false, erreur: "connexion requise" }, 401);

    const c = await req.json().catch(() => ({}));
    const texte = String(c?.texte || "").trim();
    if (!texte) return rep({ success: false, erreur: "texte requis" }, 400);
    if (texte.length > MAX_TEXTE_CLIENT) return rep({ success: false, erreur: "texte trop long" }, 400);
    const service = c?.service && typeof c.service === "object" ? c.service : null;
    if (!service) return rep({ success: false, erreur: "service requis" }, 400);
    const kilos = c?.kilos === null || c?.kilos === undefined || c?.kilos === "" ? null : Number(c.kilos);
    const poidsValide = kilos !== null && Number.isFinite(kilos) && kilos > 0 ? kilos : null;

    const redaction = await rediger(admin, service, texte, poidsValide);
    return rep({ success: true, text: redaction.text, par: redaction.par });
  } catch (e) {
    return rep({ success: false, erreur: String((e as Error)?.message || e) }, 500);
  }
});
