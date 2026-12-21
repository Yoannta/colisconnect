/* ============================================================
   profil-voyageur.js — page profil d'un voyageur
   Affiche : identité + statut de vérification, note moyenne, puis
   en accordéons fermés par défaut : toutes les notes reçues, ses
   services (cargo), et SON voyage / ses offres (la carte du site,
   à l'identique), enfin un bouton pour le contacter.
   ============================================================ */
(function () {
  "use strict";

  const conteneur = document.getElementById("profil-contenu");
  const echap = (v) => String(v === undefined || v === null ? "" : v)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

  function initiales(nom) {
    const mots = String(nom || "").trim().split(/\s+/).filter(Boolean);
    if (!mots.length) return "CC";
    if (mots.length === 1) return mots[0].slice(0, 2).toUpperCase();
    return (mots[0][0] + mots[1][0]).toUpperCase();
  }

  function etoiles(note) {
    const pleines = Math.round(Number(note) || 0);
    let html = "";
    for (let i = 1; i <= 5; i++) {
      html += i <= pleines ? "★" : '<span class="vide">★</span>';
    }
    return html;
  }

  function dateLisible(valeur) {
    if (!valeur) return "";
    const d = new Date(valeur);
    if (isNaN(d.getTime())) return echap(valeur);
    return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
  }

  function messageErreur(texte) {
    conteneur.innerHTML = '<div class="profil-vide">' + echap(texte) + "</div>";
  }

  /* Même accordéon que « Mes historiques » du dashboard : bouton replié par
     défaut (aria-expanded=false) et corps masqué jusqu'au clic. */
  function accordeon(idCorps, titre, contenu) {
    return '<section class="profil-section profil-acc">' +
      '<h2 class="profil-acc-titre"><button class="cc-acc-toggle" type="button" data-profil-acc-toggle aria-expanded="false" aria-controls="' + idCorps + '">' +
      '<span class="cc-acc-title">' + echap(titre) + "</span>" +
      '<svg class="cc-acc-chevron" viewBox="0 0 24 24" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>' +
      "</button></h2>" +
      '<div class="cc-acc-body" id="' + idCorps + '" hidden>' + contenu + "</div>" +
      "</section>";
  }

  function badgeVerifie(profil) {
    const statut = String(profil.kyc_status || "").toLowerCase();
    const verifie = profil.is_verified === true || statut === "approved" || statut === "verifie";
    if (verifie) {
      return '<span class="profil-badge verifie">' +
        '<svg viewBox="0 0 36 40" aria-hidden="true"><path d="M18 2.5 32 8v10.3c0 8.5-5.7 15.2-14 18.9C9.7 33.5 4 26.8 4 18.3V8l14-5.5z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"></path><path d="M15.6 22.4 12 18.8l-2 2 5.6 5.6L26.8 15.2l-2-2z" fill="currentColor"></path></svg>' +
        "Vérifié</span>";
    }
    return '<span class="profil-badge non-verifie">Pas encore vérifié</span>';
  }

  const DEMO = {
    profil: { id: "demo", full_name: "Yoann Tato", profile_photo: "", is_verified: true,
              kyc_status: "approved", country: "Côte d'Ivoire", profile_type: "voyageur" },
    voyage: { id: 999999, user_id: "demo", origin: "Chine", destination: "Côte d'Ivoire",
              origin_country_code: "CN", destination_country_code: "CI",
              city_origin: "Guangzhou", city_destination: "Abidjan", departure_date: "2026-10-25",
              available_kg: 25, price_per_kg: 12, base_currency: "EUR", status: "active",
              rating: 4.6, reviews: 12 },
    avis: [
      { id: 1, rating: 5, comment: "Colis arrivé intact, très bonne communication.", created_at: "2026-09-28", reviewer_name: "Awa K." },
      { id: 2, rating: 4, comment: "Un jour de retard mais prévenu à temps.", created_at: "2026-08-14", reviewer_name: "Serge A." }
    ]
  };

  async function charger() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    const demo = params.get("demo") === "1";
    if (!id && !demo) { messageErreur("Aucun profil demandé. Revenez à la liste des trajets."); return; }

    const sb = window.ccSupabase;
    if (!sb) { messageErreur("Connexion indisponible. Rechargez la page."); return; }

    // La lecture des profils est réservée aux membres connectés (règle du site).
    if (!demo) {
      try {
        const { data: { session } } = await sb.auth.getSession();
        if (!session) {
          conteneur.innerHTML = '<div class="profil-vide">Connectez-vous pour voir ce profil voyageur.' +
            '<br><br><a class="profil-retour" href="auth.html">Se connecter</a></div>';
          return;
        }
      } catch (e) { /* on continue : la lecture tranchera */ }
    }

    let profil = null;
    if (demo) {
      profil = DEMO.profil;
    } else
    try {
      const { data, error } = await sb.from("profiles")
        .select("id, full_name, profile_photo, is_verified, kyc_status, country, profile_type, role, created_at")
        .eq("id", id).maybeSingle();
      if (error) throw error;
      profil = data;
    } catch (e) {
      messageErreur("Profil introuvable.");
      return;
    }
    if (!profil) { messageErreur("Ce profil n'existe pas ou n'est plus disponible."); return; }

    // --- ses trajets : on garde celui à venir le plus proche = « voyage disponible » ---
    let offres = [];
    if (demo) {
      offres = [DEMO.voyage];
    } else
    try {
      const { data } = await sb.from("offers")
        .select("*")
        .eq("user_id", id).eq("status", "active").order("departure_date", { ascending: true });
      // Seules les offres EN LIGNE appartiennent au profil public. Les annonces archivees
      // (supprimees par leur auteur) et expirees ne doivent jamais reapparaitre ici.
      offres = (data || []).filter((o) => String(o.status || "").toLowerCase() === "active");
    } catch (e) { offres = []; }

    // --- ses demandes de trajet (parcel_requests) : elles doivent apparaitre ici
    // aussi, pas seulement dans la recherche (bug signale par Yoyo).
    let demandes = [];
    if (!demo) {
      try {
        const { data } = await sb.from("parcel_requests")
          .select("*")
          .eq("user_id", id)
          .order("created_at", { ascending: false })
          .limit(10);
        demandes = (data || []).filter((d) => {
          const st = String(d.status || "").toLowerCase();
          return st !== "archived" && st !== "deleted" && st !== "cancelled" && st !== "annule";
        });
        // Les demandes ne stockent pas le code pays : on le resout ici pour que
        // les drapeaux s'affichent (meme source que la page de recherche).
        const getCode = window.CCCommon && window.CCCommon._getCountryCode;
        if (typeof getCode === "function") {
          for (const d of demandes) {
            try { d.originCountryCode = (await getCode(d.origin)) || ""; } catch (e) { /* ignore */ }
            try { d.destCountryCode = (await getCode(d.destination)) || ""; } catch (e) { /* ignore */ }
          }
        }
      } catch (e) { demandes = []; }
    }

    const aujourdhui = new Date(); aujourdhui.setHours(0, 0, 0, 0);
    const aVenir = offres.filter((o) => {
      const d = o.departure_date ? new Date(o.departure_date) : null;
      return d && d >= aujourdhui;
    });
    const voyage = aVenir[0] || offres[0] || null;

    // --- note moyenne : moyenne pondérée des notes de ses trajets ---
    let sommeNotes = 0, totalAvis = 0;
    offres.forEach((o) => {
      const n = Number(o.rating) || 0;
      const c = Number(o.reviews) || 0;
      if (n > 0 && c > 0) { sommeNotes += n * c; totalAvis += c; }
    });
    const moyenne = totalAvis > 0 ? (sommeNotes / totalAvis) : 0;

    // --- les notes reçues (table dédiée si elle existe) ---
    let avis = [];
    if (demo) {
      avis = DEMO.avis;
    } else
    try {
      const { data } = await sb.from("reviews")
        .select("id, rating, comment, created_at, reviewer_id, reviewer_name")
        .eq("target_user_id", id).order("created_at", { ascending: false }).limit(50);
      avis = data || [];
    } catch (e) { avis = []; }

    // --- nature du profil : les cargos publient plusieurs offres ---
    const estCargo = /cargo/i.test(String(profil.profile_type || profil.role || ""));

    // --- ses services (cargo) : même lecture publique que la page client ---
    let servicesCargo = [];
    if (estCargo && !demo) {
      try {
        const { data, error } = await sb.rpc("cc_crm_services_public", { p_cargo: id });
        if (error) throw error;
        const paquet = Array.isArray(data) ? data[0] : data;
        servicesCargo = paquet && Array.isArray(paquet.services) ? paquet.services : [];
      } catch (e) { servicesCargo = []; }
    }

    // --- en-tête ---
    const nom = profil.full_name || "Voyageur";
    const photo = profil.profile_photo ? echap(profil.profile_photo) : "";
    const avatar = photo
      ? '<img class="profil-avatar" src="' + photo + '" alt="">'
      : '<div class="profil-avatar">' + echap(initiales(nom)) + "</div>";
    const type = String(profil.profile_type || profil.role || "voyageur").toLowerCase();

    let html = '<section class="profil-entete">' + avatar +
      '<div class="profil-identite">' +
      '<h1 class="profil-nom">' + echap(nom) + "</h1>" +
      '<div class="profil-type">' + (estCargo ? "Cargo" : "Voyageur") +
      (profil.country ? " · " + echap(profil.country) : "") + "</div>" +
      badgeVerifie(profil) +
      "</div></section>";

    // --- note moyenne ---
    if (totalAvis > 0) {
      html += '<section class="profil-note">' +
        '<div class="profil-note-chiffre">' + moyenne.toFixed(1) + "</div>" +
        '<div class="profil-note-sur">/ 5</div>' +
        '<div class="profil-etoiles" aria-hidden="true">' + etoiles(moyenne) + "</div>" +
        '<div class="profil-note-detail">' + totalAvis + " avis</div>" +
        "</section>";
    }

    // --- toutes les notes (accordéon fermé par défaut) ---
    let corpsNotes = "";
    if (avis.length) {
      corpsNotes = '<div class="profil-avis">' + avis.map((a) =>
        '<article class="profil-avis-item">' +
        '<div class="profil-avis-tete">' +
        '<span class="profil-avis-auteur">' + echap(a.reviewer_name || "Client") + "</span>" +
        '<span class="profil-avis-date">' + dateLisible(a.created_at) + "</span>" +
        "</div>" +
        '<div class="profil-avis-etoiles">' + etoiles(a.rating) + "</div>" +
        (a.comment ? '<p class="profil-avis-texte">' + echap(a.comment) + "</p>" : "") +
        "</article>").join("") + "</div>";
    } else {
      corpsNotes = '<div class="profil-vide">Aucun avis détaillé pour le moment.</div>';
    }
    html += accordeon("profil-notes-corps", "Toutes les notes", corpsNotes);

    // --- services du cargo : entre les notes et les offres (accordéon fermé) ---
    if (estCargo) {
      const corpsServices = servicesCargo.length
        ? '<div class="profil-services crm-services-list" id="profil-services-liste"></div>'
        : '<div class="profil-vide">Ce cargo n\'a aucun service pour le moment.</div>';
      html += accordeon("profil-services-corps", "Ses services", corpsServices);
    }

    // --- offres : UNE carte pour un voyageur, TOUTES pour un cargo (accordéon fermé) ---
    const listeCartes = estCargo ? offres : (voyage ? [voyage] : []);
    let corpsOffres = "";
    if (listeCartes.length) {
      const cartes = listeCartes.map((o) => {
        const offreCarte = Object.assign({}, o, {
          ownerName: nom,
          ownerProfilePhoto: profil.profile_photo || "",
          ownerIsVerified: profil.is_verified === true,
          user_id: id
        });
        return window.CCOfferCard && window.CCOfferCard.html
          ? window.CCOfferCard.html(offreCarte, {
              currentUserId: (window.CCCommon && window.CCCommon.state && window.CCCommon.state.user && window.CCCommon.state.user.id) || null,
              ownerNameFallback: nom,
              ownerPhotoFallback: profil.profile_photo || "",
              ownerVerifiedFallback: profil.is_verified === true,
              dataAttr: 'data-contacter-offre="' + echap(o.id) + '"',
              ariaLabel: estCargo ? "Contacter ce cargo" : "Contacter ce voyageur"
            })
          : "";
      }).join("");
      corpsOffres = '<div class="cards-list">' + cartes + "</div>";
    } else {
      corpsOffres = '<div class="profil-vide">' +
        (estCargo ? "Ce cargo n\'a aucune offre en ligne pour le moment."
                  : "Ce voyageur n\'a pas de voyage disponible pour le moment.") + "</div>";
    }
    html += accordeon("profil-offres-corps", estCargo ? "Ses offres" : "Voyage disponible", corpsOffres);

    // --- ses demandes de trajet : MEMES cartes que la page de recherche (accordéon fermé) ---
    let corpsDemandes = "";
    if (demandes.length) {
      const composant = window.CCResultsCard;
      if (composant && typeof composant.demand === "function") {
        const cartes = demandes.map((d) => {
          try {
            // userId = l'utilisateur CONNECTE (et non le proprietaire du profil) :
            // sinon toutes les demandes s'afficheraient comme « ma demande ».
            const moi = (window.CCCommon && window.CCCommon.state && window.CCCommon.state.user && window.CCCommon.state.user.id) || null;
            // Meme devise d'affichage que la recherche (celle du visiteur).
            const devise = (window.CCCommon && window.CCCommon.state && window.CCCommon.state.userCurrency) || d.currency || "EUR";
            // La demande vient d'un `select *` : elle n'a pas le bloc `owner` que
            // l'API de la recherche joint. Sans lui, la carte afficherait
            // « Demandeur » sans photo. On le reconstitue avec le profil consulte.
            const enrichie = Object.assign({}, d, {
              owner: {
                full_name: nom,
                profile_photo: profil.profile_photo || "",
                is_verified: profil.is_verified === true
              },
              ownerName: nom,
              ownerProfilePhoto: profil.profile_photo || "",
              ownerIsVerified: profil.is_verified === true
            });
            return composant.demand(enrichie, { currency: devise, userId: moi });
          } catch (e) { return ""; }
        }).join("");
        corpsDemandes = '<div class="profil-demandes cc-card-grid cc-card-grid--inner cards-list cards-list--cc3">' + cartes + "</div>";
      } else {
        corpsDemandes = '<div class="profil-vide">Impossible d\'afficher les demandes pour le moment.</div>';
      }
    } else {
      corpsDemandes = '<div class="profil-vide">Aucune demande en cours pour le moment.</div>';
    }
    html += accordeon("profil-demandes-corps", "Ses demandes", corpsDemandes);

    // --- bouton du bas : contacter le voyageur ---
    const idOffre = voyage ? echap(voyage.id) : "";
    html += '<button class="profil-contacter-bas" id="profil-contacter"' +
      (voyage ? ' data-offre="' + idOffre + '"' : " disabled") + ">" +
      '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M23.7 8C14 8 6.1 14.5 6.1 22.5c0 4.7 2.8 8.9 7.1 11.5l-1.1 6.1 7-3.7c1.5.4 3 .6 4.6.6 9.7 0 17.6-6.5 17.6-14.5S33.4 8 23.7 8z"></path></svg>' +
      (voyage ? (estCargo ? "Contacter le cargo" : "Contacter le voyageur") : (estCargo ? "Aucune offre disponible" : "Aucun voyage disponible")) + "</button>";

    conteneur.innerHTML = html;

    // --- cartes de services du cargo : même carte que le CRM, sans actions ---
    const listeServices = document.getElementById("profil-services-liste");
    if (listeServices) {
      if (window.CCCRarte && typeof window.CCCRarte.creer === "function") {
        servicesCargo.forEach((s) => listeServices.appendChild(window.CCCRarte.creer(s, {
          onContact: function () { ouvrirDiscussion(voyage ? voyage.id : ""); },
          contactDisabled: !voyage
        })));
      } else {
        listeServices.innerHTML = '<div class="profil-vide">Impossible d\'afficher les services pour le moment.</div>';
      }
    }

    // --- accordéons du profil : fermés par défaut, ouverts / fermés au clic ---
    conteneur.querySelectorAll("[data-profil-acc-toggle]").forEach(function (bouton) {
      bouton.addEventListener("click", function () {
        const corps = document.getElementById(bouton.getAttribute("aria-controls") || "");
        if (!corps) return;
        const ouvert = bouton.getAttribute("aria-expanded") !== "true";
        bouton.setAttribute("aria-expanded", String(ouvert));
        corps.hidden = !ouvert;
      });
    });

    // --- depliant « Voir tous les colis » des cartes de demande ---
    conteneur.addEventListener("click", function (ev) {
      const bascule = ev.target.closest("[data-demand-expand]");
      if (!bascule) return;
      const grille = bascule.closest(".cc3-special-grid");
      const ouvert = grille ? grille.classList.toggle("expanded") : false;
      bascule.setAttribute("aria-expanded", ouvert ? "true" : "false");
      const libelle = bascule.querySelector(".cc3-toggle-label");
      if (libelle) libelle.textContent = ouvert ? "Voir moins" : (libelle.dataset.initial || "Voir tous les colis");
    });

    // --- drapeaux des cartes de demande : le code pays n'est pas stocke, on le
    //     resout a partir du nom affiche (meme source que la recherche) ---
    (function poserDrapeaux(racine) {
      const getCode = window.CCCommon && window.CCCommon._getCountryCode;
      if (!racine || typeof getCode !== "function") return;
      // Cartes cc3 (offres/demandes de la refonte) : pas d'attribut, on lit le pays
      // affiche a cote du drapeau.
      racine.querySelectorAll(".cc3-route").forEach(function (route) {
        const places = route.querySelectorAll(".cc3-place");
        const drapeaux = route.querySelectorAll(".cc3-flag");
        places.forEach(function (place, index) {
          const flag = drapeaux[index];
          if (!flag || flag.classList.contains("fi")) return;
          const el = place.querySelector(".cc3-country");
          const pays = el ? el.textContent.trim() : "";
          if (!pays) return;
          getCode(pays).then(function (code) {
            if (flag.isConnected && /^[A-Za-z]{2}$/.test(String(code || ""))) {
              flag.classList.add("fi", "fis", "fi-" + String(code).toLowerCase());
            }
          }).catch(function () { /* ignore */ });
        });
      });
      racine.querySelectorAll(".cc-flag[data-flag-country]").forEach(function (flag) {
        if (flag.classList.contains("fi")) return;
        const pays = flag.getAttribute("data-flag-country");
        if (!pays) return;
        getCode(pays).then(function (code) {
          if (flag.isConnected && /^[A-Za-z]{2}$/.test(String(code || ""))) {
            flag.classList.add("fi", "fis", "fi-" + String(code).toLowerCase());
          }
        }).catch(function () { /* pays inconnu : drapeau laisse vide */ });
      });
    })(conteneur);

    // --- contacts : la carte et le bouton du bas ouvrent la même discussion ---
    function ouvrirDiscussion(idOffreChoisi) {
      if (!idOffreChoisi) return;
      window.location.href = "chat.html?offerId=" + encodeURIComponent(String(idOffreChoisi));
    }
    conteneur.addEventListener("click", function (ev) {
      const boutonCarte = ev.target.closest("[data-contacter-offre]");
      if (boutonCarte) {
        ev.preventDefault();
        ouvrirDiscussion(boutonCarte.getAttribute("data-contacter-offre"));
        return;
      }
      const boutonBas = ev.target.closest("#profil-contacter");
      if (boutonBas && boutonBas.getAttribute("data-offre")) {
        ouvrirDiscussion(boutonBas.getAttribute("data-offre"));
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", charger);
  } else {
    charger();
  }
})();
