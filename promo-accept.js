/* ─────────────────────────────────────────────────────────────────────────
   PROMO « offre sur le point d'expirer » — acceptation de la remise -30 %
   ─────────────────────────────────────────────────────────────────────────
   Lien envoyé au transporteur : dashboard.html?promo=<offer_id>

   RÈGLES (à ne pas casser — voir PLAN_RELANCE_EXPIRATION.md) :
     * Le prix initial n'est JAMAIS écrasé : on écrit `price_promo_per_kg` à côté.
     * Une seule remise par offre (table `offer_promotions`, contrainte unique).
     * Après acceptation, on appelle `cc_diffuse_promo`, qui notifie les clients
       dont le trajet phare correspond au corridor. Rien n'est dupliqué : la
       fonction s'appuie sur `route_preferences` et sur la clé unique
       (utilisateur, offre, type) déjà en place.
     * Aucun jeton dans le lien : la sécurité de la base ne laisse modifier que
       ses propres offres, un lien partagé ne donne donc rien à un tiers.

   Si l'utilisateur n'est pas connecté, l'offre est mémorisée (localStorage) et
   la fenêtre s'ouvrira à sa prochaine visite du tableau de bord.
   ───────────────────────────────────────────────────────────────────────── */
(function () {
    "use strict";

    var CLE = "cc_promo_pending";
    // Attente de la session. Le lien ouvre dashboard.html, ou l'on se connecte dans une
    // FENETRE (le formulaire ne recharge pas la page) : l'ancien plafond de 20 s expirait
    // pendant la saisie du mot de passe, et la fenetre de remise ne s'ouvrait jamais.
    // 30 min d'attente, un controle par seconde : cout negligeable, plus de faux abandon.
    var TENTATIVES = 1800;    // 1800 x 1 s = 30 min d'attente de la session
    var INTERVALLE = 1000;
    var idDepuisUrl = null;

    try {
        var params = new URLSearchParams(window.location.search);
        idDepuisUrl = params.get("promo");
    } catch (e) { idDepuisUrl = null; }

    if (idDepuisUrl) {
        try { localStorage.setItem(CLE, String(idDepuisUrl)); } catch (e) { /* stockage indisponible */ }
    }

    function offreId() {
        try { return localStorage.getItem(CLE); } catch (e) { return idDepuisUrl; }
    }

    function oublier() {
        try { localStorage.removeItem(CLE); } catch (e) { /* rien */ }
        if (idDepuisUrl && window.history && window.history.replaceState) {
            try {
                var url = new URL(window.location.href);
                url.searchParams.delete("promo");
                window.history.replaceState({}, "", url.toString());
            } catch (e) { /* rien */ }
        }
    }

    // Les cartes d'offre (offer-card.js) convertissent le prix dans la devise choisie par
    // l'utilisateur ; la fenetre de remise doit afficher la meme chose, sinon deux montants
    // differents pour un meme prix. Sans devise, formatAmount renvoyait un montant nu (8 000).
    function euros(valeur, devise) {
        var n = Number(valeur);
        if (!isFinite(n)) return "—";
        try {
            if (window.CCCommon && typeof window.CCCommon.formatAmount === "function") {
                var base = devise || "EUR";
                var cible = (window.CCCommon.state && window.CCCommon.state.userCurrency) || base;
                var montant = (typeof window.CCCommon.convertCurrency === "function")
                    ? window.CCCommon.convertCurrency(n, base, cible) : n;
                return window.CCCommon.formatAmount(montant, cible);
            }
        } catch (e) { /* repli */ }
        return n.toLocaleString("fr-FR");
    }

    function dateCourte(valeur) {
        if (!valeur) return "—";
        var d = new Date(String(valeur).slice(0, 10) + "T00:00:00");
        if (isNaN(d.getTime())) return String(valeur);
        return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" });
    }

    function joursRestants(valeur) {
        if (!valeur) return null;
        var d = new Date(String(valeur).slice(0, 10) + "T00:00:00");
        if (isNaN(d.getTime())) return null;
        var auj = new Date();
        auj.setHours(0, 0, 0, 0);
        return Math.round((d - auj) / 86400000);
    }

    function afficher(offre, action) {
        var prix = Number(offre.price_per_kg);
        var promo = Math.round(prix * 0.7);
        var jours = joursRestants(offre.departure_date);
        var voile = document.createElement("div");
        voile.setAttribute("role", "dialog");
        voile.setAttribute("aria-modal", "true");
        voile.setAttribute("aria-label", "Accepter la remise sur votre offre");
        voile.style.cssText = "position:fixed;inset:0;background:rgba(6,10,16,.72);display:flex;align-items:center;justify-content:center;z-index:9999;padding:20px;";
        var carte = document.createElement("div");
        carte.style.cssText = "background:var(--cc-surface,#111a26);color:var(--cc-text,#eaf2fb);border-radius:16px;padding:22px;max-width:460px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.5);";
        carte.innerHTML = [
            '<h2 style="margin:0 0 6px;font-size:1.1rem;">Votre offre expire bientôt</h2>',
            '<p style="margin:0 0 14px;opacity:.8;font-size:.93rem;">',
            (jours !== null ? "Départ dans " + jours + " jour" + (jours > 1 ? "s" : "") + " · " : "") +
            String(offre.available_kg || 0) + " kg encore disponibles · " + dateCourte(offre.departure_date),
            "</p>",
            '<div style="background:rgba(232,163,23,.12);border:1px solid rgba(232,163,23,.35);border-radius:12px;padding:14px;margin:0 0 16px;">',
            '<div style="font-size:.85rem;opacity:.75;margin-bottom:6px;">Votre prix</div>',
            '<div><span style="text-decoration:line-through;opacity:.6;">' + euros(prix, offre.base_currency) + '</span> ',
            '<strong style="font-size:1.25rem;color:#E8A317;">' + euros(promo, offre.base_currency) + '</strong>',
            '<span style="opacity:.75;"> / kg</span> <span class="cc-day-badge">-30 %</span></div>',
            "</div>",
            '<p style="margin:0 0 16px;line-height:1.45;font-size:.93rem;">',
            "En acceptant, nous diffusons votre offre aux personnes habituées à ce trajet.",
            "</p>",
            '<div style="display:flex;gap:10px;flex-direction:column;">',
            '<button type="button" class="cc-btn cc-btn-primary" data-action="accepter">Accepter la remise de 30 %</button>',
            '<button type="button" class="cc-btn" data-action="refuser">Non merci, garder mon prix</button>',
            "</div>"
        ].join("");
        var fermer = function () { voile.remove(); };
        carte.addEventListener("click", function (e) {
            var b = e.target.closest("button[data-action]");
            if (!b) return;
            var choix = b.getAttribute("data-action");
            fermer();
            action(choix === "accepter", prix, promo);
        });
        voile.appendChild(carte);
        document.body.appendChild(voile);
        carte.querySelector("button[data-action]").focus();
    }

    function message(texte) {
        if (window.CCCommon && typeof window.CCCommon.showToast === "function") {
            window.CCCommon.showToast(texte, "success");
            return;
        }
        var d = document.createElement("div");
        d.textContent = texte;
        d.style.cssText = "position:fixed;left:50%;bottom:28px;transform:translateX(-50%);background:#111a26;color:#eaf2fb;padding:12px 18px;border-radius:10px;z-index:10000;box-shadow:0 10px 30px rgba(0,0,0,.4);";
        document.body.appendChild(d);
        setTimeout(function () { d.remove(); }, 6000);
    }

    async function traiter(db, user) {
        var id = offreId();
        if (!id || !db || !user) return;
        var res = await db.from("offers").select("*").eq("id", id).single();
        if (res.error || !res.data) { oublier(); return; }
        var offre = res.data;
        if (String(offre.user_id) !== String(user.id)) { oublier(); return; }
        if (offre.price_promo_per_kg) { oublier(); return; }

        afficher(offre, async function (accepte, prix, promo) {
            if (!accepte) { oublier(); return; }
            var maj = await db.from("offers").update({
                price_promo_per_kg: promo,
                promo_percent: 30,
                promo_created_at: new Date().toISOString(),
                promo_source: "relance_j5"
            }).eq("id", id).eq("user_id", user.id).select("id");
            if (maj.error) { message("La remise n'a pas pu être enregistrée. Réessayez."); return; }
            await db.from("offer_promotions").insert({
                offer_id: Number(id), user_id: user.id,
                price_before: prix, price_after: promo, percent: 30
            });
            var diffusion = await db.rpc("cc_diffuse_promo", { p_offer_id: Number(id) });
            var n = (!diffusion.error && typeof diffusion.data === "number") ? diffusion.data : null;
            message(n ? "Remise acceptée. Offre diffusée à " + n + " client" + (n > 1 ? "s" : "") + " de ce trajet."
                      : "Remise acceptée. Votre offre est mise à jour.");
            oublier();
        });
    }

    var essais = 0;
    var timer = setInterval(function () {
        essais += 1;
        var db = window.ccSupabase;
        var user = window.CCCommon && window.CCCommon.state && window.CCCommon.state.user;
        if (db && user && user.id) {
            clearInterval(timer);
            traiter(db, user);
        } else if (essais >= TENTATIVES) {
            clearInterval(timer);      // pas connecté : l'offre reste mémorisée pour plus tard
        }
    }, INTERVALLE);
})();
