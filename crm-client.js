/* ============================================================
   CRM cargo — page client publique (20/12/2026)
   Ouvre le lien copie par le cargo (crm-client.html?c=<uuid>) et
   affiche ses services en vrac. Aucune action client pour l'instant :
   la consultation/le parcours client seront integres plus tard.
   Lecture via la RPC publique cc_crm_services_public (nom public +
   services seulement, jamais email ni telephone).
   ============================================================ */
(function () {
    "use strict";

    var $ = function (id) { return document.getElementById(id); };

    function esc(valeur) {
        return String(valeur == null ? "" : valeur)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }

    function symboleDevise(code) {
        var c = String(code || "CAD").toUpperCase();
        if (window.CCDevise && typeof window.CCDevise.symbol === "function") return window.CCDevise.symbol(c);
        if (window.CCCommon && typeof window.CCCommon.currencySymbol === "function") return window.CCCommon.currencySymbol(c);
        return c;
    }

    function textePrix(s) {
        if (s.prix === null || s.prix === undefined || s.prix === "") return "Prix non renseigné";
        var n = Number(s.prix);
        var montant = Number.isFinite(n) ? String(n).replace(".", ",") : String(s.prix);
        var unite = s.unite_prix === "CBM" ? " / CBM" : " / kg";
        return montant + " " + symboleDevise(s.devise) + unite;
    }

    function texteDuree(s) {
        if (s.duree_jours === null || s.duree_jours === undefined || s.duree_jours === "") return "Durée non renseignée";
        return Number(s.duree_jours) + (Number(s.duree_jours) > 1 ? " jours" : " jour");
    }

    function htmlService(s) {
        var etapes = [s.depart_pays || "Départ"];
        var escales = Array.isArray(s.escales) ? s.escales : [];
        escales.forEach(function (e) { if (e && e.nom) etapes.push(e.nom); });
        etapes.push(s.arrivee_pays || "Arrivée");
        var transport = s.transport === "bateau" ? "Bateau" : "Avion";
        return '<article class="crm-service-item">' +
            '<div class="crm-service-name">' + esc(s.nom || "Service sans nom") + '</div>' +
            '<div class="crm-service-meta"><strong>' + esc(transport) + '</strong> · ' + esc(texteDuree(s)) + '</div>' +
            '<div class="crm-service-meta">' + esc(etapes.join(" → ")) + '</div>' +
            '<div class="crm-service-meta">' + esc(textePrix(s)) + '</div>' +
            '</article>';
    }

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
                if (liste) { liste.hidden = true; liste.innerHTML = ""; }
                if (vide) vide.hidden = false;
                return;
            }
            if (vide) vide.hidden = true;
            if (liste) {
                liste.hidden = false;
                liste.innerHTML = services.map(htmlService).join("");
            }
        } catch (e) {
            console.error("[CRM client] chargement impossible :", e);
            afficherErreur("Impossible de charger les services.");
        }
    }

    charger();
})();
