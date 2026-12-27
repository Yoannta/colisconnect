/* ============================================================
   CRM cargo — carte de service partagee (gestion + page client)
   Adaptee de la maquette crm-cargo-page (nom en haut, transport,
   prix + devise, trajet, duree, pastille escales qui deplie
   l'apercu, actions Modifier/Supprimer) avec le fond et les
   couleurs de la carte officielle du site (.cc3-card) :
   gradient sombre + halo ambre + images planete/skyline.
   Les actions Modifier/Supprimer ne sont posees que si opts.actions.
   ============================================================ */
(function () {
    "use strict";

    if (window.CCCRarte) return;

    /* ── Decompte « Prochain depart » ─────────────────────────────────────
       Meme format et meme style que le decompte de remise des offres
       (offer-card.js, .cc3-promo-count), mais la minuterie vit ici :
       offer-card.js n'est charge que sur dashboard/results/profil, pas sur
       crm.html, crm-client.html ni chat.html. A l'expiration, la pastille
       ET son panneau disparaissent (plus de pastille jusqu'a une autre date). */
    var DEPART_SELECTOR = "[data-cc-depart-until]";

    function departRemaining(untilMs) {
        var reste = Number(untilMs) - Date.now();
        if (!isFinite(reste) || reste <= 0) return null;
        var total = Math.floor(reste / 1000);
        var jours = Math.floor(total / 86400);
        var heures = Math.floor((total % 86400) / 3600);
        var minutes = Math.floor((total % 3600) / 60);
        var secondes = total % 60;
        var deux = function (n) { return String(n).padStart(2, "0"); };
        return jours + "j " + deux(heures) + ":" + deux(minutes) + ":" + deux(secondes);
    }

    function refreshDepartCounters() {
        var noeuds = document.querySelectorAll(DEPART_SELECTOR);
        for (var i = 0; i < noeuds.length; i++) {
            var noeud = noeuds[i];
            var texte = departRemaining(noeud.getAttribute("data-cc-depart-until"));
            if (texte === null) {
                var carte = noeud.closest ? noeud.closest(".crm-svc") : null;
                if (carte) {
                    var panneau = carte.querySelector(".crm-svc-dep-prev");
                    var chip = carte.querySelector(".crm-svc-dep-chip");
                    if (panneau) panneau.remove();
                    if (chip) chip.remove();
                    if (!carte.querySelector(".crm-svc-prev:not([hidden])")) carte.classList.remove("crm-svc-open");
                }
                noeud.remove();
                continue;
            }
            noeud.textContent = texte;
            noeud.setAttribute("aria-label", "Prochain départ dans " + texte);
        }
    }

    function startDepartCountdowns() {
        if (window.__ccDepartTimer) return;
        refreshDepartCounters();
        window.__ccDepartTimer = setInterval(refreshDepartCounters, 1000);
    }

    var ICONES = {
        plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
        ship: '<path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76"/><path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6"/><path d="M12 10v4"/><path d="M12 2v3"/>',
        clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
        down: '<path d="m6 9 6 6 6-6"/>',
        up: '<path d="m18 15-6-6-6 6"/>',
        pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
        trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>',
        chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
        arrowR: '<path d="M5 12h14M12 5l7 7-7 7"/>',
        left: '<path d="m15 18-6-6 6-6"/>',
        right: '<path d="m9 18 6-6-6-6"/>'
    };

    function icone(nom) {
        var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        s.setAttribute("viewBox", "0 0 24 24");
        s.setAttribute("aria-hidden", "true");
        s.innerHTML = ICONES[nom] || "";
        return s;
    }

    function el(tag, cls, txt) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (txt != null) e.textContent = txt;
        return e;
    }

    function symboleDevise(code) {
        var c = String(code || "CAD").toUpperCase();
        if (window.CCDevise && typeof window.CCDevise.symbol === "function") return window.CCDevise.symbol(c);
        if (window.CCCommon && typeof window.CCCommon.currencySymbol === "function") return window.CCCommon.currencySymbol(c);
        return c;
    }

    function texteDuree(s) {
        if (s.duree_jours === null || s.duree_jours === undefined || s.duree_jours === "") return "";
        var n = Number(s.duree_jours);
        return n + (n > 1 ? " jours" : " jour");
    }

    function infosPrix(s) {
        if (s.prix === null || s.prix === undefined || s.prix === "") return null;
        var n = Number(s.prix);
        var montant = Number.isFinite(n) ? String(n).replace(".", ",") : String(s.prix);
        var unite = s.unite_prix === "CBM" ? "CBM" : "kg";
        return { montant: montant, detail: symboleDevise(s.devise) + " / " + unite };
    }

    /* Prix speciaux : tableau jsonb d'objets {type, mode, price}, ou ancienne
       chaine JSON. Meme filtre que la validation du formulaire : type non vide
       et prix > 0. La bulle montre le nom du colis et son prix dans la devise
       du service. */
    function listePrixSpeciaux(s) {
        var brut = s.special_prices != null ? s.special_prices : s.specialPrices;
        var liste = [];
        if (Array.isArray(brut)) liste = brut;
        else if (typeof brut === "string" && brut.trim()) {
            try {
                var parse = JSON.parse(brut);
                if (Array.isArray(parse)) liste = parse;
            } catch (_e) { liste = []; }
        }
        return liste.filter(function (item) {
            return item && String(item.type || "").trim() && Number(item.price) > 0;
        }).map(function (item) {
            return {
                type: String(item.type).trim(),
                mode: item.mode === "qty" ? "qty" : "kilo",
                price: Number(item.price)
            };
        });
    }

    function textePrixSpecial(item, devise) {
        var montant = Number.isFinite(item.price) ? String(item.price).replace(".", ",") : String(item.price);
        return item.type + " : " + montant + " " + symboleDevise(devise);
    }

    /* Meme regle que l'apercu du formulaire : la fleche droite reste tant
       qu'il reste du contenu a droite, la fleche gauche apparait des qu'on
       a defile ; les deux disparaissent si tout tient dans la largeur. */
    function majFleches(tk, px, nx) {
        if (!tk || !nx) return;
        nx.hidden = (tk.scrollWidth - tk.clientWidth - tk.scrollLeft) <= 2;
        if (px) px.hidden = tk.scrollLeft <= 2;
    }

    function brancherFleches(tk, px, nx) {
        var calme = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        var maj = function () { majFleches(tk, px, nx); };
        tk.addEventListener("scroll", maj);
        window.addEventListener("resize", maj);
        nx.addEventListener("click", function () {
            tk.scrollBy({ left: 128, behavior: calme ? "auto" : "smooth" });
        });
        px.addEventListener("click", function () {
            tk.scrollBy({ left: -128, behavior: calme ? "auto" : "smooth" });
        });
        return maj;
    }

    function creerBandeau(etapes, transport) {
        var pw = el("div", "crm-pw");
        var px = el("button", "crm-nx crm-svc-px");
        px.type = "button";
        px.hidden = true;
        px.setAttribute("aria-label", "Voir les étapes précédentes");
        px.appendChild(icone("left"));
        var tk = el("div", "crm-tk");
        tk.setAttribute("role", "group");
        tk.setAttribute("aria-label", "Aperçu du suivi");
        var nx = el("button", "crm-nx crm-svc-nx");
        nx.type = "button";
        nx.hidden = true;
        nx.setAttribute("aria-label", "Voir les étapes suivantes");
        nx.appendChild(icone("right"));
        etapes.forEach(function (nom, i) {
            var st = el("div", "crm-st");
            var pt;
            if (i === 0) {
                pt = el("div", "crm-ic");
                pt.appendChild(icone(transport === "bateau" ? "ship" : "plane"));
            } else {
                pt = el("div", "crm-dt" + (i === etapes.length - 1 ? " crm-en" : ""));
            }
            st.appendChild(pt);
            st.appendChild(el("div", "crm-tl", nom));
            tk.appendChild(st);
        });
        pw.appendChild(px);
        pw.appendChild(tk);
        pw.appendChild(nx);
        var maj = brancherFleches(tk, px, nx);
        return { el: pw, tk: tk, px: px, nx: nx, maj: maj };
    }

    function creer(service, opts) {
        var s = service || {};
        var o = opts || {};
        var avion = s.transport !== "bateau";
        var article = el("article", "crm-svc");
        if (s.id != null) article.dataset.serviceId = String(s.id);

        // Fond officiel de la carte ColisConnect : memes images decoratives.
        var planete = document.createElement("img");
        planete.className = "crm-svc-planet";
        planete.src = "assets/card-image-version/planet-route-cutout.png";
        planete.alt = "";
        planete.setAttribute("aria-hidden", "true");
        var skyline = document.createElement("img");
        skyline.className = "crm-svc-skyline";
        skyline.src = "assets/card-image-version/bottom-city-watermark.png";
        skyline.alt = "";
        skyline.setAttribute("aria-hidden", "true");
        article.appendChild(planete);
        article.appendChild(skyline);

        // Ligne 1 : icone du transport, nom + sous-titre, prix + devise.
        var r1 = el("div", "crm-svc-r1");
        var boiteIc = el("div", "crm-svc-ic");
        boiteIc.appendChild(icone(avion ? "plane" : "ship"));
        var sx = el("div", "crm-svc-sx");
        sx.appendChild(el("div", "crm-svc-nm" + (s.nom ? "" : " crm-svc-vide"), s.nom || "Service sans nom"));
        sx.appendChild(el("div", "crm-svc-sub", avion ? "Avion" : "Bateau"));
        r1.appendChild(boiteIc);
        r1.appendChild(sx);
        var prix = infosPrix(s);
        if (prix) {
            var pr = el("div", "crm-svc-prix");
            pr.appendChild(el("b", "", prix.montant));
            pr.appendChild(el("small", "", prix.detail));
            r1.appendChild(pr);
        }
        article.appendChild(r1);

        // Ligne 2 : trajet depart -> arrivee, avec la duree en face sur la droite
        // (juste sous le prix). Les autres pastilles restent en dessous.
        var depart = s.depart_pays || "Départ";
        var arrivee = s.arrivee_pays || "Arrivée";
        var route = el("div", "crm-svc-route");
        route.appendChild(el("span", "", depart));
        route.appendChild(icone("arrowR"));
        route.appendChild(el("span", "", arrivee));
        var routeLigne = el("div", "crm-svc-route-row");
        routeLigne.appendChild(route);
        var duree = texteDuree(s);
        if (duree) {
            var chipDuree = el("span", "crm-svc-chip crm-svc-duree");
            chipDuree.appendChild(icone("clock"));
            chipDuree.appendChild(document.createTextNode(duree));
            routeLigne.appendChild(chipDuree);
        }
        article.appendChild(routeLigne);

        var escales = Array.isArray(s.escales) ? s.escales.filter(function (e) { return e && e.nom; }) : [];

        // Colis refuses : tableau jsonb (ou ancienne chaine separee par virgules).
        var refuses = [];
        if (Array.isArray(s.colis_refuses)) refuses = s.colis_refuses;
        else if (typeof s.colis_refuses === "string" && s.colis_refuses.trim()) {
            try {
                var parseRef = JSON.parse(s.colis_refuses);
                if (Array.isArray(parseRef)) refuses = parseRef;
                else refuses = s.colis_refuses.split(",");
            } catch (_e) { refuses = s.colis_refuses.split(","); }
        }
        refuses = refuses.map(function (x) { return String(x == null ? "" : x).trim(); }).filter(Boolean);

        var prixSpeciaux = listePrixSpeciaux(s);

        // Ligne 3 : pastilles escales, colis refuses puis prix speciaux, alignees
        // a droite. Chaque pastille ouvre / ferme son propre panneau. Les panneaux
        // sont ajoutes dans l'ordre escales -> colis refuses -> prix speciaux :
        // les prix speciaux sont TOUJOURS en dernier (en bas) quand ils sont ouverts.
        var chips = el("div", "crm-svc-chips");
        var panneau = null;
        var panneauRef = null;
        var panneauSp = null;
        var panneauDep = null;
        var ouvertEsc = false;
        var ouvertRef = false;
        var ouvertSp = false;
        var ouvertDep = false;
        var majOuvert = function () {
            article.classList.toggle("crm-svc-open", ouvertEsc || ouvertRef || ouvertSp || ouvertDep);
        };
        if (escales.length) {
            var n = escales.length;
            var boutonEsc = el("button", "crm-svc-chip crm-svc-more crm-svc-esc-chip");
            boutonEsc.type = "button";
            boutonEsc.setAttribute("aria-expanded", "false");
            boutonEsc.appendChild(document.createTextNode(n + (n > 1 ? " escales" : " escale")));
            boutonEsc.appendChild(icone("down"));
            panneau = el("div", "crm-svc-prev crm-svc-esc-prev");
            panneau.hidden = true;
            var etapes = [depart].concat(escales.map(function (e) { return e.nom; })).concat([arrivee]);
            var bandeau = creerBandeau(etapes, s.transport);
            panneau.appendChild(bandeau.el);
            boutonEsc.addEventListener("click", function () {
                var ouvert = boutonEsc.getAttribute("aria-expanded") !== "true";
                boutonEsc.setAttribute("aria-expanded", String(ouvert));
                panneau.hidden = !ouvert;
                ouvertEsc = ouvert;
                majOuvert();
                boutonEsc.replaceChild(icone(ouvert ? "up" : "down"), boutonEsc.querySelector("svg"));
                if (ouvert) {
                    bandeau.maj();
                    if (window.requestAnimationFrame) window.requestAnimationFrame(bandeau.maj);
                    window.setTimeout(bandeau.maj, 60);
                }
            });
            chips.appendChild(boutonEsc);
        }
        if (refuses.length) {
            var nr = refuses.length;
            var boutonRef = el("button", "crm-svc-chip crm-svc-more crm-svc-ref-chip");
            boutonRef.type = "button";
            boutonRef.setAttribute("aria-expanded", "false");
            boutonRef.appendChild(document.createTextNode(nr + (nr > 1 ? " colis refusés" : " colis refusé")));
            boutonRef.appendChild(icone("down"));
            panneauRef = el("div", "crm-svc-prev crm-svc-ref-prev");
            panneauRef.hidden = true;
            var bullesRef = el("div", "crm-svc-ref-bulles");
            refuses.forEach(function (nom) {
                bullesRef.appendChild(el("span", "crm-svc-ref-bulle", nom));
            });
            panneauRef.appendChild(bullesRef);
            boutonRef.addEventListener("click", function () {
                var ouvert = boutonRef.getAttribute("aria-expanded") !== "true";
                boutonRef.setAttribute("aria-expanded", String(ouvert));
                panneauRef.hidden = !ouvert;
                ouvertRef = ouvert;
                majOuvert();
                boutonRef.replaceChild(icone(ouvert ? "up" : "down"), boutonRef.querySelector("svg"));
            });
            chips.appendChild(boutonRef);
        }
        if (prixSpeciaux.length) {
            var ns = prixSpeciaux.length;
            var boutonSp = el("button", "crm-svc-chip crm-svc-more crm-svc-sp-chip");
            boutonSp.type = "button";
            boutonSp.setAttribute("aria-expanded", "false");
            boutonSp.appendChild(document.createTextNode(ns + (ns > 1 ? " prix spéciaux" : " prix spécial")));
            boutonSp.appendChild(icone("down"));
            panneauSp = el("div", "crm-svc-prev crm-svc-sp-prev");
            panneauSp.hidden = true;
            var bullesSp = el("div", "crm-svc-ref-bulles crm-svc-sp-bulles");
            prixSpeciaux.forEach(function (item) {
                bullesSp.appendChild(el("span", "crm-svc-ref-bulle crm-svc-sp-bulle", textePrixSpecial(item, s.devise)));
            });
            panneauSp.appendChild(bullesSp);
            boutonSp.addEventListener("click", function () {
                var ouvert = boutonSp.getAttribute("aria-expanded") !== "true";
                boutonSp.setAttribute("aria-expanded", String(ouvert));
                panneauSp.hidden = !ouvert;
                ouvertSp = ouvert;
                majOuvert();
                boutonSp.replaceChild(icone(ouvert ? "up" : "down"), boutonSp.querySelector("svg"));
            });
            chips.appendChild(boutonSp);
        }
        // Pastille « Prochain depart » : TOUJOURS en dernier (apres escales,
        // colis refuses et prix speciaux) et son panneau en dernier aussi, pour
        // qu'en deroulant tout, le decompte soit en bas. Absente si aucune date
        // ou si la date est deja atteinte ; a l'expiration, la minuterie retire
        // la pastille et le panneau.
        var departBrut = s.prochain_depart || s.prochainDepart || "";
        var departMs = null;
        if (departBrut) {
            var dd = new Date(String(departBrut).slice(0, 10) + "T00:00:00");
            if (!isNaN(dd.getTime())) departMs = dd.getTime();
        }
        if (departMs !== null && departMs > Date.now()) {
            var boutonDep = el("button", "crm-svc-chip crm-svc-more crm-svc-dep-chip");
            boutonDep.type = "button";
            boutonDep.setAttribute("aria-expanded", "false");
            boutonDep.appendChild(document.createTextNode("Prochain départ"));
            boutonDep.appendChild(icone("down"));
            panneauDep = el("div", "crm-svc-prev crm-svc-dep-prev");
            panneauDep.hidden = true;
            panneauDep.appendChild(el("span", "crm-svc-dep-lab", "Prochain départ dans"));
            var compteDep = el("span", "cc3-promo-count crm-svc-dep-count");
            compteDep.setAttribute("data-cc-depart-until", String(departMs));
            compteDep.setAttribute("aria-live", "off");
            var texteDep = departRemaining(departMs);
            compteDep.textContent = texteDep || "";
            if (texteDep) compteDep.setAttribute("aria-label", "Prochain départ dans " + texteDep);
            panneauDep.appendChild(compteDep);
            boutonDep.addEventListener("click", function () {
                var ouvert = boutonDep.getAttribute("aria-expanded") !== "true";
                boutonDep.setAttribute("aria-expanded", String(ouvert));
                panneauDep.hidden = !ouvert;
                ouvertDep = ouvert;
                majOuvert();
                boutonDep.replaceChild(icone(ouvert ? "up" : "down"), boutonDep.querySelector("svg"));
            });
            chips.appendChild(boutonDep);
            startDepartCountdowns();
        }
        if (chips.children.length) article.appendChild(chips);
        if (panneau) article.appendChild(panneau);
        if (panneauRef) article.appendChild(panneauRef);
        if (panneauSp) article.appendChild(panneauSp);
        if (panneauDep) article.appendChild(panneauDep);

        // Actions (page de gestion seulement, jamais sur la page client).
        if (o.actions) {
            var actions = el("div", "crm-svc-actions");
            var modifier = el("button", "crm-svc-btn crm-svc-edit");
            modifier.type = "button";
            modifier.appendChild(icone("pencil"));
            modifier.appendChild(document.createTextNode("Modifier"));
            modifier.setAttribute("aria-label", "Modifier le service " + (s.nom || ""));
            modifier.addEventListener("click", function () {
                if (typeof o.onEdit === "function") o.onEdit(s);
            });
            var supprimer = el("button", "crm-svc-btn crm-svc-del");
            supprimer.type = "button";
            supprimer.appendChild(icone("trash"));
            supprimer.appendChild(document.createTextNode("Supprimer"));
            supprimer.setAttribute("aria-label", "Supprimer le service " + (s.nom || ""));
            supprimer.addEventListener("click", function () {
                if (typeof o.onDelete === "function") o.onDelete(s);
            });
            actions.appendChild(modifier);
            actions.appendChild(supprimer);
            article.appendChild(actions);
        }

        // Bouton Contacter (profil public) : ouvre la discussion avec le cargo.
        if (typeof o.onContact === "function") {
            var barreContact = el("div", "crm-svc-actions crm-svc-actions-contact" +
                (o.cargoHref ? " crm-svc-actions-contact--double" : ""));
            var contacter = el("button", "crm-svc-btn crm-svc-contact");
            contacter.type = "button";
            contacter.appendChild(icone("chat"));
            // Profil cargo : le client interesse envoie une requete pre-remplie
            // (modale « Qu'est-ce que vous voulez envoyer ? ») plutot qu'un message vide.
            contacter.appendChild(document.createTextNode("Je suis intéressé"));
            contacter.setAttribute("aria-label", "Je suis intéressé par le service " + (s.nom || ""));
            if (o.contactDisabled) {
                contacter.disabled = true;
                contacter.setAttribute("aria-disabled", "true");
            } else {
                contacter.addEventListener("click", function () { o.onContact(s); });
            }
            barreContact.appendChild(contacter);
            // 2e bouton (profil cargo) : mene a la page dediee du cargo. C'est un
            // vrai lien <a> pour garder l'ouverture dans un nouvel onglet / la copie
            // du lien ; il n'est pose que si l'appelant fournit cargoHref (profil).
            if (o.cargoHref) {
                var voirCargo = document.createElement("a");
                voirCargo.className = "crm-svc-btn crm-svc-cargo";
                voirCargo.href = String(o.cargoHref);
                voirCargo.appendChild(icone("arrowR"));
                voirCargo.appendChild(document.createTextNode("Aller sur la page du cargo"));
                voirCargo.setAttribute("aria-label", "Aller sur la page du cargo");
                barreContact.appendChild(voirCargo);
            }
            article.appendChild(barreContact);
        }
        return article;
    }

    /* Demande « Je suis interesse » : met en forme ce que le client veut
       envoyer et le service choisi. Gabarit unique pour le message envoye au
       cargo (profil / lien client) et pour son affichage dans le chat.
       Pas de ligne Dimensions : elle n'est ni demandee ni affichee. */
    function nombreFr(n) {
        var arrondi = Math.round(n * 100) / 100;
        if (Math.abs(arrondi - Math.round(arrondi)) < 1e-9) {
            return String(Math.round(arrondi)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
        }
        var parties = arrondi.toFixed(2).replace(".", ",").split(",");
        parties[0] = parties[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
        return parties.join(",");
    }

    function demandeService(service, objet, quantite, unite, inconnu) {
        var s = service || {};
        var colis = String(objet || "").replace(/\s+/g, " ").trim().replace(/[.\s]+$/, "");
        if (!colis) colis = "non précisé";
        var volume = unite === "cbm";
        var q = Number(quantite);
        var qOk = !inconnu && Number.isFinite(q) && q > 0;
        var poids = qOk ? "environ " + nombreFr(q) + (volume ? " cbm" : " kg") : "non précisé";
        var estimation = "à confirmer";
        var prix = Number(s.prix);
        if (qOk && Number.isFinite(prix) && prix > 0) {
            estimation = nombreFr(prix * q) + " " + symboleDevise(s.devise);
            var duree = Number(s.duree_jours);
            if (Number.isFinite(duree) && duree > 0) {
                estimation += " · " + duree + (duree > 1 ? " jours" : " jour");
            }
        }
        var livraison = String(s.arrivee_pays || "").trim() || "non précisée";
        // Dimensions : jamais demandees au client ; ligne affichee avec la
        // valeur fixe de la maquette (« non précisées »).
        var dimensions = "non précisées";
        var texte = "Nouvelle demande\nColis\n" + colis + "\nPoids\n" + poids
            + "\nEstimation\n" + estimation + "\nLivraison\n" + livraison
            + "\nDimensions\n" + dimensions;
        return { colis: colis, poids: poids, estimation: estimation, livraison: livraison,
                 dimensions: dimensions, texte: texte };
    }

    window.CCCRarte = {
        creer: creer,
        majFleches: majFleches,
        symboleDevise: symboleDevise,
        demandeService: demandeService
    };
})();
