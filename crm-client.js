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
            chargerFaq(cargo);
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
                tableauServices = services;
                services.forEach(function (s) {
                    // Meme carte que « Ses services » sur le profil : on ne passe PAS
                    // cargoHref, donc seul « Je suis interesse » est pose (pleine largeur).
                    liste.appendChild(window.CCCRarte.creer(s, {
                        onContact: function (service) { ouvrirInteret(service); },
                        contactDisabled: false
                    }));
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

    // ── « Je suis interesse » : meme requete que depuis le profil cargo
    // (objet + kilos, LIA reformule, fil de chat reutilise ou cree).
    // Le code est le pendant de profil-voyageur.js (instantaneService,
    // texteRequeteRepli, texteRequeteReformule, envoyerInteret).
    var tableauServices = [];
    var serviceInteret = null;
    var kilosInconnu = false;
    var envoiEnCours = false;
    // Unite demandee : l'avion se compte en kilos, le bateau en cbm (meme regle
    // que le CRM : unite_prix « kilo » pour l'avion, « CBM » pour le bateau).
    var uniteInteret = "kg";

    function $sb() { return window.ccSupabase; }

    function instantaneService(s) {
        var copie = function (v) {
            try { return JSON.parse(JSON.stringify(v == null ? [] : v)); } catch (e) { return []; }
        };
        return {
            id: s.id,
            nom: s.nom || "",
            transport: s.transport === "bateau" ? "bateau" : "avion",
            duree_jours: s.duree_jours != null ? s.duree_jours : null,
            depart_pays: s.depart_pays || "",
            escales: copie(s.escales),
            arrivee_pays: s.arrivee_pays || "",
            prix: s.prix != null ? s.prix : null,
            devise: s.devise || "",
            unite_prix: s.unite_prix || "kilo",
            colis_refuses: copie(s.colis_refuses),
            special_prices: copie(s.special_prices),
            prochain_depart: s.prochain_depart || null
        };
    }

    function texteRequeteRepli(service, texte, kilos) {
        var nom = String(service.nom || "sans nom").trim();
        var depart = String(service.depart_pays || "départ").trim();
        var arrivee = String(service.arrivee_pays || "arrivée").trim();
        var demande = String(texte || "").replace(/\s+/g, " ").trim().replace(/[.\s]+$/, "");
        var poids = (kilos !== null && kilos > 0)
            ? " Environ " + String(kilos).replace(".", ",") + (uniteInteret === "cbm" ? " cbm." : " kg.") : "";
        return "Sur votre service « " + nom + " » pour le trajet " + depart + " → " + arrivee +
            ", ce client veut envoyer : " + demande + "." + poids;
    }

    async function texteRequeteReformule(service, texte, kilos) {
        var repli = texteRequeteRepli(service, texte, kilos);
        try {
            var sb = $sb();
            if (!sb || !sb.functions || typeof sb.functions.invoke !== "function") return repli;
            var res = await sb.functions.invoke("reformuler-requete", {
                body: { service: instantaneService(service), texte: texte, kilos: kilos }
            });
            if (res && !res.error && res.data && typeof res.data.text === "string" && res.data.text.trim()) {
                return res.data.text.trim();
            }
        } catch (e) { console.warn("Reformulation IA indisponible :", e); }
        return repli;
    }

    function erreurInteret(message) {
        var zone = $("interet-erreur");
        if (!zone) return;
        zone.textContent = message || "";
        zone.hidden = !message;
    }

    function majSaisPas() {
        var bouton = $("interet-sais-pas");
        var kilos = $("interet-kilos");
        if (!bouton) return;
        bouton.setAttribute("aria-pressed", kilosInconnu ? "true" : "false");
        bouton.classList.toggle("active", kilosInconnu);
        if (kilos) kilos.disabled = kilosInconnu;
    }

    function ouvrirInteret(service) {
        var modale = $("interet-modal");
        if (!modale) return;
        var connecte = window.CCCommon && window.CCCommon.state && window.CCCommon.state.user;
        if (!connecte) { window.location.href = "auth.html"; return; }
        serviceInteret = service || null;
        kilosInconnu = false;
        envoiEnCours = false;
        uniteInteret = (service && service.transport === "bateau") ? "cbm" : "kg";
        var libelleKilos = $("interet-kilos-label");
        if (libelleKilos) {
            libelleKilos.textContent = uniteInteret === "cbm"
                ? "Environ combien de cbm ?"
                : "Environ combien de kilos ?";
        }
        var champKilos = $("interet-kilos");
        if (champKilos) champKilos.setAttribute("placeholder", uniteInteret === "cbm" ? "Ex. 2" : "Ex. 5");
        var form = $("interet-form");
        if (form) form.reset();
        majSaisPas();
        erreurInteret("");
        var nom = $("interet-service");
        if (nom) nom.textContent = (service && service.nom) || "ce service";
        var envoyer = $("interet-envoyer");
        if (envoyer) { envoyer.disabled = false; envoyer.textContent = "Envoyer ma requête"; }
        modale.classList.remove("hidden");
        window.setTimeout(function () { var o = $("interet-objet"); if (o) o.focus(); }, 30);
    }

    function fermerInteret() {
        var modale = $("interet-modal");
        if (modale) modale.classList.add("hidden");
    }

    async function envoyerInteret(ev) {
        if (ev) ev.preventDefault();
        var sb = $sb();
        if (envoiEnCours || !serviceInteret || !window.CCCommon.state.user || !sb) return;
        erreurInteret("");
        var objet = String(($("interet-objet") && $("interet-objet").value) || "").trim();
        if (!objet) { erreurInteret("Dites-nous ce que vous voulez envoyer."); return; }
        var kilos = null;
        if (!kilosInconnu) {
            var brut = String(($("interet-kilos") && $("interet-kilos").value) || "").trim().replace(",", ".");
            var n = Number(brut);
            if (!brut || !Number.isFinite(n) || n <= 0) {
                erreurInteret("Indiquez le nombre de " + (uniteInteret === "cbm" ? "cbm" : "kilos")
                    + " (ou cliquez sur « Je ne sais pas »).");
                return;
            }
            kilos = n;
        }
        envoiEnCours = true;
        var bouton = $("interet-envoyer");
        if (bouton) { bouton.disabled = true; bouton.textContent = "Envoi…"; }
        try {
            var moi = window.CCCommon.state.user.id;
            var cargo = String(new URLSearchParams(window.location.search).get("c") || "").trim();
            if (String(moi) === String(cargo)) throw new Error("C'est votre propre page.");
            var service = instantaneService(serviceInteret);
            // La fonction de reformulation ne connait que « kilos » : pour un volume
            // on le glisse dans le texte, et on ne lui envoie aucun poids.
            var texteBrut = (uniteInteret === "cbm" && kilos)
                ? objet + " (environ " + String(kilos).replace(".", ",") + " cbm)"
                : objet;
            var texte = await texteRequeteReformule(serviceInteret, texteBrut, uniteInteret === "cbm" ? null : kilos);

            var existants = await sb.from("chat_threads")
                .select("id")
                .eq("user_id", moi)
                .eq("offer_owner_id", cargo)
                .is("offer_id", null)
                .order("created_at", { ascending: false })
                .limit(1);
            if (existants.error) throw existants.error;
            var fil = Array.isArray(existants.data) && existants.data.length ? existants.data[0] : null;
            if (!fil) {
                var cree = await sb.from("chat_threads").insert([{
                    user_id: moi,
                    offer_owner_id: cargo,
                    offer_id: null,
                    reservation_id: null
                }]).select("id").single();
                if (cree.error) throw cree.error;
                fil = cree.data;
            }
            if (!fil || !fil.id) throw new Error("Conversation introuvable");

            var message = await sb.from("chat_messages").insert({
                thread_id: fil.id,
                sender_user_id: moi,
                sender_type: "user",
                text: texte,
                context: {
                    kind: "service",
                    service: service,
                    kilos: uniteInteret === "cbm" ? null : kilos,
                    unite: uniteInteret,
                    volume_cbm: uniteInteret === "cbm" ? kilos : null,
                    kilos_inconnu: !!kilosInconnu,
                    texte_client: objet
                }
            });
            if (message.error) throw message.error;

            fermerInteret();
            window.location.href = "chat.html?id=" + encodeURIComponent(String(fil.id));
        } catch (e) {
            console.error("Envoi de la requête impossible :", e);
            erreurInteret("Impossible d'envoyer votre requête pour le moment. Réessayez.");
            envoiEnCours = false;
            if (bouton) { bouton.disabled = false; bouton.textContent = "Envoyer ma requête"; }
        }
    }

    // ── FAQ du cargo : questions du catalogue + reponses enregistrees (RPC
    // publique, seulement les reponses non vides).
    var reponsesFaq = {};

    function rendreFaq(recherche) {
        var liste = document.getElementById("crm-faq-liste");
        var vide = document.getElementById("crm-faq-vide");
        if (!liste || !window.CCFaq) return;
        var dispo = window.CCFaq.repondues(reponsesFaq);
        var filtrees = window.CCFaq.filtrer(dispo, reponsesFaq, recherche);
        liste.textContent = "";
        if (!filtrees.length) {
            if (vide) vide.hidden = false;
            return;
        }
        if (vide) vide.hidden = true;
        filtrees.forEach(function (q) {
            var ligne = document.createElement("details");
            ligne.className = "crm-faq-item";
            var titre = document.createElement("summary");
            titre.textContent = q.question;
            var reponse = document.createElement("p");
            reponse.className = "crm-faq-reponse";
            reponse.textContent = String(reponsesFaq[q.cle] || "").trim();
            ligne.appendChild(titre);
            ligne.appendChild(reponse);
            liste.appendChild(ligne);
        });
    }

    async function chargerFaq(cargo) {
        var carte = document.getElementById("crm-client-faq");
        var sb = $sb();
        if (!carte || !sb || !window.CCFaq) return;
        try {
            var rep = await sb.rpc("cc_crm_faq_public", { p_cargo: cargo });
            if (rep.error) throw rep.error;
            var lignes = Array.isArray(rep.data) ? rep.data : (rep.data || []);
            reponsesFaq = {};
            lignes.forEach(function (l) {
                if (l && l.cle) reponsesFaq[l.cle] = String(l.reponse || "");
            });
            if (!window.CCFaq.repondues(reponsesFaq).length) return;   // rien de repondu : carte cachee
            carte.hidden = false;
            rendreFaq("");
            var champ = document.getElementById("crm-faq-recherche");
            if (champ) {
                champ.addEventListener("input", function () { rendreFaq(champ.value); });
            }
        } catch (e) {
            console.warn("[CRM client] FAQ indisponible :", e);
        }
    }

    function cablerInteret() {
        var fermer = $("interet-fermer");
        if (fermer) fermer.addEventListener("click", fermerInteret);
        var annuler = $("interet-annuler");
        if (annuler) annuler.addEventListener("click", fermerInteret);
        var saisPas = $("interet-sais-pas");
        if (saisPas) {
            saisPas.addEventListener("click", function () { kilosInconnu = !kilosInconnu; majSaisPas(); });
        }
        var form = $("interet-form");
        if (form) form.addEventListener("submit", envoyerInteret);
    }

    cablerInteret();

    charger();
})();
