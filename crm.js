/* ============================================================
   CRM cargo — page de gestion (21/12/2026)
   - lien client copiable (crm-client.html?c=<uuid>)
   - services en cartes officielles (crm-carte.js) : Modifier et
     Supprimer, escales avec apercu a deux fleches
   - formulaire Ajouter / Modifier un service : transport, duree, suivi
     de colis, escales pays/ville, apercu, prix kilo/CBM avec devise
   - pays et villes branches sur le composant existant (CCCommon)
   ============================================================ */
(function () {
    "use strict";

    var $ = function (id) { return document.getElementById(id); };

    // Etat du formulaire : escale = { type: "pays"|"ville", nom, pays? }
    var etat = { transport: "avion", escales: [] };
    var utilisateur = null;
    var devisePicker = null;
    var edition = null;
    var aSupprimer = null;
    var refuses = [];
    var REFUSES_DEFAUT = ["Documents", "Électronique", "Vêtements", "Nourriture", "Cosmétiques", "Médicaments", "Autres"];

    /* ---------- Types de colis refuses : memes regles que le formulaire des offres ---------- */
    function refSyncTexte() {
        var t = $("crm-ref-texte");
        if (t) t.textContent = refuses.length ? refuses.join(", ") : "Choisir les types refusés";
    }

    function refAjouterBoutonRetirer(card, value) {
        if (!card || card.querySelector(".crm-ref-remove")) return;
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "crm-ref-remove";
        btn.setAttribute("aria-label", "Supprimer le type " + value);
        btn.title = "Supprimer ce type";
        btn.textContent = "×";
        card.appendChild(btn);
    }

    function refCreerCarte(value, avecCroix) {
        var card = el("div", "crm-ref-opt");
        card.setAttribute("data-value", value);
        card.setAttribute("role", "checkbox");
        card.setAttribute("aria-checked", "false");
        card.setAttribute("tabindex", "0");
        var cercle = el("span", "crm-ref-cercle");
        cercle.setAttribute("aria-hidden", "true");
        card.appendChild(cercle);
        card.appendChild(el("span", "crm-ref-txt", value));
        if (avecCroix) refAjouterBoutonRetirer(card, value);
        return card;
    }

    function refToggle(card) {
        if (!card) return;
        var value = card.getAttribute("data-value");
        card.classList.toggle("selected");
        var actif = card.classList.contains("selected");
        card.setAttribute("aria-checked", actif ? "true" : "false");
        if (actif) {
            if (!refuses.includes(value)) refuses.push(value);
        } else {
            var i = refuses.indexOf(value);
            if (i >= 0) refuses.splice(i, 1);
        }
        refSyncTexte();
    }

    function refRetirer(card) {
        if (!card) return;
        var value = String(card.getAttribute("data-value") || "");
        var i = refuses.indexOf(value);
        if (i >= 0) refuses.splice(i, 1);
        card.remove();
        refSyncTexte();
    }

    function refReset() {
        var grid = $("crm-ref-grid");
        if (grid) {
            Array.from(grid.querySelectorAll(".crm-ref-opt")).forEach(function (c) {
                var valeur = String(c.getAttribute("data-value") || "");
                if (REFUSES_DEFAUT.indexOf(valeur) === -1) c.remove();
                else {
                    c.classList.remove("selected");
                    c.setAttribute("aria-checked", "false");
                }
            });
        }
        refuses.length = 0;
        refSyncTexte();
        var groupe = $("crm-ref-ajout-groupe");
        if (groupe) groupe.hidden = true;
        var input = $("crm-ref-nouveau");
        if (input) input.value = "";
        var dlg = $("crm-ref");
        if (dlg && dlg.open) dlg.close();
    }

    function refListe(liste) {
        if (Array.isArray(liste)) return liste;
        if (typeof liste === "string" && liste.trim()) {
            try {
                var parse = JSON.parse(liste);
                if (Array.isArray(parse)) return parse;
            } catch (_e) { /* ancienne chaine separee par virgules */ }
            return liste.split(",");
        }
        return [];
    }

    function refCharger(liste) {
        var grid = $("crm-ref-grid");
        if (!grid) return;
        refReset();
        refListe(liste).forEach(function (value) {
            var clean = String(value == null ? "" : value).trim();
            if (!clean) return;
            var card = Array.from(grid.querySelectorAll(".crm-ref-opt"))
                .find(function (c) { return String(c.getAttribute("data-value") || "") === clean; });
            if (!card) {
                card = refCreerCarte(clean, true);
                grid.appendChild(card);
            }
            card.classList.add("selected");
            card.setAttribute("aria-checked", "true");
            if (!refuses.includes(clean)) refuses.push(clean);
        });
        refSyncTexte();
    }

    function refEnregistrerPersonnalise() {
        var input = $("crm-ref-nouveau");
        var grid = $("crm-ref-grid");
        if (!input || !grid) return;
        // Comme sur les offres : la virgule est le separateur enregistre, on la
        // remplace par une espace ; un type deja present est simplement coche.
        var val = String(input.value || "")
            .replace(/[,\r\n]+/g, " ")
            .replace(/\s+/g, " ")
            .trim();
        if (!val) return;
        var existante = Array.from(grid.querySelectorAll(".crm-ref-opt"))
            .find(function (c) { return String(c.getAttribute("data-value") || "").trim().toLowerCase() === val.toLowerCase(); });
        if (existante) {
            existante.classList.add("selected");
            existante.setAttribute("aria-checked", "true");
            var valeur = String(existante.getAttribute("data-value") || val);
            if (!refuses.includes(valeur)) refuses.push(valeur);
        } else {
            var card = refCreerCarte(val, true);
            card.classList.add("selected");
            card.setAttribute("aria-checked", "true");
            grid.appendChild(card);
            refuses.push(val);
        }
        input.value = "";
        var groupe = $("crm-ref-ajout-groupe");
        if (groupe) groupe.hidden = true;
        refSyncTexte();
    }

    function ouvrirRefuses() {
        var dlg = $("crm-ref");
        if (!dlg) return;
        $("crm-ref-ouvrir")?.setAttribute("aria-expanded", "true");
        refSyncTexte();
        dlg.showModal();
        $("crm-ref-fermer")?.focus();
    }

    function fermerRefuses() {
        var dlg = $("crm-ref");
        if (dlg && dlg.open) dlg.close();
    }

    function icone(nom) {
        var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        var u = document.createElementNS("http://www.w3.org/2000/svg", "use");
        u.setAttribute("href", "#crm-i-" + nom);
        s.appendChild(u);
        s.setAttribute("aria-hidden", "true");
        return s;
    }

    function el(tag, cls, txt) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (txt != null) e.textContent = txt;
        return e;
    }

    function normaliser(texte) {
        return String(texte || "").toLowerCase().normalize("NFD")
            .replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
    }

    function paysOfficiel(valeur) {
        var cible = normaliser(valeur);
        if (!cible) return "";
        var liste = (window.CCCommon && window.CCCommon.COUNTRY_OPTIONS) || [];
        for (var i = 0; i < liste.length; i++) {
            if (normaliser(liste[i]) === cible) return liste[i];
        }
        return "";
    }

    function nombreOuNull(valeur) {
        var brut = String(valeur == null ? "" : valeur).trim().replace(",", ".");
        if (!brut) return null;
        var n = Number(brut);
        return Number.isFinite(n) ? n : null;
    }

    function afficherErreur(message) {
        var p = $("crm-form-erreur");
        if (!p) return;
        p.textContent = message || "";
        p.hidden = !message;
    }

    function afficherErreurSuivi(message) {
        var p = $("crm-suivi-erreur");
        if (!p) return;
        p.textContent = message || "";
        p.hidden = !message;
    }

    function afficherErreurNom(message) {
        var p = $("crm-nom-erreur");
        if (!p) return;
        p.textContent = message || "";
        p.hidden = !message;
    }

    function afficherErreurPrix(message) {
        var p = $("crm-prix-erreur");
        if (!p) return;
        p.textContent = message || "";
        p.hidden = !message;
    }

    function marquerPrixInvalide(invalide) {
        var input = $("crm-prix");
        if (!input) return;
        input.classList.toggle("crm-invalid", !!invalide);
        var boite = input.closest(".crm-inp");
        if (boite) boite.classList.toggle("crm-invalid", !!invalide);
    }

    /* ---------- Devise : selecteur partage CCDevise (meme que les offres) ---------- */
    function monterDevise() {
        var host = $("crm-devise-selector");
        if (!host || !window.CCDevise) return;
        devisePicker = window.CCDevise.picker(host, {
            inputId: "crm-devise",
            btnId: "crm-devise-btn",
            labelId: "crm-devise-val",
            popId: "crm-devise-pop",
            placeholder: "Monnaie",
            keepEmpty: true,
            onChange: function () {
                afficherErreurPrix("");
                marquerPrixInvalide(false);
            }
        });
    }

    function majDevises() {
        if (!devisePicker || !window.CCDevise) return;
        var dep = String($("crm-depart") && $("crm-depart").value || "").trim();
        var arr = String($("crm-arrivee") && $("crm-arrivee").value || "").trim();
        var opts = window.CCDevise.optionsForCountries(dep, arr, { fallback: "EUR" });
        // Comme sur le formulaire des offres : ne jamais remplacer en silence
        // une monnaie deja choisie si les pays changent.
        var choix = String(devisePicker.get() || "").toUpperCase();
        if (choix && !opts.some(function (o) { return o.value === choix; })) {
            opts.unshift({ value: choix, label: "Monnaie choisie" });
        }
        devisePicker.setOptions(opts);
    }

    /* ---------- Page : lien client, copier, ouvrir/fermer le formulaire ---------- */
    function lienClient() {
        if (!utilisateur || !utilisateur.id) return "";
        var url = new URL("crm-client.html", window.location.href);
        url.search = "";
        url.hash = "";
        url.searchParams.set("c", utilisateur.id);
        return url.href;
    }

    function remplirLien() {
        var champ = $("crm-lien");
        if (champ) champ.value = lienClient();
    }

    function copierLien() {
        var champ = $("crm-lien");
        if (!champ || !champ.value) return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(champ.value).catch(function () {
                champ.select();
                try { document.execCommand("copy"); } catch (_e) { /* repli silencieux */ }
            });
        } else {
            champ.select();
            try { document.execCommand("copy"); } catch (_e) { /* repli silencieux */ }
        }
    }

    function reinitialiser() {
        var form = $("crm-svc");
        if (form) form.reset();
        edition = null;
        var titre = $("crm-form-titre");
        if (titre) titre.textContent = "Ajouter un service";
        etat.transport = "avion";
        etat.escales = [];
        ["crm-depart", "crm-arrivee", "crm-esc-pays", "crm-ville-pays", "crm-ville-nom"].forEach(function (id) {
            var e = $(id);
            if (e) {
                e.classList.remove("cc-country-invalid", "crm-invalid");
                e.removeAttribute("title");
            }
        });
        $("crm-nom")?.classList.remove("crm-invalid");
        afficherErreur("");
        afficherErreurSuivi("");
        afficherErreurNom("");
        afficherErreurPrix("");
        marquerPrixInvalide(false);
        refReset();
        if (devisePicker) devisePicker.set("");
        majDevises();
        rendreEscales();
        rendreApercu();
        majPrix();
    }

    function fermerFormulaire() {
        var dlg = $("crm-form-dlg");
        if (dlg && dlg.open) dlg.close();
        reinitialiser();
    }

    /* ---------- Transport -> icone de l'apercu + libelle du prix ---------- */
    function majPrix() {
        var avion = etat.transport === "avion";
        var lab = $("crm-prix-lab");
        var prix = $("crm-prix");
        var note = $("crm-prix-note");
        if (lab) lab.textContent = avion ? "Prix par kilo" : "Prix par CBM";
        if (prix) prix.placeholder = avion ? "Ex. 12" : "Ex. 120";
        if (note) note.hidden = avion;
    }

    /* ---------- Escales dans le trace ---------- */
    function rendreEscales() {
        var c = $("crm-escales");
        if (!c) return;
        c.textContent = "";
        etat.escales.forEach(function (e, i) {
            var nd = el("div", "crm-nd crm-es");
            var r = el("div", "crm-esr");
            r.appendChild(el("span", "crm-nm", e.nom)); // pour une ville : la ville seule, jamais le pays
            r.appendChild(el("span", "crm-tg", e.type));
            var b = el("button", "crm-rm");
            b.type = "button";
            b.setAttribute("aria-label", "Retirer l’escale " + e.nom);
            b.appendChild(icone("x"));
            b.addEventListener("click", function () {
                etat.escales.splice(i, 1);
                rendreEscales();
                rendreApercu();
            });
            r.appendChild(b);
            nd.appendChild(r);
            c.appendChild(nd);
        });
    }

    /* ---------- Apercu du suivi du formulaire (toujours visible) ---------- */
    function majFleche() {
        var tk = $("crm-tk");
        var nx = $("crm-nx");
        var px = $("crm-px");
        if (window.CCCRarte && typeof window.CCCRarte.majFleches === "function") {
            window.CCCRarte.majFleches(tk, px, nx);
            return;
        }
        if (!tk || !nx) return;
        nx.hidden = (tk.scrollWidth - tk.clientWidth - tk.scrollLeft) <= 2;
        if (px) px.hidden = tk.scrollLeft <= 2;
    }

    function rendreApercu() {
        var d = String($("crm-depart") && $("crm-depart").value || "").trim();
        var a = String($("crm-arrivee") && $("crm-arrivee").value || "").trim();
        // Toujours visible : un point gris « Départ » / « Arrivée » tant que le champ est vide.
        var etapes = [{ nom: d || "Départ", vide: !d }]
            .concat(etat.escales.map(function (e) { return { nom: e.nom, vide: false }; }))
            .concat([{ nom: a || "Arrivée", vide: !a }]);
        var tk = $("crm-tk");
        if (!tk) return;
        tk.textContent = "";
        etapes.forEach(function (x, i) {
            var st = el("div", "crm-st");
            var pt;
            if (i === 0) {
                pt = el("div", "crm-ic");
                pt.appendChild(icone(etat.transport === "avion" ? "plane" : "ship"));
            } else {
                pt = el("div", "crm-dt" + (i === etapes.length - 1 ? " crm-en" : ""));
            }
            st.appendChild(pt);
            st.appendChild(el("div", "crm-tl" + (x.vide ? " crm-vide" : ""), x.nom));
            tk.appendChild(st);
        });
        tk.scrollLeft = 0;
        majFleche();
        if (window.requestAnimationFrame) window.requestAnimationFrame(majFleche);
    }

    /* ---------- Fenetre « Ajouter une escale » (3 vues) ---------- */
    function vue(nom) {
        ["choix", "pays", "ville"].forEach(function (v) {
            var n = $("crm-v-" + v);
            if (n) n.hidden = (v !== nom);
        });
    }

    function ouvrirEscale() {
        vue("choix");
        var dlg = $("crm-esc");
        if (dlg) dlg.showModal();
    }

    function fermerEscale() {
        var dlg = $("crm-esc");
        if (dlg && dlg.open) dlg.close();
    }

    function ajouterEscale(escale) {
        etat.escales.push(escale);
        fermerEscale();
        rendreEscales();
        rendreApercu();
    }

    async function ajouterEscalePays() {
        var champ = $("crm-esc-pays");
        if (!champ) return;
        var brut = String(champ.value || "").trim();
        if (!brut) { champ.focus(); return; }
        var officiel = paysOfficiel(brut);
        if (!officiel) {
            champ.classList.add("cc-country-invalid");
            champ.focus();
            return;
        }
        champ.classList.remove("cc-country-invalid");
        champ.value = officiel;
        ajouterEscale({ type: "pays", nom: officiel });
    }

    async function ajouterEscaleVille() {
        var champPays = $("crm-ville-pays");
        var champVille = $("crm-ville-nom");
        if (!champPays || !champVille) return;
        var paysBrut = String(champPays.value || "").trim();
        var villeBrute = String(champVille.value || "").trim();
        if (!paysBrut) { champPays.focus(); return; }
        var pays = paysOfficiel(paysBrut);
        if (!pays) {
            champPays.classList.add("cc-country-invalid");
            champPays.focus();
            return;
        }
        champPays.classList.remove("cc-country-invalid");
        champPays.value = pays;
        if (!villeBrute) { champVille.focus(); return; }

        var ville = villeBrute;
        if (window.CCCommon && typeof window.CCCommon.verifierVilleAnnonce === "function") {
            try {
                var controle = await window.CCCommon.verifierVilleAnnonce(pays, villeBrute);
                if (controle && controle.ok === false) {
                    champVille.classList.add("crm-invalid");
                    champVille.title = controle.message || "Ville inconnue pour ce pays.";
                    champVille.focus();
                    return;
                }
                if (controle && controle.ville) ville = controle.ville;
            } catch (_e) { /* base injoignable : on accepte la saisie, comme les offres */ }
        }
        champVille.classList.remove("crm-invalid");
        champVille.removeAttribute("title");
        champVille.value = ville;
        // Le pays de la ville sert au referencement en base ; il n'est jamais affiche dans le trace.
        ajouterEscale({ type: "ville", nom: ville, pays: pays });
    }

    /* ---------- Cartes de services (crm-carte.js, fond de la carte officielle) ---------- */
    function rendreServices(liste) {
        var wrap = $("crm-services-list");
        var vide = $("crm-empty");
        if (!wrap || !vide) return;
        wrap.textContent = "";
        if (!Array.isArray(liste) || !liste.length) {
            wrap.hidden = true;
            vide.hidden = false;
            return;
        }
        vide.hidden = true;
        wrap.hidden = false;
        liste.forEach(function (s) {
            if (!window.CCCRarte) return;
            wrap.appendChild(window.CCCRarte.creer(s, {
                actions: true,
                onEdit: modifierService,
                onDelete: demanderSuppression
            }));
        });
    }

    async function chargerServices() {
        if (!utilisateur || !window.ccSupabase) return;
        try {
            var rep = await window.ccSupabase
                .from("crm_services")
                .select("id, nom, transport, duree_jours, depart_pays, escales, arrivee_pays, prix, devise, unite_prix, colis_refuses, created_at")
                .eq("cargo_id", utilisateur.id)
                .order("created_at", { ascending: true });
            if (rep.error) throw rep.error;
            rendreServices(rep.data || []);
        } catch (e) {
            console.error("[CRM] chargement des services impossible :", e);
        }
    }

    /* ---------- Modifier : meme formulaire, deja rempli, mise a jour en base ---------- */
    function modifierService(service) {
        var dlg = $("crm-form-dlg");
        if (!dlg || !service) return;
        reinitialiser();
        edition = service;
        var titre = $("crm-form-titre");
        if (titre) titre.textContent = "Modifier le service";
        $("crm-nom").value = service.nom || "";
        var transport = service.transport === "bateau" ? "bateau" : "avion";
        etat.transport = transport;
        var radio = document.querySelector('input[name="crm-transport"][value="' + transport + '"]');
        if (radio) radio.checked = true;
        $("crm-duree").value = service.duree_jours != null ? service.duree_jours : "";
        $("crm-depart").value = service.depart_pays || "";
        $("crm-arrivee").value = service.arrivee_pays || "";
        $("crm-prix").value = service.prix != null ? service.prix : "";
        etat.escales = Array.isArray(service.escales) ? JSON.parse(JSON.stringify(service.escales)) : [];
        majPrix();
        rendreEscales();
        rendreApercu();
        if (devisePicker) devisePicker.set(service.devise || "");
        majDevises();
        refCharger(service.colis_refuses);
        dlg.showModal();
        majFleche();
        $("crm-nom")?.focus();
    }

    /* ---------- Supprimer : confirmation puis suppression en base ---------- */
    function demanderSuppression(service) {
        var dlg = $("crm-conf");
        if (!dlg || !service) return;
        aSupprimer = service;
        var txt = $("crm-conf-texte");
        if (txt) txt.textContent = "« " + (service.nom || "Ce service") + " » sera retiré de vos services. Cette action ne peut pas être annulée.";
        var err = $("crm-conf-erreur");
        if (err) { err.textContent = ""; err.hidden = true; }
        var bouton = $("crm-conf-supprimer");
        if (bouton) bouton.disabled = false;
        dlg.showModal();
    }

    async function supprimerService() {
        if (!aSupprimer || !utilisateur || !window.ccSupabase) return;
        var bouton = $("crm-conf-supprimer");
        var err = $("crm-conf-erreur");
        if (bouton) bouton.disabled = true;
        if (err) { err.textContent = ""; err.hidden = true; }
        try {
            var rep = await window.ccSupabase
                .from("crm_services")
                .delete()
                .eq("id", aSupprimer.id)
                .eq("cargo_id", utilisateur.id)
                .select("id");
            if (rep.error) throw rep.error;
            if (!rep.data || !rep.data.length) throw new Error("Service introuvable");
            var dlg = $("crm-conf");
            if (dlg && dlg.open) dlg.close();
            aSupprimer = null;
            await chargerServices();
        } catch (error) {
            console.error("[CRM] suppression du service impossible :", error);
            if (err) { err.textContent = "Suppression impossible. Réessayez."; err.hidden = false; }
        } finally {
            if (bouton) bouton.disabled = false;
        }
    }

    async function enregistrerService(evenement) {
        evenement.preventDefault();
        if (!utilisateur || !window.ccSupabase) return;
        afficherErreur("");
        afficherErreurSuivi("");
        afficherErreurNom("");
        afficherErreurPrix("");
        var champNom = $("crm-nom");
        var nomService = String(champNom && champNom.value || "").trim();
        if (champNom) champNom.classList.remove("crm-invalid");
        if (!nomService) {
            if (champNom) {
                champNom.classList.add("crm-invalid");
                champNom.focus();
            }
            afficherErreurNom("Le nom du service est obligatoire.");
            return;
        }

        // Suivi de colis obligatoire : un service exige un pays de depart ET un
        // pays d'arrivee valides (les memes que la liste officielle des pays).
        var champDepart = $("crm-depart");
        var champArrivee = $("crm-arrivee");
        var depart = paysOfficiel(champDepart && champDepart.value);
        var arrivee = paysOfficiel(champArrivee && champArrivee.value);
        if (champDepart) champDepart.classList.remove("cc-country-invalid", "crm-invalid");
        if (champArrivee) champArrivee.classList.remove("cc-country-invalid", "crm-invalid");
        if (!depart || !arrivee) {
            var messageSuivi = (!depart && !arrivee)
                ? "Le pays de départ et le pays d’arrivée sont obligatoires."
                : (!depart ? "Le pays de départ est obligatoire." : "Le pays d’arrivée est obligatoire.");
            // crm-invalid reste visible meme quand le champ prend le focus
            // (le composant pays retire sa propre classe cc-country-invalid au focus).
            if (!depart && champDepart) {
                champDepart.value = "";
                champDepart.classList.add("cc-country-invalid", "crm-invalid");
            }
            if (!arrivee && champArrivee) {
                champArrivee.value = "";
                champArrivee.classList.add("cc-country-invalid", "crm-invalid");
            }
            afficherErreurSuivi(messageSuivi);
            if (!depart && champDepart) champDepart.focus();
            else if (champArrivee) champArrivee.focus();
            rendreApercu();
            return;
        }
        if (champDepart) champDepart.value = depart;
        if (champArrivee) champArrivee.value = arrivee;
        rendreApercu();

        var montant = nombreOuNull($("crm-prix") && $("crm-prix").value);
        marquerPrixInvalide(false);
        if (montant === null || montant < 0) {
            var labPrix = String(($("crm-prix-lab") && $("crm-prix-lab").textContent) || "Prix par kilo").trim();
            afficherErreurPrix(montant === null
                ? "Le " + labPrix.charAt(0).toLowerCase() + labPrix.slice(1) + " est obligatoire."
                : "Le prix doit être supérieur ou égal à 0.");
            marquerPrixInvalide(true);
            $("crm-prix")?.focus();
            return;
        }
        var devise = String((devisePicker && devisePicker.get()) || ($("crm-devise") && $("crm-devise").value) || "").toUpperCase();
        if (!devise) {
            afficherErreurPrix("Choisissez votre monnaie.");
            marquerPrixInvalide(true);
            $("crm-devise-btn")?.focus();
            return;
        }

        var bouton = $("crm-enregistrer");
        if (bouton) bouton.disabled = true;
        var donnees = {
            nom: nomService,
            transport: etat.transport === "bateau" ? "bateau" : "avion",
            duree_jours: nombreOuNull($("crm-duree") && $("crm-duree").value),
            depart_pays: depart,
            escales: etat.escales,
            arrivee_pays: arrivee,
            prix: montant,
            devise: devise || "CAD",
            unite_prix: etat.transport === "avion" ? "kilo" : "CBM",
            colis_refuses: refuses.slice()
        };
        try {
            var rep;
            if (edition && edition.id != null) {
                rep = await window.ccSupabase
                    .from("crm_services")
                    .update(donnees)
                    .eq("id", edition.id)
                    .eq("cargo_id", utilisateur.id)
                    .select("id");
                if (rep.error) throw rep.error;
                if (!rep.data || !rep.data.length) throw new Error("Service introuvable");
            } else {
                donnees.cargo_id = utilisateur.id;
                rep = await window.ccSupabase.from("crm_services").insert(donnees);
                if (rep.error) throw rep.error;
            }
            fermerFormulaire();
            await chargerServices();
        } catch (error) {
            console.error("[CRM] enregistrement du service impossible :", error);
            afficherErreur("Enregistrement impossible. Réessayez.");
        } finally {
            if (bouton) bouton.disabled = false;
        }
    }

    /* ---------- Branchements ---------- */
    function brancherFormulaire() {
        var dlg = $("crm-form-dlg");
        $("crm-ouvrir")?.addEventListener("click", function () {
            if (!dlg) return;
            reinitialiser();
            dlg.showModal();
            majFleche();
            $("crm-nom")?.focus();
        });
        $("crm-fermer")?.addEventListener("click", fermerFormulaire);
        $("crm-annuler")?.addEventListener("click", fermerFormulaire);
        dlg?.addEventListener("cancel", function () { /* fermeture Echap : reset via close */ });
        dlg?.addEventListener("close", reinitialiser);

        var conf = $("crm-conf");
        $("crm-conf-annuler")?.addEventListener("click", function () {
            if (conf && conf.open) conf.close();
        });
        $("crm-conf-supprimer")?.addEventListener("click", supprimerService);
        conf?.addEventListener("close", function () { aSupprimer = null; });

        // Types de colis refuses : declencheur, modale, options, ajout personnalise.
        var refDlg = $("crm-ref");
        $("crm-ref-ouvrir")?.addEventListener("click", ouvrirRefuses);
        $("crm-ref-fermer")?.addEventListener("click", function () { fermerRefuses(); refSyncTexte(); });
        $("crm-ref-valider")?.addEventListener("click", function () { fermerRefuses(); refSyncTexte(); });
        refDlg?.addEventListener("close", function () {
            $("crm-ref-ouvrir")?.setAttribute("aria-expanded", "false");
            refSyncTexte();
        });
        refDlg?.addEventListener("click", function (e) {
            if (e.target === refDlg) fermerRefuses();
        });
        $("crm-ref-grid")?.addEventListener("click", function (e) {
            var btn = e.target.closest(".crm-ref-remove");
            if (btn) { e.stopPropagation(); refRetirer(btn.closest(".crm-ref-opt")); return; }
            var card = e.target.closest(".crm-ref-opt");
            if (card) refToggle(card);
        });
        $("crm-ref-grid")?.addEventListener("keydown", function (e) {
            if (e.key !== "Enter" && e.key !== " ") return;
            if (e.target.closest(".crm-ref-remove")) return;
            var card = e.target.closest(".crm-ref-opt");
            if (!card) return;
            e.preventDefault();
            refToggle(card);
        });
        $("crm-ref-ajout-btn")?.addEventListener("click", function () {
            var groupe = $("crm-ref-ajout-groupe");
            if (!groupe) return;
            groupe.hidden = !groupe.hidden;
            if (!groupe.hidden) $("crm-ref-nouveau")?.focus();
        });
        $("crm-ref-enregistrer")?.addEventListener("click", refEnregistrerPersonnalise);
        $("crm-ref-nouveau")?.addEventListener("keydown", function (e) {
            if (e.key === "Enter") { e.preventDefault(); refEnregistrerPersonnalise(); }
        });

        document.querySelectorAll('input[name="crm-transport"]').forEach(function (r) {
            r.addEventListener("change", function () {
                if (!r.checked) return;
                etat.transport = r.value;
                majPrix();
                afficherErreurPrix("");
                marquerPrixInvalide(false);
                rendreApercu();
            });
        });

        function majSuivi() {
            rendreApercu();
            majDevises();
        }
        ["crm-depart", "crm-arrivee"].forEach(function (id) {
            $(id)?.addEventListener("input", function () {
                this.classList.remove("cc-country-invalid", "crm-invalid");
                afficherErreurSuivi("");
                majSuivi();
            });
            $(id)?.addEventListener("change", majSuivi);
            // Le composant pays existant efface au blur une saisie hors liste sans
            // toujours emettre change (retour a la valeur du focus) : on rafraichit
            // l'apercu et les devises juste apres son controle.
            $(id)?.addEventListener("blur", function () {
                window.setTimeout(function () { rendreApercu(); majDevises(); }, 0);
            });
        });
        $("crm-nom")?.addEventListener("input", function () {
            this.classList.remove("crm-invalid");
            afficherErreurNom("");
        });
        $("crm-prix")?.addEventListener("input", function () {
            marquerPrixInvalide(false);
            afficherErreurPrix("");
            afficherErreur("");
        });

        $("crm-tk")?.addEventListener("scroll", majFleche);
        window.addEventListener("resize", majFleche);
        $("crm-nx")?.addEventListener("click", function () {
            $("crm-tk")?.scrollBy({ left: 128, behavior: calme() ? "auto" : "smooth" });
        });
        $("crm-px")?.addEventListener("click", function () {
            $("crm-tk")?.scrollBy({ left: -128, behavior: calme() ? "auto" : "smooth" });
        });

        $("crm-add-escale")?.addEventListener("click", ouvrirEscale);
        $("crm-esc-annuler")?.addEventListener("click", fermerEscale);
        $("crm-ch-pays")?.addEventListener("click", function () {
            vue("pays");
            var e = $("crm-esc-pays");
            if (e) { e.value = ""; e.classList.remove("cc-country-invalid"); e.focus(); }
        });
        $("crm-ch-ville")?.addEventListener("click", function () {
            vue("ville");
            var p = $("crm-ville-pays"), v = $("crm-ville-nom");
            if (p) { p.value = ""; p.classList.remove("cc-country-invalid"); }
            if (v) { v.value = ""; v.classList.remove("crm-invalid"); v.removeAttribute("title"); }
            if (p) p.focus();
        });
        document.querySelectorAll("[data-crm-retour]").forEach(function (b) {
            b.addEventListener("click", function () { vue("choix"); });
        });
        $("crm-ok-pays")?.addEventListener("click", ajouterEscalePays);
        $("crm-ok-ville")?.addEventListener("click", ajouterEscaleVille);
        $("crm-esc-pays")?.addEventListener("input", function () { this.classList.remove("cc-country-invalid"); });
        $("crm-ville-pays")?.addEventListener("input", function () { this.classList.remove("cc-country-invalid"); });
        $("crm-ville-nom")?.addEventListener("input", function () {
            this.classList.remove("crm-invalid");
            this.removeAttribute("title");
        });
        $("crm-svc")?.addEventListener("submit", enregistrerService);
    }

    function calme() {
        return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    }

    function brancherPaysVilles() {
        var cc = window.CCCommon;
        if (!cc || typeof cc.setupCountryInput !== "function") return;
        ["crm-depart", "crm-arrivee", "crm-esc-pays", "crm-ville-pays"].forEach(function (id) {
            var input = $(id);
            if (input) cc.setupCountryInput(input);
        });
        if (typeof cc.setupCityAutocomplete === "function") {
            var ville = $("crm-ville-nom");
            var pays = $("crm-ville-pays");
            if (ville && pays) cc.setupCityAutocomplete(ville, pays);
        }
    }

    async function bootstrap() {
        monterDevise();
        brancherFormulaire();
        majPrix();
        majDevises();
        rendreApercu();
        $("crm-back")?.addEventListener("click", function () {
            if (window.history.length > 1) window.history.back();
            else window.location.href = "dashboard.html";
        });
        $("crm-copier")?.addEventListener("click", copierLien);

        if (window.CCCommon) {
            await window.CCCommon.init("crm");
            if (!window.CCCommon.requireAuth("crm.html")) return;
            utilisateur = window.CCCommon.state.user;
        } else if (window.ccSupabase) {
            var sess = await window.ccSupabase.auth.getSession();
            utilisateur = sess && sess.data && sess.data.session && sess.data.session.user;
            if (!utilisateur) return;
        }

        remplirLien();
        brancherPaysVilles();
        // Apres le branchement des suggestions, l'apercu garde son etat initial.
        rendreApercu();
        await chargerServices();
    }

    bootstrap().catch(function (error) {
        console.error("[CRM] initialisation impossible :", error);
    });
})();
