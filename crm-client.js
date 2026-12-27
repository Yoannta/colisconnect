/* ============================================================
   CRM cargo — page client publique (21/12/2026)
   Ouvre le lien copie par le cargo (crm-client.html?c=<uuid>) et
   affiche ses services avec la meme carte que la page de gestion
   (crm-carte.js), sans les boutons Modifier / Supprimer.
   Lecture via la RPC publique cc_crm_services_public (nom public +
   services seulement, jamais email ni telephone).
   ============================================================ */
(function () {
    "use strict";

    var $ = function (id) { return document.getElementById(id); };

    function afficherErreur(message) {
        var intro = $("crm-client-intro");
        if (intro) intro.textContent = message;
        var carte = $("crm-client-card");
        if (carte) carte.hidden = true;
    }

    async function charger() {
        var params = new URLSearchParams(window.location.search);
        var cargo = String(params.get("c") || "").trim();
        if (!cargo) { afficherErreur("Lien client introuvable."); return; }
        if (!window.ccSupabase) { afficherErreur("Impossible de charger les services."); return; }
        if (!window.CCCRarte) { afficherErreur("Impossible de charger les services."); return; }

        try {
            var rep = await window.ccSupabase.rpc("cc_crm_services_public", { p_cargo: cargo });
            if (rep.error) throw rep.error;
            var data = rep.data;
            if (Array.isArray(data)) data = data[0];
            if (!data || !data.cargo_id) { afficherErreur("Lien client introuvable."); return; }

            var nom = String(data.cargo_nom || "Cargo ColisConnect").trim() || "Cargo ColisConnect";
            var intro = $("crm-client-intro");
            if (intro) intro.textContent = "Services proposés par " + nom + ".";
            document.title = "Services de " + nom + " — ColisConnect";

            var services = Array.isArray(data.services) ? data.services : [];
            var carte = $("crm-client-card");
            var liste = $("crm-client-list");
            var vide = $("crm-client-empty");
            if (carte) carte.hidden = false;
            if (!services.length) {
                if (liste) { liste.hidden = true; liste.textContent = ""; }
                if (vide) vide.hidden = false;
                return;
            }
            if (vide) vide.hidden = true;
            if (liste) {
                liste.hidden = false;
                liste.textContent = "";
                services.forEach(function (s) {
                    liste.appendChild(window.CCCRarte.creer(s, {}));
                });
            }
        } catch (e) {
            console.error("[CRM client] chargement impossible :", e);
            afficherErreur("Impossible de charger les services.");
        }
    }

    // Retour : meme comportement que sur la page CRM de gestion
    // (crm.js) — l'historique s'il existe, sinon le tableau de bord.
    var retour = $("crm-client-back");
    if (retour) {
        retour.addEventListener("click", function () {
            if (window.history.length > 1) window.history.back();
            else window.location.href = "dashboard.html";
        });
    }

    charger();
})();
