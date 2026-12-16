(() => {
    const PROTECTED_PAGES = new Set([
        "results.html",
        "result.html",
        "post_trip.html",
        "proposer.html",
        "chat.html",
        "messages.html",
        "dashboard.html",
        "admin.html",
        "partner.html"
    ]);

    const PROFILE_REQUIRED_PAGES = new Set([
        "post_trip.html",
        "proposer.html"
    ]);

    // [MULTI-CURRENCY] Taux de change — chargés depuis Supabase au démarrage
    // Objet vide initial, loadExchangeRates() le remplit depuis la table exchange_rates
    // Fallback minimal si Supabase est indisponible (défini dans loadExchangeRates)
    const EXCHANGE_RATES = {
        EUR: 1  // Pivot : toutes les devises sont exprimées en EUR
    };

    const COUNTRY_CURRENCIES = {
        // Afrique de l'Ouest (XOF)
        "Bénin": "XOF", "Burkina Faso": "XOF", "Côte d'Ivoire": "XOF", "Guinée-Bissau": "XOF", "Mali": "XOF", "Niger": "XOF", "Sénégal": "XOF", "Togo": "XOF",
        // Afrique Centrale (XAF)
        "Cameroun": "XAF", "République centrafricaine": "XAF", "République du Congo": "XAF", "Gabon": "XAF", "Guinée équatoriale": "XAF", "Tchad": "XAF",
        // Afrique du Nord
        "Algérie": "DZD", "Égypte": "EGP", "Libye": "LYD", "Maroc": "MAD", "Tunisie": "TND", "Sahara occidental": "MAD",
        // Reste de l'Afrique
        "Afrique du Sud": "ZAR", "Angola": "AOA", "Botswana": "BWP", "Burundi": "BIF", "Cap-Vert": "CVE", "Comores": "KMF", "Djibouti": "DJF", "Érythrée": "ERN", "Éthiopie": "ETB", "Gambie": "GMD", "Ghana": "GHS", "Guinée": "GNF", "Kenya": "KES", "Lesotho": "LSL", "Liberia": "LRD", "Madagascar": "MGA", "Malawi": "MWK", "Maurice": "MUR", "Mauritanie": "MRU", "Mozambique": "MZN", "Namibie": "NAD", "Nigeria": "NGN", "Ouganda": "UGX", "Rwanda": "RWF", "Sao Tomé-et-Principe": "STN", "Seychelles": "SCR", "Sierra Leone": "SLL", "Somalie": "SOS", "Soudan": "SDG", "Soudan du Sud": "SSP", "Eswatini": "SZL", "Tanzanie": "TZS", "Zambie": "ZMW", "Zimbabwe": "ZWL", "République démocratique du Congo": "CDF",
        // Europe (Euro)
        "Allemagne": "EUR", "Andorre": "EUR", "Autriche": "EUR", "Belgique": "EUR", "Chypre": "EUR", "Croatie": "EUR", "Espagne": "EUR", "Estonie": "EUR", "Finlande": "EUR", "France": "EUR", "Grèce": "EUR", "Irlande": "EUR", "Italie": "EUR", "Lettonie": "EUR", "Lituanie": "EUR", "Luxembourg": "EUR", "Malte": "EUR", "Monaco": "EUR", "Monténégro": "EUR", "Pays-Bas": "EUR", "Portugal": "EUR", "Saint-Marin": "EUR", "Slovaquie": "EUR", "Slovénie": "EUR", "Vatican": "EUR",
        // Reste de l'Europe
        "Albanie": "ALL", "Arménie": "AMD", "Azerbaïdjan": "AZN", "Biélorussie": "BYN", "Bosnie-Herzégovine": "BAM", "Bulgarie": "BGN", "Danemark": "DKK", "Géorgie": "GEL", "Hongrie": "HUF", "Islande": "ISK", "Kazakhstan": "KZT", "Kosovo": "EUR", "Liechtenstein": "CHF", "Macédoine du Nord": "MKD", "Moldavie": "MDL", "Norvège": "NOK", "Pologne": "PLN", "Roumanie": "RON", "Royaume-Uni": "GBP", "Russie": "RUB", "Serbie": "RSD", "Suède": "SEK", "Suisse": "CHF", "République tchèque": "CZK", "Turquie": "TRY", "Ukraine": "UAH",
        // Moyen-Orient
        "Arabie Saoudite": "SAR", "Bahreïn": "BHD", "Émirats Arabes Unis": "AED", "Irak": "IQD", "Iran": "IRR", "Israël": "ILS", "Jordanie": "JOD", "Koweït": "KWD", "Liban": "LBP", "Oman": "OMR", "Palestine": "ILS", "Qatar": "QAR", "Syrie": "SYP", "Yémen": "YER",
        // Asie
        "Afghanistan": "AFN", "Bangladesh": "BDT", "Bhoutan": "BTN", "Birmanie": "MMK", "Brunei": "BND", "Cambodge": "KHR", "Chine": "CNY", "Chili": "CLP", "Corée du Nord": "KPW", "Corée du Sud": "KRW", "Hong Kong": "HKD", "Inde": "INR", "Indonésie": "IDR", "Japon": "JPY", "Kirghizistan": "KGS", "Laos": "LAK", "Macao": "MOP", "Malaisie": "MYR", "Maldives": "MVR", "Mongolie": "MNT", "Népal": "NPR", "Ouzbékistan": "UZS", "Pakistan": "PKR", "Philippines": "PHP", "Singapour": "SGD", "Sri Lanka": "LKR", "Tadjikistan": "TJS", "Taïwan": "TWD", "Thaïlande": "THB", "Timor oriental": "USD", "Turkménistan": "TMT", "Vietnam": "VND",
        // Amériques (Nord & Central)
        "Antigua-et-Barbuda": "XCD", "Bahamas": "BSD", "Barbade": "BBD", "Belize": "BZD", "Canada": "CAD", "Costa Rica": "CRC", "Cuba": "CUP", "Dominique": "XCD", "États-Unis": "USD", "Grenade": "XCD", "Guatemala": "GTQ", "Haïti": "HTG", "Honduras": "HNL", "Jamaïque": "JMD", "Mexique": "MXN", "Nicaragua": "NIO", "Panama": "USD", "République dominicaine": "DOP", "Saint-Kitts-et-Nevis": "XCD", "Sainte-Lucie": "XCD", "Saint-Vincent-et-les Grenadines": "XCD", "Salvador": "USD", "Trinité-et-Tobago": "TTD",
        // Amérique du Sud
        "Argentine": "ARS", "Bolivie": "BOB", "Brésil": "BRL", "Chili": "CLP", "Colombie": "COP", "Équateur": "USD", "Guyana": "GYD", "Paraguay": "PYG", "Pérou": "PEN", "Suriname": "SRD", "Uruguay": "UYU", "Venezuela": "VES",
        // Océanie
        "Australie": "AUD", "Fidji": "FJD", "Îles Marshall": "USD", "Kiribati": "AUD", "Micronésie": "USD", "Nauru": "AUD", "Nouvelle-Zélande": "NZD", "Palaos": "USD", "Papouasie-Nouvelle-Guinée": "PGK", "Salomon": "SBD", "Samoa": "WST", "Tonga": "TOP", "Tuvalu": "AUD", "Vanuatu": "VUV"
    };

    const COUNTRY_CALLING_CODES = {
        // Afrique de l'Ouest
        "Bénin": "+229", "Burkina Faso": "+226", "Côte d'Ivoire": "+225", "Guinée-Bissau": "+245", "Mali": "+223", "Niger": "+227", "Sénégal": "+221", "Togo": "+228",
        // Afrique Centrale
        "Cameroun": "+237", "République centrafricaine": "+236", "République du Congo": "+242", "Gabon": "+241", "Guinée équatoriale": "+240", "Tchad": "+235",
        // Afrique du Nord
        "Algérie": "+213", "Égypte": "+20", "Libye": "+218", "Maroc": "+212", "Tunisie": "+216", "Sahara occidental": "+212",
        // Reste de l'Afrique
        "Afrique du Sud": "+27", "Angola": "+244", "Botswana": "+267", "Burundi": "+257", "Cap-Vert": "+238", "Comores": "+269", "Djibouti": "+253", "Érythrée": "+291", "Éthiopie": "+251", "Gambie": "+220", "Ghana": "+233", "Guinée": "+224", "Kenya": "+254", "Lesotho": "+266", "Liberia": "+231", "Madagascar": "+261", "Malawi": "+265", "Maurice": "+230", "Mauritanie": "+222", "Mozambique": "+258", "Namibie": "+264", "Nigeria": "+234", "Ouganda": "+256", "Rwanda": "+250", "Sao Tomé-et-Principe": "+239", "Seychelles": "+248", "Sierra Leone": "+232", "Somalie": "+252", "Soudan": "+249", "Soudan du Sud": "+211", "Eswatini": "+268", "Tanzanie": "+255", "Zambie": "+260", "Zimbabwe": "+263", "République démocratique du Congo": "+243",
        // Europe
        "Allemagne": "+49", "Andorre": "+376", "Autriche": "+43", "Belgique": "+32", "Chypre": "+357", "Croatie": "+385", "Espagne": "+34", "Estonie": "+372", "Finlande": "+358", "France": "+33", "Grèce": "+30", "Irlande": "+353", "Italie": "+39", "Lettonie": "+371", "Lituanie": "+370", "Luxembourg": "+352", "Malte": "+356", "Monaco": "+377", "Monténégro": "+382", "Pays-Bas": "+31", "Portugal": "+351", "Saint-Marin": "+378", "Slovaquie": "+421", "Slovénie": "+386", "Vatican": "+379",
        "Albanie": "+355", "Arménie": "+374", "Azerbaïdjan": "+994", "Biélorussie": "+375", "Bosnie-Herzégovine": "+387", "Bulgarie": "+359", "Danemark": "+45", "Géorgie": "+995", "Hongrie": "+36", "Islande": "+354", "Kazakhstan": "+7", "Kosovo": "+383", "Liechtenstein": "+423", "Macédoine du Nord": "+389", "Moldavie": "+373", "Norvège": "+47", "Pologne": "+48", "Roumanie": "+40", "Royaume-Uni": "+44", "Russie": "+7", "Serbie": "+381", "Suède": "+46", "Suisse": "+41", "République tchèque": "+420", "Turquie": "+90", "Ukraine": "+380",
        // Moyen-Orient
        "Arabie Saoudite": "+966", "Bahreïn": "+973", "Émirats Arabes Unis": "+971", "Irak": "+964", "Iran": "+98", "Israël": "+972", "Jordanie": "+962", "Koweït": "+965", "Liban": "+961", "Oman": "+968", "Palestine": "+970", "Qatar": "+974", "Syrie": "+963", "Yémen": "+967",
        // Asie
        "Afghanistan": "+93", "Bangladesh": "+880", "Bhoutan": "+975", "Birmanie": "+95", "Brunei": "+673", "Cambodge": "+855", "Chine": "+86", "Corée du Nord": "+850", "Corée du Sud": "+82", "Hong Kong": "+852", "Inde": "+91", "Indonésie": "+62", "Japon": "+81", "Kirghizistan": "+996", "Laos": "+856", "Macao": "+853", "Malaisie": "+60", "Maldives": "+960", "Mongolie": "+976", "Népal": "+977", "Ouzbékistan": "+998", "Pakistan": "+92", "Philippines": "+63", "Singapour": "+65", "Sri Lanka": "+94", "Tadjikistan": "+992", "Taïwan": "+886", "Thaïlande": "+66", "Timor oriental": "+670", "Turkménistan": "+993", "Vietnam": "+84",
        // Amériques
        "Antigua-et-Barbuda": "+1-268", "Bahamas": "+1-242", "Barbade": "+1-246", "Belize": "+501", "Canada": "+1", "Costa Rica": "+506", "Cuba": "+53", "Dominique": "+1-767", "États-Unis": "+1", "Grenade": "+1-473", "Guatemala": "+502", "Haïti": "+509", "Honduras": "+504", "Jamaïque": "+1-876", "Mexique": "+52", "Nicaragua": "+505", "Panama": "+507", "République dominicaine": "+1-809", "Saint-Kitts-et-Nevis": "+1-869", "Sainte-Lucie": "+1-758", "Saint-Vincent-et-les Grenadines": "+1-784", "Salvador": "+503", "Trinité-et-Tobago": "+1-868",
        "Argentine": "+54", "Bolivie": "+591", "Brésil": "+55", "Chili": "+56", "Colombie": "+57", "Équateur": "+593", "Guyana": "+592", "Paraguay": "+595", "Pérou": "+51", "Suriname": "+597", "Uruguay": "+598", "Venezuela": "+58",
        // Océanie
        "Australie": "+61", "Fidji": "+679", "Îles Marshall": "+692", "Kiribati": "+686", "Micronésie": "+691", "Nauru": "+674", "Nouvelle-Zélande": "+64", "Palaos": "+680", "Papouasie-Nouvelle-Guinée": "+675", "Salomon": "+677", "Samoa": "+685", "Tonga": "+676", "Tuvalu": "+688", "Vanuatu": "+678"
    };

    const COUNTRY_OPTIONS = Object.keys(COUNTRY_CURRENCIES).sort((a, b) => a.localeCompare(b, "fr"));


    const state = {
        token: localStorage.getItem("cc_auth_token") || "",
        user: null,
        pendingNavigation: "",
        pendingProfileNavigation: "",
        lang: localStorage.getItem("cc_lang") || "fr"
    };

    const TRANSLATIONS = {
        fr: {
            "nav_home": "Accueil",
            "nav_explore": "Recherche",
            "nav_post": "Publier une offre",
            "nav_messages": "Messages",
            "nav_partner": "Partenaire",
            "brand_sub": "Transport de colis entre particuliers",
            "auth_login": "Login",
            "auth_logout": "Quitter",
            "hero_kicker": "Plateforme de confiance",
            "hero_title": "Trouvez des voyageurs & cargos vérifiés pour expédier vos colis en quelques clics.",
            "hero_p": "Voyageurs et cargos réunis au même endroit pour faciliter vos envois.",
            "hero_btn_find": "Trouver un voyageur / Cargo",
            "hero_btn_post": "Proposer mes kilos",
            "est_badge": "Tester mon trajet",
            "est_title": "Faire une estimation rapide",
            "est_origin": "Pays de départ",
            "est_dest": "Pays d'arrivée",
            "est_kg": "Poids (kg)",
            "est_submit": "Estimer 🚀",
            "panel_search_h2": "Rechercher un transporteur",
            "panel_search_p": "Trouvez les voyageurs actifs par destination, prix et kilos disponibles.",
            "panel_search_btn": "Aller à la recherche",
            "panel_post_h2": "Proposer votre trajet",
            "panel_post_p": "Publiez votre trajet avec vos kilos libres. Votre offre devient visible en recherche.",
            "panel_post_btn": "Publier une offre",
            "panel_chat_h2": "Discuter et confirmer",
            "panel_chat_p": "La messagerie se débloque dès qu'une réservation est créée.",
            "panel_chat_btn": "Ouvrir les messages",
            "profile_title": "Profil",
            "lang_toggle_target": "EN"
        },
        en: {
            "nav_home": "Home",
            "nav_explore": "Explore",
            "nav_post": "Post",
            "nav_messages": "Chat",
            "nav_partner": "Partner",
            "brand_sub": "Parcel transport between individuals",
            "auth_login": "Sign In",
            "auth_logout": "Log Out",
            "hero_kicker": "Trusted Platform",
            "hero_title": "Find verified travelers & cargo carriers to ship your parcels in a few clicks.",
            "hero_p": "Travelers and cargo carriers in one place to make your shipments easier.",
            "hero_btn_find": "Find a traveler / Cargo",
            "hero_btn_post": "Propose my kilos",
            "est_badge": "Test my route",
            "est_title": "Quick Estimate",
            "est_origin": "Departure country",
            "est_dest": "Arrival country",
            "est_kg": "Weight (kg)",
            "est_submit": "Estimate 🚀",
            "panel_search_h2": "Search for a carrier",
            "panel_search_p": "Find active travelers by destination, price, and available weight.",
            "panel_search_btn": "Go to search",
            "panel_post_h2": "Offer your trip",
            "panel_post_p": "Post your trip with your free kilos. Your offer becomes visible in search.",
            "panel_post_btn": "Post an offer",
            "panel_chat_h2": "Chat and confirm",
            "panel_chat_p": "Messaging unlocks as soon as a reservation is created.",
            "panel_chat_btn": "Open messages",
            "profile_title": "Profile",
            "lang_toggle_target": "FR"
        }
    };

    function applyTranslations() {
        const lang = state.lang;
        const t = TRANSLATIONS[lang];

        // Header & Nav
        const navMap = {
            "index.html": t.nav_home,
            "results.html": t.nav_explore,
            "post_trip.html": t.nav_post,
            "chat.html": t.nav_messages,
            "partner.html": t.nav_partner
        };

        document.querySelectorAll(".main-nav a, .mobile-bottom-nav a").forEach(link => {
            if (link.querySelector(".plus-btn")) return;
            const href = link.getAttribute("href") || "";
            for (const key in navMap) {
                if (href.includes(key)) {
                    const span = link.querySelector("span");
                    if (span) span.textContent = navMap[key];
                    else if (link.textContent.length < 20) link.textContent = navMap[key];
                }
            }
        });

        const brandSub = document.querySelector(".brand-sub");
        if (brandSub) brandSub.textContent = t.brand_sub;

        const loginBtn = document.getElementById("auth-open-btn");
        if (loginBtn) loginBtn.textContent = t.auth_login;

        const logoutBtn = document.getElementById("logout-btn");
        if (logoutBtn) logoutBtn.textContent = t.auth_logout;
        // DE MASQUAGE + ACTION du bouton « Quitter » du header (il restait cache :
        // aucun bouton de deconnexion visible sur le site).
        if (logoutBtn) {
            logoutBtn.classList.remove("hidden");
            logoutBtn.addEventListener("click", async () => {
                try { await window.ccSupabase?.auth?.signOut(); } catch (e) { }
                localStorage.removeItem("cc_auth_token");
                localStorage.removeItem("cc_refresh_token");
                window.location.href = "index.html";
            });
        }

        const profSpan = document.querySelector(".mob-nav-item[href*='dashboard.html'] span");
        if (profSpan) profSpan.textContent = t.profile_title;

        // Homepage Specifics
        const kicker = document.querySelector(".hero-copy .kicker");
        if (kicker) kicker.textContent = t.hero_kicker;

        const h1 = document.querySelector(".hero-copy h1");
        if (h1) h1.textContent = t.hero_title;

        /* Ligne remise le 2026-10-13 au soir (capture de reference) : le <p> sous le
           titre est de nouveau rendu, en FR comme en EN. */
        const heroP = document.querySelector(".hero-copy p");
        if (heroP) heroP.textContent = t.hero_p;

        /* ------------------------------------------------------------------
           majTexte(el, txt) : remplace UNIQUEMENT le texte d'un element,
           sans effacer ce qu'il contient deja (ex. l'icone SVG posee dans un
           bouton). Avant on utilisait el.textContent = "..." , ce qui
           supprimait le SVG du bouton (le colis et l'avion de l'accueil
           disparaissaient donc au chargement de la page).
           Le bouton contient PLUSIEURS noeuds texte quand le SVG est entoure
           de retours a la ligne : on remplit le premier noeud non vide et on
           supprime les autres, sinon le libelle s'affichait en DOUBLE.
           ------------------------------------------------------------------ */
        function majTexte(el, txt) {
            if (!el) return;
            var textes = [];
            for (var i = 0; i < el.childNodes.length; i++) {
                var n = el.childNodes[i];
                if (n.nodeType === 3 && n.nodeValue.replace(/\s/g, '') !== '') {
                    textes.push(n);
                }
            }
            if (textes.length) {
                textes[0].nodeValue = txt;
                for (var j = 1; j < textes.length; j++) {
                    el.removeChild(textes[j]);
                }
                return;
            }
            el.appendChild(document.createTextNode(txt));
        }

        const findBtn = document.querySelector(".hero-actions .btn.primary");
        if (findBtn) majTexte(findBtn, t.hero_btn_find);

        const proposeBtn = document.querySelector(".hero-actions .btn.secondary");
        if (proposeBtn) majTexte(proposeBtn, t.hero_btn_post);

        // Estimator
        const estBadge = document.querySelector(".ProactiveBadge");
        if (estBadge) estBadge.textContent = t.est_badge;

        const estTitle = document.querySelector(".estimator-title");
        if (estTitle) estTitle.textContent = t.est_title;

        const estOrigin = document.getElementById("est-origin");
        if (estOrigin) estOrigin.placeholder = t.est_origin;

        const estDest = document.getElementById("est-dest");
        if (estDest) estDest.placeholder = t.est_dest;

        const estKg = document.getElementById("est-kg");
        if (estKg) estKg.placeholder = t.est_kg;

        const estBtn = document.getElementById("est-submit-btn");
        if (estBtn) estBtn.textContent = t.est_submit;

        // Panels
        const panels = document.querySelectorAll(".panel-card");
        if (panels.length >= 3) {
            // Panel 1: Search
            panels[0].querySelector("h2").textContent = t.panel_search_h2;
            panels[0].querySelector("p").textContent = t.panel_search_p;
            panels[0].querySelector(".btn").textContent = t.panel_search_btn;

            // Panel 2: Post
            panels[1].querySelector("h2").textContent = t.panel_post_h2;
            panels[1].querySelector("p").textContent = t.panel_post_p;
            // Correction for TrustTag (contains SVG)
            const tt2 = panels[1].querySelector(".TrustTag");
            if (tt2) {
                const nodes = Array.from(tt2.childNodes);
                const textNode = nodes.find(n => n.nodeType === 3);
                if (textNode) textNode.textContent = " " + (lang === "en" ? "Secure Payment Guaranteed" : "Paiement sécurisé Garanti");
            }
            panels[1].querySelector(".btn").textContent = t.panel_post_btn;

            // Panel 3: Chat
            panels[2].querySelector("h2").textContent = t.panel_chat_h2;
            panels[2].querySelector("p").textContent = t.panel_chat_p;
            const tt3 = panels[2].querySelector(".TrustTag");
            if (tt3) {
                const nodes = Array.from(tt3.childNodes);
                const textNode = nodes.find(n => n.nodeType === 3);
                if (textNode) textNode.textContent = " " + (lang === "en" ? "Average response time: 5 min" : "Temps de réponse moyen: 5 min");
            }
            panels[2].querySelector(".btn").textContent = t.panel_chat_btn;
        }

        // Update Toggle Text
        const langToggle = document.getElementById("cc-lang-toggle");
        if (langToggle) langToggle.textContent = t.lang_toggle_target;

        document.documentElement.setAttribute("lang", lang);
    }

    function injectLanguageToggle() {
        const headerAuth = document.querySelector(".header-auth");
        if (!headerAuth) return;
        if (document.getElementById("cc-lang-toggle")) return;

        const btn = document.createElement("button");
        btn.id = "cc-lang-toggle";
        btn.className = "lang-toggle";
        btn.textContent = state.lang === "fr" ? "EN" : "FR";

        btn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            state.lang = state.lang === "fr" ? "en" : "fr";
            localStorage.setItem("cc_lang", state.lang);
            applyTranslations();
        });

        headerAuth.prepend(btn);
    }


    const ui = {
        initialized: false,
        modal: null,
        modalCard: null,
        gatePanel: null,
        formPanel: null,
        feedback: null,
        loginForm: null,
        registerForm: null,
        loginTab: null,
        registerTab: null,
        profileModal: null,
        profileMessage: null
    };

    function escapeHtml(value) {
        return String(value || "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#39;");
    }

    function normalizeText(value) {
        return String(value || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim();
    }

    /**
     * Noms et acronymes de devises (par code ISO).
     * Ce sont les acronymes utilisés DANS le pays, pas le code ISO :
     * XOF -> "FCFA" (Cote d'Ivoire, Senegal...), jamais "XOF".
     * Le code ISO reste la reference technique cote back-end / Supabase.
     */
    const CURRENCY_META = {
        XOF: { symbol: "FCFA", name: "Franc CFA (BCEAO)" },
        XAF: { symbol: "FCFA", name: "Franc CFA (BEAC)" },
        GNF: { symbol: "FG", name: "Franc guinéen" },
        NGN: { symbol: "\u20a6", name: "Naira nigérian" },
        GHS: { symbol: "GH\u20b5", name: "Cedi ghanéen" },
        CDF: { symbol: "FC", name: "Franc congolais" },
        RWF: { symbol: "FRw", name: "Franc rwandais" },
        KES: { symbol: "KSh", name: "Shilling kényan" },
        TZS: { symbol: "TSh", name: "Shilling tanzanien" },
        UGX: { symbol: "USh", name: "Shilling ougandais" },
        MAD: { symbol: "DH", name: "Dirham marocain" },
        DZD: { symbol: "DA", name: "Dinar algérien" },
        TND: { symbol: "DT", name: "Dinar tunisien" },
        EGP: { symbol: "E\u00a3", name: "Livre égyptienne" },
        ZAR: { symbol: "R", name: "Rand sud-africain" },
        MGA: { symbol: "Ar", name: "Ariary malgache" },
        ETB: { symbol: "Br", name: "Birr éthiopien" },
        MRU: { symbol: "UM", name: "Ouguiya mauritanien" },
        CVE: { symbol: "Esc", name: "Escudo cap-verdien" },
        EUR: { symbol: "\u20ac", name: "Euro" },
        USD: { symbol: "$", name: "Dollar americain" },
        GBP: { symbol: "\u00a3", name: "Livre sterling" },
        CHF: { symbol: "CHF", name: "Franc suisse" },
        CAD: { symbol: "CA$", name: "Dollar canadien" },
        CNY: { symbol: "\u00a5", name: "Yuan chinois" },
        JPY: { symbol: "\u00a5", name: "Yen japonais" },
        INR: { symbol: "\u20b9", name: "Rupie indienne" },
        BRL: { symbol: "R$", name: "Réal brésilien" },
        RUB: { symbol: "\u20bd", name: "Rouble russe" },
        TRY: { symbol: "\u20ba", name: "Livre turque" },
        AED: { symbol: "AED", name: "Dirham des Émirats" },
        SAR: { symbol: "SAR", name: "Riyal saoudien" },
        QAR: { symbol: "QR", name: "Riyal qatari" },
        MXN: { symbol: "Mex$", name: "Peso mexicain" },
        ARS: { symbol: "AR$", name: "Peso argentin" },
        COP: { symbol: "COL$", name: "Peso colombien" },
        PLN: { symbol: "z\u0142", name: "Zloty polonais" },
        SEK: { symbol: "kr", name: "Couronne suédoise" },
        NOK: { symbol: "kr", name: "Couronne norvégienne" },
        DKK: { symbol: "kr", name: "Couronne danoise" },
        AUD: { symbol: "AU$", name: "Dollar australien" },
        NZD: { symbol: "NZ$", name: "Dollar néo-zélandais" },
        KRW: { symbol: "\u20a9", name: "Won sud-coréen" },
        IDR: { symbol: "Rp", name: "Rupiah indonésienne" },
        VND: { symbol: "\u20ab", name: "Dong vietnamien" },
        THB: { symbol: "\u0e3f", name: "Baht thaïlandais" },
        MYR: { symbol: "RM", name: "Ringgit malaisien" },
        PHP: { symbol: "\u20b1", name: "Peso philippin" },
        SGD: { symbol: "S$", name: "Dollar de Singapour" },
        BDT: { symbol: "Tk", name: "Taka bangladais" },
        PKR: { symbol: "Rs", name: "Rupie pakistanaise" }
    };

    // Symbole court a afficher a cote d'un montant ("25 000 FCFA").
    // Devise absente de la table -> symbole du navigateur -> code ISO.
    function currencySymbol(code) {
        const key = String(code || "").toUpperCase();
        const meta = CURRENCY_META[key];
        if (meta) return meta.symbol;
        try {
            const part = new Intl.NumberFormat("fr-FR", {
                style: "currency", currency: key, currencyDisplay: "narrowSymbol"
            }).formatToParts(12500).find((p) => p.type === "currency");
            if (part && part.value && part.value.trim() && part.value.trim() !== key) return part.value.trim();
        } catch (e) { /* devise inconnue du navigateur */ }
        return key;
    }

    // Nom lisible ("Franc CFA (BCEAO)") pour les listes de choix.
    function currencyName(code) {
        const key = String(code || "").toUpperCase();
        const meta = CURRENCY_META[key];
        if (meta) return meta.name;
        try {
            if (typeof Intl !== "undefined" && Intl.DisplayNames) {
                const label = new Intl.DisplayNames(["fr"], { type: "currency" }).of(key);
                if (label && label !== key) return label.charAt(0).toUpperCase() + label.slice(1);
            }
        } catch (e) { /* ignore */ }
        return "Monnaie " + key;
    }

    // Libelle complet pour un choix : "Franc CFA (BCEAO) - FCFA"
    function currencyLabel(code) {
        const key = String(code || "").toUpperCase();
        const sym = currencySymbol(key);
        const name = currencyName(key);
        return sym && sym !== key ? name + " - " + sym : name;
    }

    function getSmartRoundedAmount(amount, currency) {
        currency = String(currency || "").toUpperCase();
        // Groupe 1 : Centaine supérieure (ex: Afrique de l'Ouest/Centrale)
        if (["XOF", "XAF", "GNF", "NGN", "RWF", "CDF", "MGA"].includes(currency)) {
            return Math.ceil(amount / 100) * 100;
        }
        // Groupe 2 : Unité supérieure (ex: Chine, Ghana, Maroc)
        if (["CNY", "GHS", "MAD", "ZAR", "DZD", "KES", "INR", "MUR"].includes(currency)) {
            return Math.ceil(amount);
        }
        // Groupe 3 : Précision 0.10 (ex: EUR, USD)
        if (["EUR", "USD", "GBP", "CHF", "CAD", "AUD"].includes(currency)) {
            return Math.ceil(amount * 10) / 10;
        }
        // Défaut : Entier supérieur
        return Math.ceil(amount);
    }

    function formatAmount(amount, currency) {
        const code = String(currency || "").toUpperCase();
        const rounded = getSmartRoundedAmount(amount, code);
        const isLowValue = ["XOF", "XAF", "GNF", "NGN", "RWF", "CDF", "MGA"].includes(code);

        const formatted = new Intl.NumberFormat("fr-FR", {
            minimumFractionDigits: 0,
            maximumFractionDigits: isLowValue ? 0 : 2
        }).format(rounded);

        // Devises dont le symbole se place avant le montant (affichage existant conserve)
        if (["EUR", "USD", "GBP", "CNY", "JPY"].includes(code)) {
            return currencySymbol(code) + formatted;
        }
        return formatted + " " + currencySymbol(code);
    }

    /**
     * Retourne la devise du pays de résidence de l'utilisateur connecté.
     * Utilise COUNTRY_CURRENCIES pour la correspondance pays → devise.
     * Fallback: EUR si l'utilisateur n'a pas de pays défini.
     */
    // ── DEVISE CHOISIE MANUELLEMENT (Yoyo) ──────────────────────────────────────────
    // Le choix de devise de l'utilisateur etait garde en memoire seule : au rechargement
    // de la page, l'affichage repartait sur la devise du pays de residence.
    // Ici : le choix est memorise 3 h et l'expiration est GLISSANTE (chaque visite
    // repousse le delai) -> il ne revient a la devise du pays de residence qu'apres
    // 3 h sans venir sur le site. Le pays de residence du profil n'est JAMAIS modifie.
    const CURRENCY_CHOICE_TTL_MS = 3 * 60 * 60 * 1000; // 3 heures

    function saveCurrencyChoice(code) {
        try {
            const c = String(code || "").toUpperCase();
            if (!c) { localStorage.removeItem("cc_currency_choice"); return; }
            localStorage.setItem("cc_currency_choice", JSON.stringify({ code: c, at: Date.now() }));
        } catch (e) { /* stockage indisponible */ }
    }

    function getCurrencyChoice() {
        try {
            const raw = JSON.parse(localStorage.getItem("cc_currency_choice") || "null");
            if (!raw || !raw.code) return null;
            if (Date.now() - (raw.at || 0) > CURRENCY_CHOICE_TTL_MS) {
                localStorage.removeItem("cc_currency_choice");
                return null;
            }
            raw.at = Date.now(); // delai glissant : 3 h d'inactivite reelle
            localStorage.setItem("cc_currency_choice", JSON.stringify(raw));
            return raw.code;
        } catch (e) { return null; }
    }

    function getUserCurrency() {
        // Un choix explicite encore valide (moins de 3 h) prime sur la devise du pays.
        const manual = getCurrencyChoice();
        if (manual) return manual;
        const user = state.user;
        const country = user?.country || user?.user_metadata?.country || "";
        return COUNTRY_CURRENCIES[country] || "EUR";
    }

    function convertCurrency(amount, fromCur, toCur) {
        if (fromCur === toCur) return amount;
        const fromRate = EXCHANGE_RATES[fromCur] || 1;
        const toRate = EXCHANGE_RATES[toCur] || 1;
        return amount * (toRate / fromRate);
    }

    /**
     * Charge les taux de change depuis Supabase (table exchange_rates)
     * et met à jour l'objet EXCHANGE_RATES dynamiquement.
     * Les taux hardcodés servent de fallback si Supabase est indisponible.
     * Appelé automatiquement au démarrage de l'application (non-bloquant).
     */
    async function loadExchangeRates() {
        if (!window.ccSupabase) return;
        try {
            const { data, error } = await window.ccSupabase
                .from('exchange_rates')
                .select('currency_code, rate_to_eur')
                .order('currency_code', { ascending: true });
            if (error) throw error;
            if (!data || !data.length) return;
            let updated = 0;
            for (const row of data) {
                const code = String(row.currency_code || '').toUpperCase();
                if (code && typeof row.rate_to_eur === 'number' && row.rate_to_eur > 0) {
                    EXCHANGE_RATES[code] = row.rate_to_eur;
                    updated++;
                }
            }
            console.log(`[CCCommon] Taux de change mis à jour depuis Supabase: ${updated} devises`);
        } catch (err) {
            // Fallback : taux minimaux pour que le site reste utilisable
            console.warn('[CCCommon] Supabase indisponible, fallback taux minimaux:', err.message);
            if (Object.keys(EXCHANGE_RATES).length <= 1) { // seulement EUR présent
                EXCHANGE_RATES['USD'] = 1.08;
                EXCHANGE_RATES['XOF'] = 655.957;
                EXCHANGE_RATES['XAF'] = 655.957;
                EXCHANGE_RATES['NGN'] = 1530;
                EXCHANGE_RATES['GBP'] = 0.85;
                EXCHANGE_RATES['MAD'] = 10.8;
                EXCHANGE_RATES['CNY'] = 7.82;
            }
        }
    }

    function buildApiCandidates(path) {
        const normalizedPath = String(path || "").startsWith("/") ? String(path) : `/${path}`;
        const candidates = [];
        const fallbackBase = localStorage.getItem("cc_api_base") || "http://127.0.0.1:8080";

        if (window.location.protocol !== "file:") {
            const currentPort = window.location.port;
            // Si on est sur un port qui n'est clairement pas celui du backend (8080/8090),
            // on evite d'utiliser le chemin relatif qui risque de tomber sur le serveur de preview statique.
            if (!currentPort || ["8080", "8090"].includes(currentPort)) {
                candidates.push(normalizedPath);
            }
        }

        const fallbackOrigins = [window.location.origin]; // Uniquement le domaine actuel en fallback final
        for (const origin of fallbackOrigins) {
            if (!origin) continue;
            const url = `${origin.replace(/\/$/, "")}${normalizedPath}`;
            if (!candidates.includes(url)) candidates.push(url);
        }

        return candidates;
    }

    function buildContactBlockedError(result) {
        const error = new Error("Partager des coordonnées personnelles avant paiement est interdit.");
        error.status = 400;
        error.code = "CONTACT_INFO_BLOCKED";
        error.payload = {
            code: "CONTACT_INFO_BLOCKED",
            risk: result?.risk || 0,
            flags: result?.flags || [],
            summary: result?.summary || ""
        };
        return error;
    }

    async function recentChatText(threadId, limit = 6) {
        try {
            const since = new Date(Date.now() - 2 * 60 * 1000).toISOString();
            const { data, error } = await window.ccSupabase
                .from("chat_messages")
                .select("text,created_at")
                .eq("thread_id", threadId)
                .gte("created_at", since)
                .order("created_at", { ascending: false })
                .limit(limit);
            if (error) throw error;
            return (data || []).reverse().map((row) => row.text || "").join("\n");
        } catch (error) {
            console.warn("Anti-contact recent chat lookup failed:", error.message || error);
            return "";
        }
    }

    // Un fil dont la reservation est payee : les coordonnees sont le service
    // vendu, le filtre anti-contact ne doit plus s'y appliquer.
    async function isPaidChatThread(threadId) {
        try {
            const { data, error } = await window.ccSupabase
                .from("chat_threads")
                .select("reservation_id, reservations(status)")
                .eq("id", threadId)
                .maybeSingle();
            if (error) throw error;
            const res = Array.isArray(data?.reservations) ? data.reservations[0] : data?.reservations;
            return ["paid", "voyageur_paye", "colisconnect_paye"].includes(String(res?.status || ""));
        } catch (error) {
            console.warn("Verification du paiement du fil impossible:", error.message || error);
            return false;
        }
    }

    // Texte du premier message d'un fil ouvert depuis une demande : porte le contexte de la
    // demande, faute de colonne dediee sur chat_threads (voir /api/conversations/by-request).
    function demandeContextText(demande) {
        const txt = (value) => String(value == null ? "" : value).trim();
        const label = (pays, ville) => {
            const p = txt(pays);
            const v = txt(ville);
            if (!p && !v) return "";
            return v ? `${p}${p ? " " : ""}(${v})` : p;
        };
        const from = label(demande.origin, demande.origin_city) || "origine non precisee";
        const to = label(demande.destination, demande.destination_city) || "destination non precisee";
        let texte = `Demande de transport : ${from} vers ${to}`;
        const brut = txt(demande.needed_by_date);
        if (brut) {
            let jour = brut.slice(0, 10);
            try {
                const d = new Date(`${jour}T00:00:00`);
                if (!isNaN(d.getTime())) jour = d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
            } catch (e) { /* garde la date brute */ }
            texte += ` - date limite ${jour}`;
        }
        return `Conversation ouverte depuis une demande de transport. ${texte}.`;
    }

    async function threadModerationContext(threadId) {
        try {
            const { data, error } = await window.ccSupabase
                .from("chat_threads")
                .select("id,reservation_id")
                .eq("id", threadId)
                .maybeSingle();
            if (error) throw error;
            return data || { id: threadId, reservation_id: null };
        } catch (error) {
            console.warn("Anti-contact thread context lookup failed:", error.message || error);
            return { id: threadId, reservation_id: null };
        }
    }

    async function logContactModeration({ threadId, text, result, action }) {
        try {
            const context = await threadModerationContext(threadId);
            const payload = {
                thread_id: threadId,
                reservation_id: context.reservation_id || null,
                user_id: state.user?.id || null,
                risk_level: result.riskLevel || "high",
                summary: result.summary || "Tentative de contournement anti-contact détectée.",
                flags: result.flags || [],
                is_dismissed: false,
                raw_content: text,
                normalized_content: result.normalized || "",
                action_taken: action || result.action || "blocked"
            };
            const { error } = await window.ccSupabase.from("ai_moderation_logs").insert(payload);
            if (error) throw error;
        } catch (error) {
            console.warn("Anti-contact moderation log failed:", error.message || error);
        }
    }

    // Mise en forme des offres pour la console admin (colonnes camelCase attendues).
    async function mapAdminOffers(list) {
        const rows = Array.isArray(list) ? list : [];
        const ownerIds = [...new Set(rows.map(o => o.user_id).filter(Boolean))];
        const owners = {};
        if (ownerIds.length) {
            const { data } = await window.ccSupabase.from('profiles')
                .select('id, full_name, is_verified').in('id', ownerIds);
            (data || []).forEach(p => { owners[p.id] = p; });
        }
        return rows.map(o => ({
            ...o,
            ownerName: owners[o.user_id]?.full_name || "Voyageur",
            origin: o.origin || "",
            destination: o.destination || "",
            departureDate: o.departure_date,
            pricePerKg: o.price_per_kg,
            baseCurrency: o.base_currency,
            isVerified: Boolean(owners[o.user_id]?.is_verified)
        }));
    }

    async function api(path, options = {}) {
        // [SUPABASE BRIDGE UNIVERSEL V4 - FULL CLOUD]
        if (window.ccSupabase) {
            const p = path.toLowerCase();

            // 1. AUTH
            if (p.includes("/auth/login")) {
                const { data, error } = await window.ccSupabase.auth.signInWithPassword({ email: options.body.email, password: options.body.password });
                if (error) throw error;

                // [SECURITE] Un compte suspendu (profiles.is_active = false) ne doit
                // plus pouvoir se connecter. Sans ce controle, le bouton « Suspendre »
                // de l'admin ne bloquait rien du tout.
                const { data: profile } = await window.ccSupabase
                    .from('profiles').select('*').eq('id', data.user?.id).maybeSingle();
                if (profile && profile.is_active === false) {
                    await window.ccSupabase.auth.signOut();
                    localStorage.removeItem("cc_auth_token");
                    localStorage.removeItem("cc_refresh_token");
                    throw new Error("Compte suspendu. Contactez l'administration ColisConnect.");
                }

                // On memorise aussi le refresh_token : il permet de RESTAURER la session
                // au chargement des pages (voir supabase-init.js). Sans lui, apres une
                // heure la session expire et la base refuse toute ecriture (suppression,
                // modification) alors que la lecture continue de fonctionner.
                try {
                    if (data?.session?.refresh_token) localStorage.setItem("cc_refresh_token", data.session.refresh_token);
                    if (data?.session?.access_token) localStorage.setItem("cc_auth_token", data.session.access_token);
                } catch (e) { /* stockage indisponible */ }

                const u = { ...data.user, ...data.user.user_metadata, ...(profile || {}) };
                if (u.phone_number !== undefined) u.phoneNumber = u.phone_number;
                if (u.phone_number_2 !== undefined) u.phoneNumber2 = u.phone_number_2;
                if (u.full_name !== undefined) u.fullName = u.full_name;
                if (u.profile_photo !== undefined) u.profilePhoto = u.profile_photo;
                if (u.identity_document !== undefined) u.identityDocument = u.identity_document;
                if (u.profile_type !== undefined) u.profileType = u.profile_type;
                if (u.kyc_status !== undefined) u.kycStatus = u.kyc_status;
                if (u.is_verified !== undefined) u.isVerified = u.is_verified;
                if (u.referral_code !== undefined) u.referralCode = u.referral_code;
                return { token: data.session.access_token, user: u };
            }
            if (p.includes("/auth/register")) {
                const { data, error } = await window.ccSupabase.auth.signUp({
                    email: options.body.email,
                    password: options.body.password,
                    options: {
                        data: {
                            full_name: options.body.fullName,
                            role: options.body.role || "user",
                            country: options.body.country || ""
                        }
                    }
                });
                if (error) throw error;

                const session = data.session || null;
                // Creer le profil avec profile_type = 'client' par defaut.
                // Si la confirmation d'e-mail est active, signUp ne renvoie AUCUNE
                // session : l'insertion est alors refusee par la RLS (auth.uid() vide).
                // On ne fait donc echouer l'inscription que si l'utilisateur est connecte.
                const userId = data.user?.id;
                if (userId) {
                    const { error: profileError } = await window.ccSupabase.from('profiles').upsert({
                        id: userId,
                        full_name: options.body.fullName || "",
                        email: options.body.email || "",
                        country: options.body.country || "",
                        profile_type: options.body.profile_type || "client",
                        created_at: new Date().toISOString()
                    }, { onConflict: 'id' });
                    if (profileError) {
                        if (session) throw profileError;
                        console.warn("Profil cree par le trigger Supabase (confirmation e-mail requise):", profileError.message);
                    }
                }

                if (session) {
                    try {
                        if (session.access_token) localStorage.setItem("cc_auth_token", session.access_token);
                        if (session.refresh_token) localStorage.setItem("cc_refresh_token", session.refresh_token);
                    } catch (e) { /* stockage indisponible */ }
                }

                return {
                    message: "Inscription réussie",
                    user: data.user,
                    token: session?.access_token || "",
                    refreshToken: session?.refresh_token || ""
                };
            }
            if (p.includes("/auth/me")) {
                const { data: { user }, error: authErr } = await window.ccSupabase.auth.getUser();
                if (authErr || !user) throw authErr || new Error("No user");
                const { data: profile } = await window.ccSupabase.from('profiles').select('*').eq('id', user.id).single();
                const u = { ...user, ...user.user_metadata, ...(profile || {}), id: user.id };
                if (u.is_verified !== undefined) u.isVerified = u.is_verified;
                if (u.is_active !== undefined) u.isActive = u.is_active;
                // [FIX 2026-09] La base stocke 'phone_number' mais l'UI lit 'phoneNumber'.
                // Sans ce mapping : le numero n'etait jamais reaffiche apres actualisation
                // ET le pourcentage de completion restait bloque (hasPhone=false).
                if (u.phone_number !== undefined) u.phoneNumber = u.phone_number;
                if (u.phone_number_2 !== undefined) u.phoneNumber2 = u.phone_number_2;
                if (u.identity_document !== undefined) u.identityDocument = u.identity_document;
                if (u.profile_photo !== undefined) u.profilePhoto = u.profile_photo;
                if (u.profile_type !== undefined) u.profileType = u.profile_type;
                if (u.kyc_status !== undefined) u.kycStatus = u.kyc_status;
                if (u.referral_code !== undefined) u.referralCode = u.referral_code;
                return { user: u };
            }

            // 2. PROFILE UPDATE (PATCH)
            if (p.includes("/users/me/profile") && options.method === "PATCH") {
                const mapping = {
                    fullName: 'full_name',
                    phoneNumber: 'phone_number',
                    phoneNumber2: 'phone_number_2',
                    country: 'country',
                    identityDocumentData: 'identity_document',
                    profilePhotoData: 'profile_photo',
                    profileType: 'profile_type'
                };
                const mappedBody = {};
                for (const k in options.body) { mappedBody[mapping[k] || k] = options.body[k]; }

                // Validation & règles de transition de profil type (non-regression)
                if (mappedBody.profile_type !== undefined) {
                    // Le type ACTUEL est RELU DEPUIS LA BASE (et non depuis l'etat en memoire) :
                    // sinon un profil non charge / obsolete laissait passer une retrogradation
                    // silencieuse (ex. cargo -> traveler lors d'une publication d'offre).
                    let currentType = state.user?.profile_type || null;
                    try {
                        const { data: fresh } = await window.ccSupabase
                            .from('profiles').select('profile_type').eq('id', state.user?.id).single();
                        if (fresh && fresh.profile_type) currentType = fresh.profile_type;
                    } catch (e) { /* en cas d'echec on garde la valeur en memoire */ }
                    const nextType = mappedBody.profile_type;

                    // Hierarchie metier : client(1) < traveler(2) < cargo(3).
                    const rank = { client: 1, traveler: 2, cargo: 3 };
                    const regression = (rank[nextType] || 0) < (rank[currentType] || 0);
                    if (regression) {
                        console.warn(`Non-regression: passage de ${currentType} vers ${nextType} refuse`);
                        delete mappedBody.profile_type;
                    }
                }

                let data = [];
                if (Object.keys(mappedBody).length > 0) {
                    const { data: updated, error } = await window.ccSupabase.from('profiles').update(mappedBody).eq('id', state.user?.id).select();
                    if (error) throw error;
                    data = updated;
                }

                const updatedRow = (data && data[0]) ? data[0] : {};
                // [FIX] La reponse renvoyait les colonnes brutes (phone_number, ...)
                // alors que l'UI lit phoneNumber/phoneNumber2. La progression du profil
                // restait donc bloquee apres l'enregistrement d'un premier numero.
                const mappedUser = { ...state.user, ...updatedRow };
                if (updatedRow.phone_number !== undefined) mappedUser.phoneNumber = updatedRow.phone_number;
                if (updatedRow.phone_number_2 !== undefined) mappedUser.phoneNumber2 = updatedRow.phone_number_2;
                if (updatedRow.full_name !== undefined) mappedUser.fullName = updatedRow.full_name;
                if (updatedRow.profile_photo !== undefined) mappedUser.profilePhoto = updatedRow.profile_photo;
                if (updatedRow.identity_document !== undefined) mappedUser.identityDocument = updatedRow.identity_document;
                if (updatedRow.profile_type !== undefined) mappedUser.profileType = updatedRow.profile_type;
                if (updatedRow.kyc_status !== undefined) mappedUser.kycStatus = updatedRow.kyc_status;
                if (updatedRow.is_verified !== undefined) mappedUser.isVerified = updatedRow.is_verified;
                state.user = mappedUser;
                return { success: true, user: state.user };
            }

            // 2a. PARTENAIRE (parrainage) — routes absentes du bridge cloud :
            // la page partenaire echouait silencieusement (stats jamais chargees,
            // activation -> 404 du serveur statique).
            if (p.includes("/partner/activate")) {
                const role = String(state.user?.role || "").toLowerCase();
                if (role !== "partner" && role !== "admin") {
                    throw new Error("Acces reserve aux partenaires.");
                }
                if (state.user?.referralCode || state.user?.referral_code) {
                    return { success: true, referralCode: state.user.referralCode || state.user.referral_code };
                }
                const code = "PART-" + Math.random().toString(36).slice(2, 10).toUpperCase();
                const { data, error } = await window.ccSupabase.from('profiles')
                    .update({ referral_code: code }).eq('id', state.user?.id).select('id, referral_code').single();
                if (error) throw error;
                state.user = { ...state.user, referral_code: data.referral_code, referralCode: data.referral_code };
                return { success: true, referralCode: data.referral_code };
            }
            if (p.includes("/partner/stats")) {
                const role = String(state.user?.role || "").toLowerCase();
                if (role !== "partner" && role !== "admin") {
                    throw new Error("Acces reserve aux partenaires.");
                }
                const code = state.user?.referralCode || state.user?.referral_code;
                if (!code) throw new Error("Compte partenaire non active.");
                const { data: offers, error: oErr } = await window.ccSupabase.from('offers')
                    .select('id, title, status, created_at').eq('referral_code', code);
                if (oErr) throw oErr;
                const list = offers || [];
                const ids = list.map(o => o.id);
                let activity = [];
                let totalEarnings = 0;
                if (ids.length) {
                    const { data: reservations, error: rErr } = await window.ccSupabase.from('reservations')
                        .select('id, status, proposed_price_per_kg, total_amount, created_at, user_id, offer_id')
                        .in('offer_id', ids).order('created_at', { ascending: false }).limit(200);
                    if (rErr) throw rErr;
                    const clientIds = [...new Set((reservations || []).map(r => r.user_id).filter(Boolean))];
                    const names = {};
                    if (clientIds.length) {
                        const { data: profs } = await window.ccSupabase.from('profiles')
                            .select('id, full_name').in('id', clientIds);
                        (profs || []).forEach(pr => { names[pr.id] = pr.full_name; });
                    }
                    const offerById = {};
                    list.forEach(o => { offerById[o.id] = o; });
                    activity = (reservations || []).map(r => {
                        const commission = String(r.status || "").toLowerCase() === "colisconnect_paye"
                            ? (Number(r.total_amount || r.proposed_price_per_kg || 0) * 0.10)
                            : 0;
                        totalEarnings += commission;
                        return {
                            date: r.created_at,
                            clientName: names[r.user_id] || "Client",
                            offerTitle: offerById[r.offer_id]?.title || "Trajet",
                            status: r.status,
                            commission: commission.toFixed(2)
                        };
                    });
                }
                return {
                    referralCode: code,
                    tripsCount: list.length,
                    conversionsCount: activity.length,
                    totalEarnings: totalEarnings.toFixed(2),
                    activity
                };
            }

            // 2b. PAYMENT QRS
            if (p.includes("/api/me/payment-qrs") && options.method === "POST") {
                const { alipayQr, wechatQr, country } = options.body;
                const { data, error } = await window.ccSupabase.from('profiles').update({
                    alipay_qr: alipayQr,
                    wechat_qr: wechatQr,
                    country: country
                }).eq('id', state.user?.id).select();
                if (error) throw error;
                return { success: true, user: { ...state.user, ...data[0] } };
            }

            // 3. OFFERS (CRUD)
            if (p.includes("/api/offers")) {
                const idMatch = path.match(/\/api\/offers\/([^\/\?]+)/);
                if (options.method === "DELETE" && idMatch) {
                    const { error } = await window.ccSupabase.from('offers').delete().eq('id', idMatch[1]);
                    if (error) throw error;
                    return { success: true };
                }
                if (options.method === "POST") {
                    // Type de l'offre EN COURS de publication = le choix explicite fait dans
                    // le formulaire (body.profileType) ; a defaut, un mode de transport
                    // renseigne vaut cargo. NE PAS se baser sur le profil du compte : une
                    // offre voyageur active bloquait la publication d'une offre cargo.
                    const _bodyCL = options.body || {};
                    const wantCargo = String(_bodyCL.profileType || "").toLowerCase() === "cargo"
                        || String(_bodyCL.mode || "").trim() !== "";

                    // Classement d'une offre EXISTANTE d'apres son champ mode :
                    //   vide                        -> voyageur
                    //   'traveler'/'voyageur'/'simple' -> voyageur (ancien bug : le type de
                    //                                 profil etait ecrit dans mode)
                    //   avion / bateau / les_deux ...  -> cargo
                    const _isCargoOffer = (o) => {
                        const m = String(o.mode || "").trim().toLowerCase();
                        if (m === "" || m === "traveler" || m === "voyageur" || m === "simple") return false;
                        return true;
                    };

                    const today = new Date().toISOString().split('T')[0];
                    const { data: activeOffers, error: activeErr } = await window.ccSupabase.from('offers')
                        .select('id, mode')
                        .eq('user_id', state.user?.id)
                        .eq('status', 'active')
                        .gte('departure_date', today);
                    if (activeErr) throw activeErr;

                    const count = (activeOffers || []).filter((o) => _isCargoOffer(o) === wantCargo).length;

                    if (!wantCargo && count >= 1) {
                        throw new Error("Limite atteinte : " + count + " offre(s) voyageur active(s) (maximum 1 pour un voyageur simple). Les offres cargo ne sont pas comptees ici.");
                    }
                    if (wantCargo && count >= 5) {
                        throw new Error("Limite atteinte : " + count + " offre(s) cargo active(s) (maximum 5).");
                    }

                    const mapping = {
                        availableKg: 'available_kg',
                        pricePerKg: 'price_per_kg',
                        priceUnit: 'price_unit',
                        departureDate: 'departure_date',
                        extraDates: 'extra_dates',
                        baseCurrency: 'base_currency',
                        paymentMethod: 'payment_method',
                        paymentQr: 'payment_qr',
                        paymentMethod2: 'payment_method_2',
                        paymentQr2: 'payment_qr_2',
                        referralCode: 'referral_code',
                        cityDeparture: 'city_origin',
                        cityDestination: 'city_destination',
                        specialPrices: 'special_prices',
                        originCountryCode: 'origin_country_code',
                        destCountryCode: 'destination_country_code'
                    };
                    const mappedBody = {};
                    for (const k in options.body) mappedBody[mapping[k] || k] = options.body[k];
                    const { data, error } = await window.ccSupabase.from('offers').insert([{ ...mappedBody, user_id: state.user?.id }]).select();
                    if (error) throw error;
                    return data[0];
                }
                // GET WITH JOIN
                let query;
                // Si scope=mine, pas besoin de jointure (l'utilisateur voit ses propres offres)
                if (p.includes("scope=mine")) {
                    query = window.ccSupabase.from('offers').select('*');
                } else {
                    // Jointure profiles seulement si l'utilisateur est connecté (sinon RLS bloque)
                    query = window.ccSupabase.from('offers').select('*, profiles!offers_user_id_fkey(full_name, is_verified, profile_type, profile_photo)');
                }
                if (p.includes("scope=mine")) {
                    query = query.eq('user_id', state.user?.id);
                } else {
                    const today = new Date().toISOString().split('T')[0];
                    const params = new URLSearchParams(path.split('?')[1] || "");
                    query = query.eq('status', 'active');
                    query = query.gte('departure_date', today); // Exclure automatiquement les offres expirées
                    if (params.get("destination")) query = query.ilike('destination', `%${params.get("destination")}%`);
                    if (params.get("origin")) query = query.ilike('origin', `%${params.get("origin")}%`);
                    if (params.get("minKg")) query = query.gte('available_kg', parseInt(params.get("minKg")));
                }
                const { data, error } = await query.order('created_at', { ascending: false });
                if (error) throw error;

                // Map fields for UI compatibility
                const items = (data || []).map(o => ({
                    ...o,
                    availableKg: o.available_kg,
                    pricePerKg: o.price_per_kg,
                    baseCurrency: o.base_currency,
                    departureDate: o.departure_date,
                    extraDates: o.extra_dates || [],
                    originCountryCode: o.origin_country_code,
                    destCountryCode: o.destination_country_code,
                    colisTypes: o.colis_types,
                    refusedColisTypes: o.refused_colis_types,
                    // Vide si la jointure n'est pas faite (scope=mine) : la carte
                    // utilisera alors le fallback du proprietaire connecte.
                    ownerName: o.profiles?.full_name || "",
                    ownerIsVerified: o.profiles?.is_verified,
                    ownerProfileType: o.profiles?.profile_type,
                    ownerProfilePhoto: o.profiles?.profile_photo
                }));
                return { items };
            }

            // 4. CONVERSATIONS & MESSAGES
            if (p.includes("/api/conversations")) {
                if (p.includes("/by-offer") && options.method === "POST") {
                    const { offerId } = options.body;
                    const { data: offer } = await window.ccSupabase.from('offers').select('user_id').eq('id', offerId).single();
                    if (!offer) throw new Error("Offre introuvable");

                    // Vérifier si un thread existe déjà
                    let { data: thread } = await window.ccSupabase.from('chat_threads').select('*').eq('offer_id', offerId).eq('user_id', state.user?.id).maybeSingle();

                    if (!thread) {
                        // Création d'une réservation automatique
                        const { data: res, error: resErr } = await window.ccSupabase.from('reservations').insert({
                            user_id: state.user?.id,
                            offer_id: offerId,
                            status: 'pending'
                        }).select().single();
                        if (resErr) throw resErr;

                        // Création du thread lié
                        const { data: created, error } = await window.ccSupabase.from('chat_threads').insert([{
                            offer_id: offerId,
                            user_id: state.user?.id,
                            offer_owner_id: offer.user_id,
                            reservation_id: res.id
                        }]).select().single();
                        if (error) throw error;
                        thread = created;
                    } else if (!thread.reservation_id) {
                        // Réparation : créer une réservation si le thread existait sans (cas de migration)
                        const { data: res } = await window.ccSupabase.from('reservations').insert({
                            user_id: state.user?.id,
                            offer_id: offerId,
                            status: 'pending'
                        }).select().single();
                        if (res) {
                            const { data: updated } = await window.ccSupabase.from('chat_threads').update({ reservation_id: res.id }).eq('id', thread.id).select().single();
                            thread = updated;
                        }
                    }
                    return thread;
                }
                // Fil de chat ouvert depuis une DEMANDE (parcel_request) : le pont by-offer ne
                // s'applique pas (une demande n'a pas d'offre). chat_threads.offer_id reste nul :
                // aucune colonne ne lie une demande au fil, donc le contexte de la demande est
                // ecrit en premier message systeme, visible des deux cotes.
                if (p.includes("/by-request") && options.method === "POST") {
                    const requestId = Number(options.body?.requestId);
                    if (!Number.isFinite(requestId) || requestId <= 0) throw new Error("Demande introuvable");
                    const { data: demande, error: demandeErr } = await window.ccSupabase
                        .from('parcel_requests').select('*').eq('id', requestId).single();
                    if (demandeErr || !demande) throw new Error("Demande introuvable");
                    if (demande.user_id === state.user?.id) throw new Error("C'est votre propre demande.");

                    // Un fil par paire d'utilisateurs : on reutilise le fil deja ouvert depuis une demande
                    const { data: existing } = await window.ccSupabase.from('chat_threads').select('*')
                        .eq('user_id', state.user?.id)
                        .eq('offer_owner_id', demande.user_id)
                        .is('offer_id', null)
                        .order('created_at', { ascending: false })
                        .limit(1);
                    let demandThread = Array.isArray(existing) ? existing[0] : existing;
                    if (!demandThread) {
                        const { data: createdThread, error: threadErr } = await window.ccSupabase.from('chat_threads').insert([{
                            user_id: state.user?.id,
                            offer_owner_id: demande.user_id,
                            offer_id: null,
                            reservation_id: null
                        }]).select().single();
                        if (threadErr) throw threadErr;
                        demandThread = createdThread;
                        const { error: msgErr } = await window.ccSupabase.from('chat_messages').insert({
                            thread_id: demandThread.id,
                            sender_user_id: null,
                            sender_type: 'system',
                            text: demandeContextText(demande)
                        });
                        if (msgErr) console.warn("Contexte de la demande non ecrit dans le fil :", msgErr);
                    }
                    return demandThread;
                }
                const threadMatch = path.match(/\/api\/conversations\/([^\/\?]+)\/messages/);
                if (threadMatch && options.method === "POST") {
                    // SEND MESSAGE
                    const threadId = threadMatch[1];
                    const text = String(options.body?.text || "");
                    const paidThread = await isPaidChatThread(threadId);
                    if (!paidThread && window.CCAntiContact?.evaluate) {
                        const recentText = await recentChatText(threadId);
                        const moderation = window.CCAntiContact.evaluate(text, { recentText });
                        if (!moderation.allowed) {
                            await logContactModeration({ threadId, text, result: moderation, action: "blocked" });
                            throw buildContactBlockedError(moderation);
                        }
                        if (moderation.action === "warn") {
                            await logContactModeration({ threadId, text, result: moderation, action: "warned" });
                        }
                    }
                    // Couche 2 (verificateur IA) : dernier verrou avant l'ecriture reelle.
                    // Le moderateur classique decide seul s'il faut appeler le modele.
                    if (!paidThread && window.CCFraudeIA?.verifierEnvoi) {
                        const verdict = await window.CCFraudeIA.verifierEnvoi(threadId, text);
                        if (verdict && verdict.fraude) {
                            const err = new Error("Message bloqué : divulgation de contacts confirmée par la vérification anti-fraude.");
                            err.payload = { code: "CONTACT_INFO_BLOCKED", code_ia: "ia_fraude_confirmee", raisons: ["ia_fraude_confirmee"] };
                            throw err;
                        }
                    }
                    const senderType = state.user?.id ? "user" : "system";
                    const { data, error } = await window.ccSupabase.from('chat_messages').insert({
                        thread_id: threadId,
                        sender_user_id: state.user?.id,
                        sender_type: senderType,
                        text
                    }).select().single();
                    if (error) throw error;
                    return data;
                }
                if (threadMatch) {
                    // GET MESSAGES
                    const { data, error } = await window.ccSupabase.from('chat_messages').select('*').eq('thread_id', threadMatch[1]).order('created_at', { ascending: true });
                    if (error) throw error;
                    return data || [];
                }
                const threadId = path.match(/\/api\/conversations\/([^\/\?]+)/);
                if (options.method === "DELETE" && threadId) {
                    const { error } = await window.ccSupabase.from('chat_threads').delete().eq('id', threadId[1]);
                    if (error) throw error;
                    return { success: true };
                }

                // LIST CONVS with status and traveler profile info.
                // [SECURITE] On ne joint QUE les colonnes publiques du profil : l'ancien
                // `profiles(*)` exposait au contact le telephone, la piece d'identite et
                // l'adresse de l'autre participant avant tout paiement.
                const { data, error } = await window.ccSupabase.from('chat_threads')
                    .select('*, reservations(id, status, kg, proposed_price_per_kg, total_amount, payment_tx_id, updated_at), offers(id, title, origin, destination, available_kg, price_per_kg, price_unit, base_currency, status, departure_date, payment_qr, payment_qr_2, payment_method, payment_method_2, user_id), offer_owner:profiles!chat_threads_offer_owner_id_fkey(id, full_name, profile_photo, is_verified, alipay_qr, wechat_qr), user:profiles!chat_threads_user_id_fkey(id, full_name, profile_photo, is_verified, alipay_qr, wechat_qr)')
                    .or(`user_id.eq.${state.user?.id},offer_owner_id.eq.${state.user?.id}`);

                if (error) throw error;

                // Apercu du dernier message : une seule requete pour tous les fils.
                const threadIds = (data || []).map((t) => t.id).filter(Boolean);
                const lastByThread = {};
                if (threadIds.length) {
                    const { data: msgs } = await window.ccSupabase
                        .from('chat_messages')
                        .select('thread_id,text,created_at,sender_user_id,sender_type')
                        .in('thread_id', threadIds)
                        .order('created_at', { ascending: false })
                        .limit(300);
                    (msgs || []).forEach((m) => {
                        if (!lastByThread[m.thread_id]) lastByThread[m.thread_id] = m;
                    });
                }

                // « Lu jusqu'ici » (pastille de messages non lus) : une requete pour tous les fils.
                const vusParFil = {};
                if (threadIds.length) {
                    const { data: lectures } = await window.ccSupabase
                        .from('lectures_messages')
                        .select('conversation_id,vu_le')
                        .eq('user_id', state.user?.id)
                        .eq('canal', 'chat')
                        .in('conversation_id', threadIds.map(String));
                    (lectures || []).forEach((l) => { vusParFil[String(l.conversation_id)] = l.vu_le; });
                }

                // Comptage des non-lus : messages de l'AUTRE participant arrives apres ma
                // derniere ouverture. Une requete bornee (300 derniers) suffit pour une liste.
                const nonLusParFil = {};
                if (threadIds.length) {
                    const { data: recents } = await window.ccSupabase
                        .from('chat_messages')
                        .select('thread_id,sender_user_id,sender_type,created_at')
                        .in('thread_id', threadIds)
                        .order('created_at', { ascending: false })
                        .limit(300);
                    const moi = String(state.user?.id || '');
                    (recents || []).forEach((m) => {
                        const auteur = String(m.sender_user_id || '');
                        if (auteur && auteur === moi) return;               // mon propre message
                        if ((m.sender_type || '') === 'system') return;      // message systeme
                        const vu = vusParFil[String(m.thread_id)];
                        if (vu && new Date(m.created_at) <= new Date(vu)) return;
                        nonLusParFil[m.thread_id] = (nonLusParFil[m.thread_id] || 0) + 1;
                    });
                }

                return (data || []).map(t => {
                    const isOwner = t.offer_owner_id === state.user?.id;
                    const otherPerson = isOwner ? t.user : t.offer_owner;

                    const resObj = Array.isArray(t.reservations) ? t.reservations[0] : t.reservations;
                    const offerObj = Array.isArray(t.offers) ? t.offers[0] : t.offers;
                    const lastMsg = lastByThread[t.id] || null;
                    const route = offerObj && (offerObj.origin || offerObj.destination)
                        ? `${offerObj.origin || "?"} → ${offerObj.destination || "?"}`
                        : "";
                    return {
                        ...t,
                        reservation: resObj || null,
                        status: resObj?.status || "pending",
                        reservation_id: t.reservation_id || resObj?.id,
                        offer: offerObj || null,
                        offerTitle: offerObj?.title || route || "Détails de l'offre",
                        offerPrice: Number(offerObj?.price_per_kg || 0),
                        offerOwnerId: t.offer_owner_id,
                        kind: offerObj ? "offer" : (resObj ? "reservation" : "request"),
                        preview: String(lastMsg?.text || "").slice(0, 140),
                        nonLus: nonLusParFil[t.id] || 0,
                        vuJusqua: vusParFil[String(t.id)] || null,
                        lastMessageAt: lastMsg?.created_at || t.last_message_at || t.created_at,
                        isOfferOwner: isOwner,
                        travelerName: otherPerson?.full_name || (isOwner ? "Client" : "Voyageur"),
                        travelerPhoto: otherPerson?.profile_photo || "",
                        travelerVerified: Boolean(otherPerson?.is_verified),
                        travelerAlipayQr: otherPerson?.alipay_qr,
                        travelerWechatQr: otherPerson?.wechat_qr
                    };
                });
            }
            if (p.includes("/admin/overview")) {
                const [u, active, suspended, pending, o, activeOffers, c, flags, reservations] = await Promise.all([
                    window.ccSupabase.from('profiles').select('id', { count: 'exact', head: true }),
                    window.ccSupabase.from('profiles').select('id', { count: 'exact', head: true }).eq('is_active', true),
                    window.ccSupabase.from('profiles').select('id', { count: 'exact', head: true }).eq('is_active', false),
                    window.ccSupabase.from('profiles').select('id', { count: 'exact', head: true }).eq('kyc_status', 'pending'),
                    window.ccSupabase.from('offers').select('id', { count: 'exact', head: true }),
                    window.ccSupabase.from('offers').select('id', { count: 'exact', head: true }).eq('status', 'active'),
                    window.ccSupabase.from('chat_threads').select('id', { count: 'exact', head: true }),
                    window.ccSupabase.from('ai_moderation_logs').select('id', { count: 'exact', head: true }).eq('is_dismissed', false),
                    window.ccSupabase.from('reservations').select('total_amount').limit(5000)
                ]);
                const volume = (reservations.data || []).reduce((sum, r) => sum + (Number(r.total_amount) || 0), 0);
                return {
                    users: u.count || 0,
                    activeUsers: active.count || 0,
                    suspendedUsers: suspended.count || 0,
                    pendingApprovals: pending.count || 0,
                    offers: o.count || 0,
                    activeOffers: activeOffers.count || 0,
                    conversations: c.count || 0,
                    openFlags: flags.count || 0,
                    totalCommission: 0,
                    volumeP2P: volume
                };
            }

            // 6. AI ASSISTANT (SECURE EDGE FUNCTION)
            if (p.includes("/ai/chat") || p.includes("/admin/bot/chat")) {
                const { data, error } = await window.ccSupabase.functions.invoke('ai-assistant', {
                    body: options.body
                });
                if (error) throw error;
                return data;
            }
            if (p.includes("/admin/users/pending-approvals")) {
                const { data, error } = await window.ccSupabase.from('profiles').select('*').eq('kyc_status', 'pending');
                if (error) throw error;
                return { items: data || [] };
            }
            if (p.includes("/admin/users")) {
                const idMatch = path.match(/\/admin\/users\/([^\/\?]+)\/review-section/);
                if (idMatch && options.method === "PATCH") {
                    const { decision, reason } = options.body;
                    // [FIX] Les colonnes identity_document_approved / profile_photo_approved
                    // n'existent pas dans le schema Supabase : toute approbation echouait.
                    // On utilise les colonnes reelles (kyc_status / is_verified).
                    const approved = decision === "approve";
                    const update = {
                        kyc_status: approved ? "approved" : "rejected",
                        is_verified: approved,
                        identity_rejection_reason: approved ? null : (reason || "Document refuse")
                    };
                    const { data, error } = await window.ccSupabase.from('profiles').update(update).eq('id', idMatch[1]).select('id');
                    if (error) throw error;
                    if (!data || !data.length) throw new Error("Profil introuvable ou modification refusee.");
                    return { success: true };
                }
                const idVerifyMatch = path.match(/\/admin\/users\/([^\/\?]+)\/verify/);
                if (idVerifyMatch && options.method === "PATCH") {
                    const { error } = await window.ccSupabase.from('profiles').update({ is_verified: options.body.isVerified }).eq('id', idVerifyMatch[1]);
                    if (error) throw error;
                    return { success: true };
                }
                const idStatusMatch = path.match(/\/admin\/users\/([^\/\?]+)\/status/);
                if (idStatusMatch && options.method === "PATCH") {
                    // [SUSPENSION 16/12] Le bouton « Suspendre » de l'admin ne bloque
                    // plus la connexion : il passe par le MEME systeme que le litige
                    // (suspensions_litige -> droits retires, compte joignable).
                    if (options.body.mode === "restreindre" || options.body.mode === "lever") {
                        if (options.body.mode === "restreindre") {
                            const { error } = await window.ccSupabase.rpc('cc_suspension_admin', {
                                p_cible: idStatusMatch[1], p_motif: options.body.motif || 'suspension manuelle admin'
                            });
                            if (error) throw error;
                        } else {
                            const { error } = await window.ccSupabase.rpc('cc_suspension_lever', {
                                p_cible: idStatusMatch[1], p_motif: options.body.motif || 'levee manuelle admin'
                            });
                            if (error) throw error;
                        }
                        return { success: true };
                    }
                    const { error } = await window.ccSupabase.from('profiles').update({ is_active: !!options.body.isActive }).eq('id', idStatusMatch[1]);
                    if (error) throw error;
                    return { success: true };
                }
                const idRoleMatch = path.match(/\/admin\/users\/([^\/\?]+)\/role/);
                if (idRoleMatch && options.method === "PATCH") {
                    const { error } = await window.ccSupabase.from('profiles').update({ role: options.body.role }).eq('id', idRoleMatch[1]);
                    if (error) throw error;
                    return { success: true };
                }
                const idProfileTypeMatch = path.match(/\/admin\/users\/([^\/\?]+)\/profile-type/);
                if (idProfileTypeMatch && options.method === "PATCH") {
                    const { error } = await window.ccSupabase.from('profiles').update({ profile_type: options.body.profileType }).eq('id', idProfileTypeMatch[1]);
                    if (error) throw error;
                    return { success: true };
                }
                const idSessionsMatch = path.match(/\/admin\/users\/([^\/\?]+)\/sessions/);
                if (idSessionsMatch && options.method === "DELETE") {
                    // Avec la cle anon, l'API Admin Supabase (revocation des sessions)
                    // est inaccessible. On renvoie une erreur explicite au lieu d'un
                    // faux « Sessions utilisateur supprimees ».
                    throw new Error("Revocation des sessions non disponible en mode cloud : utilisez le tableau de bord Supabase (Authentication > Users).");
                }

                const idDeleteMatch = path.match(/\/admin\/users\/([^\/\?]+)$/);
                if (idDeleteMatch && options.method === "DELETE") {
                    const { error } = await window.ccSupabase.from('profiles').delete().eq('id', idDeleteMatch[1]);
                    if (error) throw error;
                    return { success: true };
                }

                // LIST LOGIC WITH SEARCH SUPPORT
                const params = new URLSearchParams(path.split('?')[1] || "");
                const q = params.get("q");

                let query = window.ccSupabase.from('profiles').select('*');

                if (q) {
                    // Recherche flexible : Nom (contient), Email (contient), et ID.
                    // L'ID est un UUID : « ilike » ne s'applique pas dessus, mais
                    // `id.eq.<uuid>` fonctionne. Sans ca, un id copie depuis un
                    // signalement de litige ne rendait AUCUN resultat (13/12).
                    const terme = String(q).trim();
                    const estUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(terme);
                    query = estUuid
                        ? query.or(`id.eq.${terme},full_name.ilike.%${terme}%,email.ilike.%${terme}%`)
                        : query.or(`full_name.ilike.%${terme}%,email.ilike.%${terme}%`);
                }

                const { data, error } = await query.order('created_at', { ascending: false });
                if (error) throw error;

                // [SUSPENSION 16/12] qui est restreint (litige ou decision admin) ?
                // Lecture permise a l'admin par la policy suspensions_litige_lecture.
                let restreints = new Set();
                try {
                    const { data: susp } = await window.ccSupabase
                        .from('suspensions_litige').select('cible_id').eq('statut', 'suspendu');
                    restreints = new Set((susp || []).map(s => s.cible_id));
                } catch (e) { /* pas de table ou pas admin : liste sans etat */ }

                const items = (data || []).map(u => ({
                    ...u,
                    fullName: u.full_name,
                    isActive: u.is_active,
                    restreint: restreints.has(u.id),
                    isVerified: u.is_verified,
                    phoneNumber: u.phone_number,
                    email: u.email || "Utilisateur Supabase",
                    profileType: u.profile_type,
                    lastSeenAt: u.updated_at || null,
                    profileCompletionPercent: 50,
                    profileCompletionMissing: ""
                }));
                return { items };
            }
            if (p.includes("/admin/analytics/daily")) {
                const params = new URLSearchParams(path.split('?')[1] || "");
                const days = Math.max(7, Math.min(60, Number(params.get("days") || 14)));
                const since = new Date();
                since.setDate(since.getDate() - (days - 1));
                since.setHours(0, 0, 0, 0);
                const sinceIso = since.toISOString();
                const [profs, offs, threads] = await Promise.all([
                    window.ccSupabase.from('profiles').select('created_at').gte('created_at', sinceIso),
                    window.ccSupabase.from('offers').select('created_at').gte('created_at', sinceIso),
                    window.ccSupabase.from('chat_threads').select('created_at').gte('created_at', sinceIso)
                ]);
                const byDay = {};
                for (let i = 0; i < days; i++) {
                    const d = new Date(since);
                    d.setDate(since.getDate() + i);
                    const key = d.toISOString().slice(0, 10);
                    byDay[key] = { day: key, users: 0, offers: 0, conversations: 0, agreements: 0 };
                }
                const bump = (rows, field) => (rows || []).forEach((r) => {
                    const key = String(r.created_at || "").slice(0, 10);
                    if (byDay[key]) byDay[key][field] += 1;
                });
                if (!profs.error) bump(profs.data, "users");
                if (!offs.error) bump(offs.data, "offers");
                if (!threads.error) bump(threads.data, "conversations");
                return { points: Object.values(byDay) };
            }
            const aiLogDismissMatch = path.match(/\/api\/admin\/ai-moderation\/logs\/([^\/\?]+)/);
            if (aiLogDismissMatch && options.method === "PATCH") {
                const { error } = await window.ccSupabase
                    .from("ai_moderation_logs")
                    .update({ is_dismissed: !!options.body?.is_dismissed })
                    .eq("id", aiLogDismissMatch[1]);
                if (error) throw error;
                return { success: true };
            }
            if (p.includes("/admin/ai-moderation/logs")) {
                try {
                    const { data, error } = await window.ccSupabase
                        .from("ai_moderation_logs")
                        .select("*")
                        .order("created_at", { ascending: false })
                        .limit(160);
                    if (error) throw error;
                    return data || [];
                } catch (error) {
                    console.warn("Admin moderation logs unavailable:", error.message || error);
                    return [];
                }
            }
            // ── PAIEMENTS MANUELS (preuve de virement) ────────────────────────
            // Les routes /pay-commission et /pay-traveler n'existaient nulle part
            // dans le bridge : la modale manuelle ne pouvait donc jamais aboutir.
            const payManualMatch = path.match(/\/api\/reservations\/([^\/\?]+)\/(pay-commission|pay-traveler)/);
            if (payManualMatch && String(options.method || "GET").toUpperCase() === "POST") {
                const reservationId = payManualMatch[1];
                const kind = payManualMatch[2];
                const receipt = String(options.body?.receiptData || "");
                if (!receipt.startsWith("data:image/")) throw new Error("Capture de paiement invalide.");
                const { data: reservation, error: rErr } = await window.ccSupabase.from('reservations')
                    .select('id, user_id, offer_id, status, offers(user_id)').eq('id', reservationId).maybeSingle();
                if (rErr) throw rErr;
                if (!reservation) throw new Error("Reservation introuvable.");
                const offerRel = Array.isArray(reservation.offers) ? reservation.offers[0] : reservation.offers;
                const offerOwnerId = offerRel?.user_id || null;
                const uid = state.user?.id;
                if (uid !== reservation.user_id && uid !== offerOwnerId) {
                    throw new Error("Vous ne participez pas a cette reservation.");
                }
                const nextStatus = kind === "pay-commission" ? "commission_payee" : "voyageur_paye";
                const { error: upErr } = await window.ccSupabase.from('reservations')
                    .update({ status: nextStatus, updated_at: new Date().toISOString() })
                    .eq('id', reservationId);
                if (upErr) throw upErr;

                const { data: thread } = await window.ccSupabase.from('chat_threads')
                    .select('id').eq('reservation_id', reservationId).maybeSingle();
                if (thread?.id) {
                    const { error: imgErr } = await window.ccSupabase.from('chat_messages').insert({
                        thread_id: thread.id,
                        sender_user_id: uid,
                        sender_type: "user",
                        message_type: "payment_receipt",
                        text: receipt
                    });
                    if (imgErr) throw imgErr;
                    const label = kind === "pay-commission"
                        ? "Commission plateforme : preuve de paiement envoyee."
                        : "Paiement au voyageur : preuve de paiement envoyee.";
                    const { error: sysErr } = await window.ccSupabase.from('chat_messages').insert({
                        thread_id: thread.id,
                        sender_type: "system",
                        message_type: "text",
                        text: label
                    });
                    if (sysErr) throw sysErr;
                }
                return { success: true, status: nextStatus };
            }

            // Reversement de commission confirme par le voyageur (bouton « J'ai reverse »).
            const reversalMatch = path.match(/\/api\/reservations\/([^\/\?]+)\/reversal-done/);
            if (reversalMatch && String(options.method || "GET").toUpperCase() === "POST") {
                const reservationId = reversalMatch[1];
                const { data: reservation, error: rErr } = await window.ccSupabase.from('reservations')
                    .select('id, status, offers(user_id)').eq('id', reservationId).maybeSingle();
                if (rErr) throw rErr;
                if (!reservation) throw new Error("Reservation introuvable.");
                const offerRel = Array.isArray(reservation.offers) ? reservation.offers[0] : reservation.offers;
                if (offerRel?.user_id && offerRel.user_id !== state.user?.id) {
                    throw new Error("Seul le voyageur peut confirmer ce reversement.");
                }
                const { error } = await window.ccSupabase.from('reservations')
                    .update({ status: "colisconnect_paye", updated_at: new Date().toISOString() })
                    .eq('id', reservationId);
                if (error) throw error;
                const { data: thread } = await window.ccSupabase.from('chat_threads')
                    .select('id').eq('reservation_id', reservationId).maybeSingle();
                if (thread?.id) {
                    await window.ccSupabase.from('chat_messages').insert({
                        thread_id: thread.id,
                        sender_type: "system",
                        message_type: "text",
                        text: "Reversement de commission confirme par le voyageur."
                    });
                }
                return { success: true, status: "colisconnect_paye" };
            }

            // ── ADMIN : OFFRES ────────────────────────────────────────────────
            if (p.includes("/admin/offers")) {
                const m = String(options.method || "GET").toUpperCase();
                const idStatus = path.match(/\/admin\/offers\/([^\/\?]+)\/status/);
                if (idStatus && m === "PATCH") {
                    const { error } = await window.ccSupabase.from('offers')
                        .update({ status: options.body?.status, updated_at: new Date().toISOString() })
                        .eq('id', idStatus[1]);
                    if (error) throw error;
                    return { success: true };
                }
                const idVerify = path.match(/\/admin\/offers\/([^\/\?]+)\/verify/);
                if (idVerify && m === "PATCH") {
                    // La table offers n'a pas de colonne de verification : on verifie
                    // le proprietaire, ce que l'UI admin attend reellement.
                    const { data: offer, error: oErr } = await window.ccSupabase.from('offers')
                        .select('user_id').eq('id', idVerify[1]).maybeSingle();
                    if (oErr) throw oErr;
                    if (!offer?.user_id) throw new Error("Offre introuvable.");
                    const { error } = await window.ccSupabase.from('profiles')
                        .update({ is_verified: true }).eq('id', offer.user_id);
                    if (error) throw error;
                    return { success: true };
                }
                const idDelete = path.match(/\/admin\/offers\/([^\/\?]+)$/);
                if (idDelete && m === "DELETE") {
                    const { error } = await window.ccSupabase.from('offers').delete().eq('id', idDelete[1]);
                    if (error) throw error;
                    return { success: true };
                }
                if (p.includes("/pending-verification")) {
                    const { data, error } = await window.ccSupabase.from('offers')
                        .select('*').eq('status', 'unverified').order('created_at', { ascending: false }).limit(200);
                    if (error) throw error;
                    return { items: await mapAdminOffers(data || []) };
                }
                const params = new URLSearchParams(path.split('?')[1] || "");
                const q = params.get("q");
                let query = window.ccSupabase.from('offers').select('*').order('created_at', { ascending: false }).limit(300);
                if (q) query = query.or(`title.ilike.%${q}%,origin.ilike.%${q}%,destination.ilike.%${q}%`);
                const { data, error } = await query;
                if (error) throw error;
                return { items: await mapAdminOffers(data || []) };
            }

            // ── ADMIN : RÉSERVATIONS ──────────────────────────────────────────
            if (p.includes("/admin/reservations")) {
                const m = String(options.method || "GET").toUpperCase();
                const idStatus = path.match(/\/admin\/reservations\/([^\/\?]+)\/status/);
                if (idStatus && m === "PATCH") {
                    const { error } = await window.ccSupabase.from('reservations')
                        .update({ status: options.body?.status, updated_at: new Date().toISOString() })
                        .eq('id', idStatus[1]);
                    if (error) throw error;
                    return { success: true };
                }
                const idChat = path.match(/\/admin\/reservations\/([^\/\?]+)\/chat$/);
                if (idChat && m === "DELETE") {
                    const { error } = await window.ccSupabase.from('chat_threads').delete().eq('reservation_id', idChat[1]);
                    if (error) throw error;
                    return { success: true };
                }
                if (m !== "GET") {
                    throw new Error("Suspension d'accord/chat non disponible en mode cloud (aucune colonne d'etat sur chat_threads).");
                }
                const { data, error } = await window.ccSupabase.from('reservations')
                    .select('*, offers(title, origin, destination, user_id)')
                    .order('created_at', { ascending: false }).limit(300);
                if (error) throw error;
                const rows = data || [];
                const userIds = [...new Set(rows.flatMap(r => [r.user_id, r.offers?.user_id]).filter(Boolean))];
                const nameById = {};
                if (userIds.length) {
                    const { data: profs } = await window.ccSupabase.from('profiles').select('id, full_name').in('id', userIds);
                    (profs || []).forEach(pr => { nameById[pr.id] = pr.full_name; });
                }
                const resIds = rows.map(r => r.id);
                const threadByRes = {};
                if (resIds.length) {
                    const { data: threads } = await window.ccSupabase.from('chat_threads').select('id, reservation_id').in('reservation_id', resIds);
                    (threads || []).forEach(th => { threadByRes[th.reservation_id] = th.id; });
                }
                return rows.map(r => ({
                    id: r.id,
                    requesterName: nameById[r.user_id] || "Client",
                    offerOwnerName: nameById[r.offers?.user_id] || "Voyageur",
                    destination: r.offers?.destination || "-",
                    status: r.status,
                    chatThreadId: threadByRes[r.id] || null,
                    chatSuspended: 0,
                    createdAt: r.created_at
                }));
            }

            // ── ADMIN : CONVERSATIONS ─────────────────────────────────────────
            if (p.includes("/admin/conversations")) {
                const m = String(options.method || "GET").toUpperCase();
                const idDelete = path.match(/\/admin\/conversations\/([^\/\?]+)$/);
                if (idDelete && m === "DELETE") {
                    const { error: msgErr } = await window.ccSupabase.from('chat_messages').delete().eq('thread_id', idDelete[1]);
                    if (msgErr) throw msgErr;
                    const { error } = await window.ccSupabase.from('chat_threads').delete().eq('id', idDelete[1]);
                    if (error) throw error;
                    return { success: true };
                }
                if (m !== "GET") {
                    throw new Error("Suspension de conversation non disponible en mode cloud (aucune colonne d'etat sur chat_threads).");
                }
                const { data, error } = await window.ccSupabase.from('chat_threads')
                    .select('*').order('last_message_at', { ascending: false, nullsFirst: false }).limit(300);
                if (error) throw error;
                const rows = data || [];
                const ids = [...new Set(rows.flatMap(t => [t.user_id, t.offer_owner_id]).filter(Boolean))];
                const names = {};
                if (ids.length) {
                    const { data: profs } = await window.ccSupabase.from('profiles').select('id, full_name').in('id', ids);
                    (profs || []).forEach(pr => { names[pr.id] = pr.full_name; });
                }
                return rows.map(t => ({
                    id: t.id,
                    reservationId: t.reservation_id,
                    requesterName: names[t.user_id] || "Client",
                    offerOwnerName: names[t.offer_owner_id] || "Voyageur",
                    isSuspended: 0,
                    messageCount: 0,
                    preview: "",
                    lastMessageAt: t.last_message_at
                }));
            }

            // ── ADMIN : FLAGS (issus des alertes IA) ──────────────────────────
            if (p.includes("/admin/flags")) {
                const m = String(options.method || "GET").toUpperCase();
                const idResolve = path.match(/\/admin\/flags\/([^\/\?]+)\/resolve/);
                if (idResolve && m === "PATCH") {
                    const { error } = await window.ccSupabase.from('ai_moderation_logs')
                        .update({ is_dismissed: true }).eq('id', idResolve[1]);
                    if (error) throw error;
                    return { success: true };
                }
                if (m !== "GET") throw new Error("Creation manuelle de flag non disponible en mode cloud.");
                const { data, error } = await window.ccSupabase.from('ai_moderation_logs')
                    .select('*').eq('is_dismissed', false).order('created_at', { ascending: false }).limit(200);
                if (error) throw error;
                return (data || []).map(log => ({
                    id: log.id,
                    entityType: "thread",
                    entityId: log.thread_id || "-",
                    reason: log.summary || log.risk_level || "Alerte anti-contact",
                    status: "open",
                    createdAt: log.created_at
                }));
            }

            // ── ADMIN : SÉCURITÉ / AUDIT (pas de table dédiée en cloud) ───────
            if (p.includes("/admin/security/blocks")) {
                if (String(options.method || "GET").toUpperCase() !== "GET") {
                    throw new Error("Blocage IP/email non disponible en mode cloud (aucune table security_blocks).");
                }
                return [];
            }
            if (p.includes("/admin/security/login-rate")) return {};
            if (p.includes("/admin/audit-log")) {
                if (String(options.method || "GET").toUpperCase() !== "GET") {
                    throw new Error("Journal d'audit non disponible en mode cloud (aucune table admin_audit_log).");
                }
                return [];
            }

            // ── ADMIN : FINANCES (calculées sur les réservations) ─────────────
            if (p.includes("/admin/financials/stats")) {
                const { data, error } = await window.ccSupabase.from('reservations')
                    .select('id, user_id, total_amount, status, created_at')
                    .order('created_at', { ascending: false }).limit(1000);
                if (error) throw error;
                const rows = data || [];
                const months = {};
                const paidStatuses = new Set(["paid", "voyageur_paye", "colisconnect_paye", "agreed", "delivered"]);
                rows.forEach(r => {
                    const d = new Date(r.created_at);
                    if (isNaN(d.getTime())) return;
                    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
                    if (!months[key]) months[key] = { month: key, volume: 0, commission: 0 };
                    const amount = Number(r.total_amount) || 0;
                    months[key].volume += amount;
                    if (paidStatuses.has(String(r.status || "").toLowerCase())) months[key].commission += amount * 0.10;
                });
                const monthly = Object.values(months).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);
                const recent = rows.slice(0, 30).map(r => ({
                    created_at: r.created_at,
                    type: "P2P",
                    requesterName: r.user_id ? String(r.user_id).slice(0, 8) : "Client",
                    amount: (Number(r.total_amount) || 0).toFixed(2)
                }));
                return { monthly, recent };
            }
            if (p.includes("/settings/platform-qr")) {
                if (String(options.method || "GET").toUpperCase() !== "GET") {
                    throw new Error("QR plateforme non disponible en mode cloud (aucune table platform_settings).");
                }
                return { qrCode: "" };
            }

            // 6. GENERAL ADMIN & NOTIFS
            if (p.includes("/admin/inbox") || p.includes("/notification-counts")) {
                return { chatUnread: 0, adminUnread: 0, items: [] };
            }

            // [BRIDGE SAFETY] Route admin inconnue : on ne fait plus semblant de réussir.
            // Avant, un POST/PATCH/DELETE non géré renvoyait [] et l'UI affichait
            // « Blocage enregistre », « Flag cree », etc. alors que rien n'était écrit.
            if (p.includes("/admin/")) {
                const m = String(options.method || "GET").toUpperCase();
                if (m !== "GET" && m !== "HEAD") {
                    throw new Error("Action admin non disponible en mode cloud : " + path);
                }
                console.warn("Route admin non gérée par le bridge:", path);
                return [];
            }

            // 7. PAYMENTS
            if (p.includes("/payments") || p.includes("/initiate-payment") || p.includes("/payment-webhook")) {
                const urlObj = new URL(path, window.location.origin);
                let funcName = '';
                if (p.includes("/payments/verify")) funcName = 'verify-payment';
                else if (p.includes("/initiate-payment")) funcName = 'initiate-payment' + urlObj.search;
                else if (p.includes("/payment-webhook")) funcName = 'payment-webhook';
                else funcName = 'initiate-payment';

                const { data, error } = await window.ccSupabase.functions.invoke(funcName, {
                    method: options.method || "POST",
                    body: options.body,
                    headers: options.headers || {}
                });
                if (error) {
                    // [FIX] functions.invoke masque le corps des reponses non-2xx :
                    // on relit la reponse pour afficher le VRAI message (ex. cle
                    // GeniusPay invalide, reservation deja payee).
                    let message = error.message || "Paiement impossible.";
                    try {
                        const ctx = error.context;
                        if (ctx && typeof ctx.clone === "function") {
                            const body = await ctx.clone().json();
                            if (body && body.error) message = String(body.error);
                        } else if (ctx && typeof ctx.json === "function") {
                            const body = await ctx.json();
                            if (body && body.error) message = String(body.error);
                        }
                    } catch (e) { /* corps illisible : on garde le message generique */ }
                    throw new Error(message);
                }
                return data;
            }
        }

        const method = options.method || "GET";
        const headers = {};
        const config = { method, headers };

        if (options.auth !== false && state.token) {
            headers.Authorization = `Bearer ${state.token}`;
        }

        if (options.body !== undefined) {
            headers["Content-Type"] = "application/json";
            config.body = JSON.stringify(options.body);
        }

        const candidates = buildApiCandidates(path);
        let lastError = null;

        for (const url of candidates) {
            let response;
            try {
                response = await fetch(url, config);
            } catch (error) {
                lastError = error;
                continue;
            }

            const raw = await response.text();
            let data = null;
            try {
                data = raw ? JSON.parse(raw) : null;
            } catch {
                data = { error: raw || `HTTP ${response.status}` };
            }

            if (!response.ok) {
                let msg = data?.error || data?.message || `HTTP ${response.status}`;
                if (typeof msg === 'string' && msg.includes('<!DOCTYPE html>')) {
                    msg = `Erreur Serveur (404/500). Le backend est peut-être hors ligne.`;
                }
                const error = new Error(msg);
                error.status = response.status;
                error.payload = data;
                error.code = String(data?.code || data?.error || "");
                throw error;
            }

            if (url.startsWith("http")) {
                try {
                    localStorage.setItem("cc_api_base", new URL(url).origin);
                } catch {
                    // ignore
                }
            }

            return data;
        }

        const error = new Error("Impossible de joindre le serveur API.");
        error.cause = lastError;
        throw error;
    }

    // ── Banniere de suspension (litige) — 15/12/2026 ────────────────────
    // L'etat vit EN BASE (table suspensions_litige) : il suit la personne d'un
    // appareil a l'autre, apres deconnexion ou rafraichissement. La banniere ne
    // fait qu'AFFICHER cet etat ; les droits, eux, sont retires par les policies
    // RLS (cc_suspendu) : un client bricole ne rend pas la publication possible.
    let _minuterieSuspension = null;
    let _observateurRestriction = null;

    // Un compte restreint ne peut plus rien publier : on grise les boutons
    // « Continuer » de TOUS les formulaires (offre, demande, modification) et on
    // ecrit « Accès restreint ». La base refuse de toute facon l'ecriture (RLS) :
    // ceci evite seulement de laisser remplir un formulaire pour rien.
    function estRestreint() {
        return Boolean(state.suspension && state.suspension.statut === "suspendu");
    }

    function appliquerRestrictionBoutons() {
        if (!estRestreint()) return;
        const boutons = document.querySelectorAll(".wizard-next, #demand-next");
        boutons.forEach((b) => {
            if (b.dataset.restreint === "1") return;
            b.dataset.restreint = "1";
            b.disabled = true;
            b.setAttribute("aria-disabled", "true");
            b.classList.add("cc-btn-restreint");
            b.textContent = "Accès restreint";
        });
    }

    function surveillerRestriction() {
        if (_observateurRestriction || !estRestreint()) return;
        // Les formulaires se construisent apres coup (modale de demande, wizard) :
        // on re-applique a chaque fois qu'un bouton arrive dans la page.
        _observateurRestriction = new MutationObserver(() => appliquerRestrictionBoutons());
        _observateurRestriction.observe(document.body, { childList: true, subtree: true });
        appliquerRestrictionBoutons();
    }

    // Un compte restreint qui essaie de CONTACTER quelqu'un (voyageur sur une offre,
    // client sur une demande, depuis une carte ou un profil) recoit ce popup au lieu
    // de l'action. Meme texte que la banniere. (17/12/2026)
    function ouvrirPopRestreint() {
        const existant = document.getElementById("cc-restreint-modal");
        if (existant) existant.remove();
        const modale = document.createElement("div");
        modale.id = "cc-restreint-modal";
        modale.className = "modal";
        modale.setAttribute("role", "dialog");
        modale.setAttribute("aria-modal", "true");
        modale.setAttribute("aria-labelledby", "cc-restreint-titre");
        modale.innerHTML =
            '<div class="modal-card cc-restreint-card">' +
            '<h2 id="cc-restreint-titre">Votre compte est restreint</h2>' +
            '<p class="cc-restreint-texte">Votre compte est restreint : vous ne pouvez plus publier ni contacter des membres. ' +
            'Répondez dans le chat support pour donner votre version.</p>' +
            '<div class="cc-restreint-actions">' +
            '<a class="btn primary" href="chat.html">Ouvrir le chat</a>' +
            '<button type="button" class="btn ghost" id="cc-restreint-fermer">Fermer</button>' +
            '</div></div>';
        document.body.appendChild(modale);
        const fermer = () => modale.remove();
        modale.querySelector("#cc-restreint-fermer").addEventListener("click", fermer);
        modale.addEventListener("click", (ev) => { if (ev.target === modale) fermer(); });
    }

    const SELECTEURS_CONTACT = ".cc-btn-contact, [data-reserve-offer], [data-contact-request], [data-contacter-offre]";

    // Capture : on passe AVANT les gestionnaires de la page, sinon la conversation
    // s'ouvre deja quand le popup apparait.
    document.addEventListener("click", (ev) => {
        if (!estRestreint()) return;
        const cible = ev.target && ev.target.closest ? ev.target.closest(SELECTEURS_CONTACT) : null;
        if (!cible) return;
        ev.preventDefault();
        ev.stopImmediatePropagation();
        ouvrirPopRestreint();
    }, true);

    // Nettoyage des bannieres "orphelines" laissees par une conception precedente
    // du double appel : on les retire avant de reposer la vraie.
    function retirerBanniereSuspension() {
        document.querySelectorAll("#cc-suspension-banniere").forEach((n) => n.remove());
        document.body.classList.remove("cc-banniere-active");
        document.documentElement.style.removeProperty("--cc-banner-h");
        if (_minuterieSuspension) { clearInterval(_minuterieSuspension); _minuterieSuspension = null; }
    }

    function _restantSuspension(echeance) {
        const ms = new Date(echeance).getTime() - Date.now();
        if (!isFinite(ms) || ms <= 0) return "délai écoulé";
        const j = Math.floor(ms / 86400000);
        const h = Math.floor((ms % 86400000) / 3600000);
        const m = Math.floor((ms % 3600000) / 60000);
        return j > 0 ? j + " j " + h + " h" : (h > 0 ? h + " h " + m + " min" : m + " min");
    }

    async function majBanniereSuspension() {
        retirerBanniereSuspension();
        if (!state.user || !state.user.id || !window.ccSupabase || !document.body) return;
        // une seule banniere a l'ecran : plusieurs appels a setSession (restauration
        // de session + /auth/me) la posaient deux fois sur le tableau de bord.
        // On reutilise celle qui existe deja au lieu d'en ajouter une.
        let data = null;
        try {
            const r = await window.ccSupabase
                .from("suspensions_litige")
                .select("statut, echeance_le, reference")
                .eq("cible_id", state.user.id)
                .in("statut", ["en_attente", "suspendu"])
                .order("id", { ascending: false })
                .limit(1)
                .maybeSingle();
            data = r && r.data;
        } catch (e) { return; }
        state.suspension = data || null;
        if (!data) { appliquerRestrictionBoutons(); return; }

        let el = document.getElementById("cc-suspension-banniere");
        if (!el) {
            el = document.createElement("div");
            el.id = "cc-suspension-banniere";
            el.setAttribute("role", "status");
        }
        const dateTxt = data.echeance_le
            ? new Date(data.echeance_le).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
            : "";
        if (data.statut === "suspendu") {
            el.innerHTML = '<span>Votre compte est restreint : vous ne pouvez plus publier ni contacter des membres. ' +
                'Répondez dans le chat support pour donner votre version.</span> <a href="chat.html">Ouvrir le chat</a>';
        } else {
            el.innerHTML = '<span>Une plainte vous concerne : sans réponse avant le ' + dateTxt +
                ', votre compte sera restreint.</span> <span class="cc-susp-compte" data-echeance="' +
                String(data.echeance_le || "") + '">' + _restantSuspension(data.echeance_le) + '</span>' +
                ' <a href="chat.html">Répondre dans le chat</a>';
        }
        if (el.parentNode !== document.body) document.body.insertBefore(el, document.body.firstChild);
        // Banniere FIXE : elle reste a l'ecran pendant le scroll (sur mobile,
        // `position: sticky` lachait des que la page defilait). On reserve sa
        // hauteur sous elle pour ne rien masquer (--cc-banner-h).
        const poserHauteur = () => {
            const h = el.offsetHeight || 0;
            document.documentElement.style.setProperty("--cc-banner-h", h + "px");
            document.body.classList.add("cc-banniere-active");
        };
        poserHauteur();
        window.addEventListener("resize", poserHauteur);
        const compte = el.querySelector(".cc-susp-compte");
        if (compte && data.statut === "en_attente") {
            _minuterieSuspension = setInterval(() => {
                compte.textContent = _restantSuspension(data.echeance_le);
            }, 30000);
        }
        surveillerRestriction();
    }

    function setSession(token, user) {
        state.token = token || "";
        state.user = user || null;
        if (state.token) {
            localStorage.setItem("cc_auth_token", state.token);
        } else {
            localStorage.removeItem("cc_auth_token");
            // Sans ça, supabase-init.js restaure la session au rechargement suivant
            // et l'utilisateur semble ne jamais pouvoir se déconnecter.
            localStorage.removeItem("cc_refresh_token");
        }
        majBanniereSuspension();
    }

    function getProfileCompletion(user = state.user) {
        if (!user) return { percent: 0, missingFields: ["email"] };

        // Debug pour voir ce que le script voit réellement
        console.log("🔍 Vérification profil pour:", user.email, "Pays actuel:", user.country);

        const fields = ["email", "fullName", "phoneNumber", "identityDocument", "profilePhoto", "country"];
        const completion = user?.profileCompletion;
        if (completion && typeof completion.percent === "number") {
            return {
                percent: Number(completion.percent) || 20,
                isComplete: Boolean(completion.isComplete),
                hasPhone: Boolean(completion.hasPhone),
                hasIdentityDocument: Boolean(completion.hasIdentityDocument),
                hasProfilePhoto: Boolean(completion.hasProfilePhoto),
                hasPaymentQrCode: Boolean(completion.hasPaymentQrCode),
                missingFields: Array.isArray(completion.missingFields) ? completion.missingFields : []
            };
        }

        const hasFullName = Boolean(user?.fullName || user?.full_name || user?.user_metadata?.full_name);
        const hasPhone = String(user?.phoneNumber || user?.phone || "").trim().length >= 8;
        const hasIdentityDocument = Boolean(user?.hasIdentityDocument || user?.identity_document);
        // [FIX] On vérifie aussi le champ metadata au cas où
        const userCountry = user?.country || user?.user_metadata?.country || user?.location;
        const hasCountry = Boolean(userCountry);
        const hasPaymentQrCode = Boolean(user?.hasPaymentQrCode || user?.alipay_qr || user?.wechat_qr);

        // Poids : fullName=15%, country=15%, phone=35%, identity=35%
        const WEIGHTS = { fullName: 15, country: 15, phone: 35, identity: 35 };
        let percent = 0;
        const missingFields = [];

        if (hasFullName) { percent += WEIGHTS.fullName; }
        else { missingFields.push("fullName"); }

        if (hasCountry) { percent += WEIGHTS.country; }
        else { missingFields.push("country"); }

        if (hasPhone) { percent += WEIGHTS.phone; }
        else { missingFields.push("phoneNumber"); }

        if (hasIdentityDocument) { percent += WEIGHTS.identity; }
        else { missingFields.push("identityDocument"); }

        return {
            percent: Math.round(percent),
            isComplete: missingFields.length === 0,
            hasFullName,
            hasPhone,
            hasIdentityDocument,
            hasCountry,
            hasPaymentQrCode,
            missingFields
        };
    }

    function isProfileComplete(user = state.user) {
        return Boolean(getProfileCompletion(user).isComplete);
    }

    function isUserVerified(user = state.user) {
        if (!user) return false;
        const v = user.isVerified !== undefined ? user.isVerified : user.is_verified;
        return Boolean(v === 1 || v === true || v === 'true');
    }

    async function restoreSession() {
        // [OAuth Fix] Si Supabase a un jeton dans l'URL, il va l'extraire ici
        if (window.ccSupabase) {
            const { data: { session } } = await window.ccSupabase.auth.getSession();
            if (session) {
                setSession(session.access_token, { ...session.user, ...session.user.user_metadata });
                // Memoriser le refresh_token : indispensable pour restaurer la session
                // au chargement des pages une fois le JWT expire (voir supabase-init.js).
                // Couvre tous les modes de connexion (mot de passe, lien magique, OAuth).
                try {
                    if (session.refresh_token) localStorage.setItem("cc_refresh_token", session.refresh_token);
                    if (session.access_token) localStorage.setItem("cc_auth_token", session.access_token);
                } catch (e) { /* stockage indisponible */ }
                // Nettoyer l'URL du hash access_token pour éviter les affichages bizarres
                if (window.location.hash.includes("access_token")) {
                    window.history.replaceState(null, null, window.location.pathname + window.location.search);
                }
            }
        }

        // [FIX] supabase-init.js restaure la session dans une IIFE asynchrone :
        // restoreSession() pouvait lui passer devant et /auth/me repondait « no user »,
        // ce qui deconnectait l'utilisateur malgre un refresh_token valide.
        if (state.token && window.ccSupabase) {
            try {
                const { data: { session } } = await window.ccSupabase.auth.getSession();
                if (!session) {
                    const refresh = localStorage.getItem("cc_refresh_token");
                    if (refresh) {
                        const { data: restored } = await window.ccSupabase.auth.setSession({
                            access_token: state.token,
                            refresh_token: refresh
                        });
                        // setSession peut renvoyer un access_token rafraichi : on garde
                        // la copie locale alignee sur la session reellement active.
                        if (restored?.session?.access_token) {
                            state.token = restored.session.access_token;
                            localStorage.setItem("cc_auth_token", state.token);
                            if (restored.session.refresh_token) {
                                localStorage.setItem("cc_refresh_token", restored.session.refresh_token);
                            }
                        }
                    }
                }
            } catch (e) {
                console.warn("Restauration explicite de session impossible:", e && e.message);
            }
        }

        if (!state.token) {
            state.user = null;
            return null;
        }

        try {
            const payload = await api("/api/auth/me");
            let userData = payload?.user || null;

            // [FIX CRITIQUE] Mise à jour du profil silencieuse (pas de blocage, pas de requête supplémentaire)
            if (state.user && state.user.id && window.ccSupabase) {
                // Ne pas re-fetch le profil ici, déjà fait dans /api/auth/me
            }

            setSession(state.token, userData);
            return state.user;
        } catch {
            setSession("", null);
            return null;
        }
    }

    async function logout() {
        // [FIX 2026-10-28] Deconnecter Supabase ET oublier le refresh_token.
        // Avant, seule la copie locale du jeton etait effacee : la session Supabase
        // restait valide et supabase-init.js reconnectait l'utilisateur au rechargement.
        try {
            if (window.ccSupabase && window.ccSupabase.auth) {
                await window.ccSupabase.auth.signOut();
            }
        } catch {
            // on continue : la deconnexion locale doit toujours aboutir
        }
        try {
            if (state.token) {
                await api("/api/auth/logout", { method: "POST" });
            }
        } catch {
            // continue local logout
        }
        try {
            localStorage.removeItem("cc_refresh_token");
        } catch {
            // stockage indisponible
        }
        setSession("", null);
    }

    function currentFile() {
        return (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
    }

    function currentTarget() {
        const file = currentFile();
        return `${file}${window.location.search || ""}${window.location.hash || ""}`;
    }

    function nextPath(defaultPath = "dashboard.html") {
        const params = new URLSearchParams(window.location.search);
        const next = String(params.get("next") || "").trim();
        if (!next || next.includes("://")) return defaultPath;
        return next;
    }

    function toVerificationPath(target = "dashboard.html") {
        const safe = String(target || "dashboard.html").trim() || "dashboard.html";
        return `verification.html?next=${encodeURIComponent(safe)}`;
    }

    function mapIndexHashTarget(hashValue) {
        const value = String(hashValue || "").replace(/^#/, "").trim().toLowerCase();
        if (value === "search") return "results.html";
        if (value === "propose") return "post_trip.html";
        if (value === "messages") return "chat.html";
        return "";
    }

    function pageTargetFromHref(href) {
        let url;
        try {
            url = new URL(href, window.location.href);
        } catch {
            return "";
        }

        if (url.origin !== window.location.origin) return "";

        const file = (url.pathname.split("/").pop() || "index.html").toLowerCase();
        if (file === "index.html") {
            const mapped = mapIndexHashTarget(url.hash);
            if (mapped) return mapped;
        }

        return `${file}${url.search || ""}${url.hash || ""}`;
    }

    function targetFile(target) {
        const base = String(target || "").split("?")[0].split("#")[0];
        return (base || "index.html").toLowerCase();
    }

    function requiresAuthTarget(target) {
        const file = targetFile(target);
        return PROTECTED_PAGES.has(file);
    }

    function requiresCompletedProfileTarget(target) {
        const file = targetFile(target);
        return PROFILE_REQUIRED_PAGES.has(file);
    }

    function setModalFeedback(message = "", isError = true) {
        if (!ui.feedback) return;
        ui.feedback.textContent = message;
        ui.feedback.style.color = isError ? "#ffc8b7" : "#aef6d2";
    }

    function setModalExpanded(expanded) {
        ui.modalCard?.classList.toggle("modal-expanded", Boolean(expanded));
    }

    function switchModalTab(mode) {
        const loginMode = mode === "login";
        ui.loginTab?.classList.toggle("is-active", loginMode);
        ui.registerTab?.classList.toggle("is-active", !loginMode);
        ui.loginForm?.classList.toggle("hidden", !loginMode);
        ui.registerForm?.classList.toggle("hidden", loginMode);
    }

    function closeAuthModal(clearPending = false) {
        ui.modal?.classList.add("hidden");
        setModalExpanded(false);
        setModalFeedback("");
        if (clearPending) state.pendingNavigation = "";
    }

    function closeProfileModal(clearPending = false) {
        ui.profileModal?.classList.add("hidden");
        if (clearPending) state.pendingProfileNavigation = "";
    }

    function openAuthModal() {
        ui.modal?.classList.remove("hidden");
    }

    function formatMissingProfileFields(missingFields = []) {
        const labels = [];
        if (missingFields.includes("fullName")) labels.push("prenom et nom");
        if (missingFields.includes("phoneNumber")) labels.push("numero de telephone");
        if (missingFields.includes("identityDocument")) labels.push("piece justificative");
        if (missingFields.includes("country")) labels.push("pays de residence");
        return labels;
    }

    function updateProfileModalMessage(target = "") {
        if (!ui.profileMessage) return;
        const completion = getProfileCompletion();
        const labels = formatMissingProfileFields(completion.missingFields);
        const missingText = labels.length ? labels.join(", ") : "aucun champ";
        const actionLabel = requiresCompletedProfileTarget(target) ? "cette action" : "continuer";
        if (isUserVerified()) {
            ui.profileMessage.textContent = "Votre compte est deja verifie.";
            return;
        }
        if (completion.percent >= 75) {
            ui.profileMessage.textContent = "Votre dossier est en attente d'analyse (5-10 min). Vérifiez vos messages pour la validation. Vous pouvez aussi mettre à jour vos pièces.";
            return;
        }
        ui.profileMessage.textContent = `Profil a ${completion.percent}%. Pour ${actionLabel}, ajoutez: ${missingText}.`;
    }

    function openProfileCompletionGate(target = "") {
        ensureAuthModal();
        state.pendingProfileNavigation = target || state.pendingProfileNavigation || currentTarget();
        updateProfileModalMessage(state.pendingProfileNavigation);
        const completion = getProfileCompletion();
        const actionBtn = document.getElementById("cc-profile-complete");
        if (actionBtn) {
            actionBtn.textContent = completion.percent >= 75 ? "Mettre a jour mes infos" : "Completer maintenant";
        }
        ui.profileModal?.classList.remove("hidden");
    }

    function openAuthGate(target = "") {
        ensureAuthModal();
        state.pendingNavigation = target || state.pendingNavigation || currentTarget();

        ui.gatePanel?.classList.remove("hidden");
        ui.formPanel?.classList.add("hidden");
        setModalExpanded(false);
        setModalFeedback("");
        openAuthModal();
    }

    function openAuthForms(mode = "login") {
        ensureAuthModal();

        ui.gatePanel?.classList.add("hidden");
        ui.formPanel?.classList.remove("hidden");
        switchModalTab(mode);
        setModalExpanded(true);
        setModalFeedback("");
        openAuthModal();
    }

    function isGoogleUser(user) {
        if (!user) return false;
        // Check various places where Supabase stores the provider info
        return user?.app_metadata?.provider === 'google' ||
            user?.user_metadata?.provider === 'google' ||
            (user?.identities && Array.isArray(user.identities) && user.identities[0]?.provider === 'google');
    }

    /**
     * Returns false if user already has country info (no popup needed),
     * or an object describing what fields to ask for: { needsName: true/false }
     */
    function needsCountryInfo(user) {
        if (!user) return false;
        const hasCountry = Boolean(user?.country || user?.user_metadata?.country);
        if (hasCountry) return false;
        const isGoogle = isGoogleUser(user);
        const hasName = Boolean(user?.fullName || user?.full_name || user?.user_metadata?.full_name);
        return { needsName: !isGoogle && !hasName };
    }

    function openCountryInfoPopup(needs) {
        const modal = document.getElementById("cc-country-modal");
        if (!modal) return;

        const nameFields = document.getElementById("cc-country-name-fields");
        if (nameFields) {
            nameFields.classList.toggle("hidden", !needs?.needsName);
            // Remove required attribute when hidden
            const fn = document.getElementById("cc-country-firstname");
            const ln = document.getElementById("cc-country-lastname");
            if (fn) fn.required = !!needs?.needsName;
            if (ln) ln.required = !!needs?.needsName;
        }

        const feedback = document.getElementById("cc-country-feedback");
        if (feedback) feedback.textContent = "";

        modal.classList.remove("hidden");
    }

    function closeCountryInfoPopup() {
        const modal = document.getElementById("cc-country-modal");
        if (modal) modal.classList.add("hidden");
    }

    async function submitCountryInfo() {
        const firstName = String(document.getElementById("cc-country-firstname")?.value || "").trim();
        const lastName = String(document.getElementById("cc-country-lastname")?.value || "").trim();
        const country = String(document.getElementById("cc-country-input")?.value || "").trim();

        if (!country) {
            throw new Error("Veuillez sélectionner votre pays de résidence.");
        }

        // Validate country is in the official list
        const normalize = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        const valid = (COUNTRY_OPTIONS || []).map(c => normalize(c));
        if (!valid.includes(normalize(country))) {
            throw new Error("Veuillez choisir un pays valide dans la liste.");
        }

        const body = { country };

        // If name fields were shown (non-Google users), combine and save
        const nameFields = document.getElementById("cc-country-name-fields");
        if (nameFields && !nameFields.classList.contains("hidden")) {
            if (!firstName || !lastName) {
                throw new Error("Veuillez saisir votre prénom et votre nom.");
            }
            body.fullName = `${firstName} ${lastName}`;
        }

        // Save to Supabase profiles table directly
        if (window.ccSupabase) {
            const userId = state.user?.id;
            if (!userId) throw new Error("Utilisateur non connecté.");

            const updateData = { country };
            if (body.fullName) updateData.full_name = body.fullName;

            const { error } = await window.ccSupabase
                .from("profiles")
                .update(updateData)
                .eq("id", userId);
            if (error) throw error;

            // Also update the local user state
            if (state.user) {
                state.user.country = country;
                if (body.fullName) {
                    state.user.fullName = body.fullName;
                    state.user.full_name = body.fullName;
                }
            }
        } else {
            // Fallback: use the API
            await api("/api/users/me/profile", {
                method: "PATCH",
                body
            });
        }
    }

    function onModalAuthSuccess(payload) {
        // Pas de jeton = compte cree mais confirmation d'e-mail requise par Supabase
        // (ou reponse OTP mal transmise). Continuer redirigerait vers une page
        // protegee sans session, puis renverrait sur l'accueil.
        if (!payload || !payload.token) {
            openAuthForms("login");
            if (ui.feedbackDetails) {
                ui.feedbackDetails.textContent = "Compte cree. Confirmez votre adresse e-mail (lien recu par mail), puis connectez-vous.";
                ui.feedbackDetails.style.color = "#aef6d2";
            }
            return;
        }
        const baseUser = payload.user || {};
        const mergedUser = baseUser.user_metadata
            ? { ...baseUser, ...baseUser.user_metadata }
            : baseUser;
        setSession(payload.token, mergedUser);
        try {
            if (payload.refreshToken) localStorage.setItem("cc_refresh_token", payload.refreshToken);
        } catch (e) { /* stockage indisponible */ }
        updateHeaderUi();
        closeAuthModal(false);

        // Check if we need to ask for country info first
        const needsCountry = needsCountryInfo(payload.user);
        if (needsCountry) {
            openCountryInfoPopup(needsCountry);
            return;
        }

        const target = state.pendingNavigation || nextPath("dashboard.html");
        state.pendingNavigation = "";

        if (!isUserVerified(payload.user)) {
            if (requiresCompletedProfileTarget(target)) {
                openProfileCompletionGate(target);
                return;
            }
        }

        window.location.href = target;
    }

    async function submitModalLogin(event) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const payload = await api("/api/auth/login", {
            method: "POST",
            auth: false,
            body: {
                email: String(data.get("email") || "").trim(),
                password: String(data.get("password") || "")
            }
        });
        onModalAuthSuccess(payload);
    }

    async function submitModalRegister(event) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const payload = await api("/api/auth/register", {
            method: "POST",
            auth: false,
            body: {
                fullName: String(data.get("fullName") || "").trim(),
                email: String(data.get("email") || "").trim(),
                password: String(data.get("password") || ""),
                role: String(data.get("userRole") || "user"),
                country: String(data.get("country") || "").trim()
            }
        });
        onModalAuthSuccess(payload);
    }

    function ensureAuthModal() {
        if (ui.initialized) return;

        const holder = document.createElement("div");
        holder.innerHTML = `
<div id="cc-auth-modal" class="modal hidden" role="dialog" aria-modal="true">
    <div class="modal-card" id="cc-auth-modal-card">
        <button id="cc-auth-close" class="close-modal" aria-label="Fermer">x</button>

        <!-- STEP 1: AUTH HUB (PHONE FIRST) -->
        <section id="cc-auth-hub-panel" class="modal-panel">
            <div class="auth-hub-header">
                <h2 id="cc-auth-title" class="auth-hub-title">Bienvenue à nouveau</h2>
            </div>

            <!-- PRIMARY ENTRY (PHONE BY DEFAULT) -->
            <div id="cc-auth-primary-entry">
                <div class="phone-input-group">
                    <select id="cc-auth-country-code" class="cc-country-select auth-input">
                        ${COUNTRY_OPTIONS.map(c => `<option value="${COUNTRY_CALLING_CODES[c] || '+33'}">${c} (${COUNTRY_CALLING_CODES[c] || '+33'})</option>`).join("")}
                    </select>
                    
                    <div class="cc-phone-input-container">
                        <label style="position: absolute; top: -10px; left: 20px; background: #1a1b1e; padding: 0 8px; font-size: 0.8rem; color: #4c82ff; font-weight: 600;">Numéro de téléphone</label>
                        <span class="prefix" id="cc-phone-prefix-display">+33</span>
                        <input type="tel" id="cc-auth-phone-input" class="cc-phone-raw-input" placeholder="0 00 00 00 00">
                    </div>
                </div>
            </div>

            <!-- ALTERNATIVE ENTRY (HIDDEN INITIALLY) -->
            <div id="cc-auth-email-entry" class="hidden">
                <div class="auth-email-group" style="margin-top: 10px;">
                    <label style="font-size: 0.8rem; color: #4c82ff; font-weight: 600; margin-left: 5px;">Adresse e-mail</label>
                    <input type="email" id="cc-auth-email-input" class="auth-input" placeholder="exemple@mail.com">
                </div>
            </div>

            <button id="cc-auth-continue-main" class="btn primary" style="width:100%; padding: 16px; border-radius: 30px; background: black; color: white; margin-top: 2rem; font-size: 1.1rem; font-weight: 700;">Continuer</button>

            <div class="auth-footer-links" style="margin-top: 1.5rem;">
                <p id="cc-auth-switch-text" style="color: #333; font-weight: 500;">Vous n’avez pas encore de compte ?</p>
                <a href="#" id="cc-auth-switch-btn" style="color: #4c82ff; font-weight: 600; font-size: 1rem;">Inscrivez-vous</a>
            </div>

            <div class="auth-divider">OU</div>

            <div class="social-buttons-grid">
                <button class="social-btn" data-provider="google" style="background: white; border: 1px solid #e0e0e0; padding: 14px; border-radius: 30px;">
                    <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" style="width: 20px;">
                    Continuer avec Google
                </button>
                
                <button id="cc-auth-toggle-email" class="social-btn btn-email" style="padding: 14px; border-radius: 30px;">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px;"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                    Continuer avec un e-mail
                </button>
            </div>
            
            <p id="cc-auth-hub-feedback" class="auth-feedback"></p>
        </section>

        <datalist id="cc-country-datalist">
            ${COUNTRY_OPTIONS.map(c => `<option value="${c}">`).join("")}
        </datalist>

        <!-- STEP 2: PASSWORD/PROFILE -->
        <section id="cc-auth-details-panel" class="modal-panel hidden">
            <button id="cc-auth-details-back" class="btn ghost sm" style="margin-bottom: 1rem;"><- Retour</button>
            <h3 id="cc-auth-details-title">Connectez-vous</h3>
            
            <form id="cc-auth-details-form" class="auth-form">
                <div id="cc-register-only-fields" class="hidden">
                    <div id="cc-role-selection" style="margin-bottom: 1rem;">
                        <p style="font-size: 0.85rem; margin-bottom: 8px;">Je m'inscris en tant que :</p>
                        <div class="auth-tab-row">
                            <button type="button" class="tab is-active" data-role="user">Utilisateur</button>
                            <button type="button" class="tab" data-role="partner">Partenaire</button>
                        </div>
                        <input type="hidden" name="userRole" id="cc-details-role" value="user">
                    </div>
                    <label>Nom complet<input type="text" name="fullName" class="auth-input" placeholder="Jean Dupont"></label>
                </div>

                <label>Mot de passe<input type="password" name="password" class="auth-input" minlength="8" required placeholder="••••••••"></label>
                
                <div id="cc-register-only-fields-2" class="hidden">
                    <label>Pays de résidence<input type="text" name="country" list="cc-country-datalist" class="auth-input" placeholder="Ex: France"></label>
                </div>

                <button type="submit" id="cc-auth-submit-details" class="btn primary" style="width:100%; margin-top: 1rem; padding: 14px;">Confirmer</button>
            </form>
            
            <p id="cc-auth-details-feedback" class="auth-feedback"></p>
        </section>

        <!-- STEP OTP -->
        <section id="cc-auth-phone-panel" class="modal-panel hidden">
            <button id="cc-auth-phone-back" class="btn ghost sm" style="margin-bottom: 1rem;"><- Retour</button>
            <h3>Code de vérification</h3>
            <p>Saisissez le code envoyé par SMS.</p>
            <form id="cc-auth-phone-form" class="auth-form" style="margin-top: 1.5rem;">
                <input type="text" id="cc-auth-otp-input" class="auth-input" placeholder="123 456" required>
                <button type="submit" class="btn primary" style="width: 100%; padding: 14px;">Vérifier le code</button>
            </form>
            <p id="cc-auth-phone-feedback" class="auth-feedback"></p>
        </section>
    </div>
</div>

<div id="cc-profile-modal" class="modal hidden" role="dialog" aria-modal="true">
    <div class="modal-card">
        <button id="cc-profile-close" class="close-modal" aria-label="Fermer">x</button>
        <section class="modal-panel">
            <h3>Profil incomplet</h3>
            <p id="cc-profile-message">Vous devez completer votre profil pour continuer.</p>
            <div class="gate-actions">
                <button id="cc-profile-complete" class="btn primary">Completer maintenant</button>
                <button id="cc-profile-later" class="btn ghost">Plus tard</button>
            </div>
        </section>
    </div>
</div>

<!-- COUNTRY INFO MODAL - Appears after registration or login if country is missing -->
<div id="cc-country-modal" class="modal hidden" role="dialog" aria-modal="true">
    <div class="modal-card" style="max-width: 480px;">
        <section class="modal-panel">
            <div style="text-align: center; margin-bottom: 1.5rem;">
                <div style="width: 60px; height: 60px; background: linear-gradient(135deg, #4c82ff, #10b981); border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 1rem;">
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="12" y1="16" x2="12" y2="12"></line>
                        <line x1="12" y1="8" x2="12.01" y2="8"></line>
                    </svg>
                </div>
                <h3 style="margin: 0 0 0.5rem; font-size: 1.3rem;">Informations requises</h3>
                <p style="color: var(--muted); font-size: 0.9rem; margin: 0;">Pour finaliser votre inscription, veuillez compléter ces informations.</p>
            </div>
            <form id="cc-country-form" class="auth-form">
                <!-- Name fields (hidden for Google users) -->
                <div id="cc-country-name-fields">
                    <label>Prénom<input type="text" id="cc-country-firstname" class="auth-input" placeholder="Jean" required></label>
                    <label>Nom<input type="text" id="cc-country-lastname" class="auth-input" placeholder="Dupont" required></label>
                </div>
                <label>Pays de résidence
                    <input type="text" id="cc-country-input" class="auth-input" list="cc-country-list-modal" placeholder="Ex: France" required>
                </label>
                <datalist id="cc-country-list-modal">
                    ${COUNTRY_OPTIONS.map(c => `<option value="${c}">`).join("")}
                </datalist>
                <button type="submit" id="cc-country-submit-btn" class="btn primary" style="width:100%; margin-top: 1.5rem; padding: 14px; font-size: 1.05rem;">
                    Enregistrer
                </button>
            </form>
            <p id="cc-country-feedback" class="auth-feedback" style="margin-top: 0.8rem;"></p>
        </section>
    </div>
</div>`;

        while (holder.firstElementChild) document.body.appendChild(holder.firstElementChild);

        ui.modal = document.getElementById("cc-auth-modal");
        ui.hubPanel = document.getElementById("cc-auth-hub-panel");
        ui.detailsPanel = document.getElementById("cc-auth-details-panel");
        ui.phonePanel = document.getElementById("cc-auth-phone-panel");
        ui.emailInput = document.getElementById("cc-auth-email-input");
        ui.phoneInput = document.getElementById("cc-auth-phone-input");
        ui.detailsForm = document.getElementById("cc-auth-details-form");
        ui.feedbackHub = document.getElementById("cc-auth-hub-feedback");
        ui.feedbackDetails = document.getElementById("cc-auth-details-feedback");
        // setModalFeedback() ecrivait dans ui.feedback, jamais affecte : tous ses
        // messages (dont les erreurs de porte d'authentification) etaient perdus.
        ui.feedback = ui.feedbackHub;
        ui.profileModal = document.getElementById("cc-profile-modal");

        let currentMode = "login";
        let currentMethod = "phone"; // "phone" or "email"

        const updateHubMode = (mode) => {
            currentMode = mode;
            const title = document.getElementById("cc-auth-title");
            const switchText = document.getElementById("cc-auth-switch-text");
            const switchBtn = document.getElementById("cc-auth-switch-btn");
            const detailsTitle = document.getElementById("cc-auth-details-title");

            if (mode === "login") {
                title.textContent = "Bienvenue à nouveau";
                switchText.textContent = "Vous n’avez pas encore de compte ?";
                switchBtn.textContent = "Inscrivez-vous";
                detailsTitle.textContent = "Connectez-vous";
                document.querySelectorAll("#cc-register-only-fields, #cc-register-only-fields-2").forEach(el => el.classList.add("hidden"));
            } else {
                title.textContent = "Créer un compte";
                switchText.textContent = "Vous avez déjà un compte ?";
                switchBtn.textContent = "Connexion";
                detailsTitle.textContent = "Finalisez votre inscription";
                document.querySelectorAll("#cc-register-only-fields, #cc-register-only-fields-2").forEach(el => el.classList.remove("hidden"));
            }
        };

        const switchMethod = (method) => {
            currentMethod = method;
            const phoneEntry = document.getElementById("cc-auth-primary-entry");
            const emailEntry = document.getElementById("cc-auth-email-entry");
            const toggleBtn = document.getElementById("cc-auth-toggle-email");

            if (method === "email") {
                phoneEntry.classList.add("hidden");
                emailEntry.classList.remove("hidden");
                toggleBtn.innerHTML = `
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px;"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 18.92z"></path></svg>
                    Continuer avec un téléphone
                `;
            } else {
                phoneEntry.classList.remove("hidden");
                emailEntry.classList.add("hidden");
                toggleBtn.innerHTML = `
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 8px;"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                    Continuer avec un e-mail
                `;
            }
        };

        document.getElementById("cc-auth-close")?.addEventListener("click", () => closeAuthModal(true));
        document.getElementById("cc-auth-switch-btn")?.addEventListener("click", (e) => {
            e.preventDefault();
            updateHubMode(currentMode === "login" ? "register" : "login");
        });

        document.getElementById("cc-auth-toggle-email")?.addEventListener("click", (e) => {
            e.preventDefault();
            switchMethod(currentMethod === "phone" ? "email" : "phone");
        });

        document.getElementById("cc-auth-country-code")?.addEventListener("change", (e) => {
            document.getElementById("cc-phone-prefix-display").textContent = e.target.value;
        });

        document.getElementById("cc-auth-continue-main")?.addEventListener("click", async () => {
            if (currentMethod === "phone") {
                const prefix = document.getElementById("cc-auth-country-code").value;
                const number = ui.phoneInput.value.replace(/\s+/g, "");
                if (number.length < 6) {
                    ui.feedbackHub.textContent = "Numéro invalide.";
                    return;
                }
                try {
                    ui.feedbackHub.textContent = "Envoi du code...";
                    const { error } = await window.ccSupabase.auth.signInWithOtp({ phone: prefix + number });
                    if (error) throw error;
                    ui.hubPanel.classList.add("hidden");
                    ui.phonePanel.classList.remove("hidden");
                } catch (err) {
                    ui.feedbackHub.textContent = err.message;
                }
            } else {
                const email = ui.emailInput.value.trim();
                if (!email || !email.includes("@")) {
                    ui.feedbackHub.textContent = "Email invalide.";
                    return;
                }
                ui.hubPanel.classList.add("hidden");
                ui.detailsPanel.classList.remove("hidden");
            }
        });

        document.getElementById("cc-auth-details-back")?.addEventListener("click", () => {
            ui.detailsPanel.classList.add("hidden");
            ui.hubPanel.classList.remove("hidden");
        });

        document.getElementById("cc-auth-phone-back")?.addEventListener("click", () => {
            ui.phonePanel.classList.add("hidden");
            ui.hubPanel.classList.remove("hidden");
        });

        ui.detailsPanel.querySelectorAll(".tab").forEach(tab => {
            tab.addEventListener("click", () => {
                ui.detailsPanel.querySelectorAll(".tab").forEach(t => t.classList.remove("is-active"));
                tab.classList.add("is-active");
                document.getElementById("cc-details-role").value = tab.dataset.role;
            });
        });

        ui.hubPanel.querySelectorAll(".social-btn[data-provider]").forEach(btn => {
            btn.addEventListener("click", async () => {
                const provider = btn.dataset.provider;
                try {
                    const pathPrefix = window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/') + 1);
                    const redirectUrl = window.location.origin + pathPrefix + "results.html";
                    const { error } = await window.ccSupabase.auth.signInWithOAuth({
                        provider,
                        options: { redirectTo: redirectUrl }
                    });
                    if (error) throw error;
                } catch (err) {
                    ui.feedbackHub.textContent = err.message;
                }
            });
        });

        ui.detailsForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const email = ui.emailInput.value.trim();
            const data = new FormData(ui.detailsForm);
            const password = data.get("password");
            try {
                ui.feedbackDetails.textContent = "Traitement...";
                let result;
                if (currentMode === "login") {
                    result = await api("/api/auth/login", {
                        method: "POST",
                        auth: false,
                        body: { email, password }
                    });
                } else {
                    result = await api("/api/auth/register", {
                        method: "POST",
                        auth: false,
                        body: {
                            email,
                            password,
                            fullName: data.get("fullName"),
                            country: data.get("country"),
                            role: data.get("userRole")
                        }
                    });
                }
                onModalAuthSuccess(result);
            } catch (err) {
                ui.feedbackDetails.textContent = err.message;
            }
        });

        document.getElementById("cc-auth-phone-form")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const prefix = document.getElementById("cc-auth-country-code").value;
            const phone = prefix + ui.phoneInput.value.replace(/\s+/g, "");
            const token = document.getElementById("cc-auth-otp-input").value;
            try {
                const { error, data } = await window.ccSupabase.auth.verifyOtp({ phone, token, type: "sms" });
                if (error) throw error;
                // onModalAuthSuccess attend { token, refreshToken, user } :
                // l'ancien appel passait { session } et laissait donc l'utilisateur
                // sans jeton -> redirection vers une page protegee puis retour accueil.
                onModalAuthSuccess({
                    token: data.session?.access_token || "",
                    refreshToken: data.session?.refresh_token || "",
                    user: data.user
                });
            } catch (err) {
                document.getElementById("cc-auth-phone-feedback").textContent = err.message;
            }
        });

        ui.profileModal.querySelector("#cc-profile-complete").addEventListener("click", () => {
            window.location.href = "dashboard.html";
        });
        ui.profileModal.querySelector("#cc-profile-later").addEventListener("click", () => closeProfileModal(true));

        // Country info form submit
        const countryForm = document.getElementById("cc-country-form");
        if (countryForm) {
            countryForm.addEventListener("submit", async (e) => {
                e.preventDefault();
                const feedback = document.getElementById("cc-country-feedback");
                const submitBtn = document.getElementById("cc-country-submit-btn");
                try {
                    if (feedback) {
                        feedback.textContent = "Enregistrement...";
                        feedback.style.color = "#aef6d2";
                    }
                    if (submitBtn) {
                        submitBtn.disabled = true;
                        submitBtn.textContent = "Enregistrement...";
                    }
                    await submitCountryInfo();
                    closeCountryInfoPopup();
                    // After saving, redirect normally
                    // If pendingNavigation is set (from registration/login flow), use it
                    // Otherwise stay on current page
                    const target = state.pendingNavigation || currentTarget();
                    state.pendingNavigation = "";
                    window.location.href = target;
                } catch (err) {
                    if (feedback) {
                        feedback.textContent = err.message || "Erreur lors de l'enregistrement.";
                        feedback.style.color = "#ffc8b7";
                    }
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.textContent = "Enregistrer";
                    }
                }
            });
        }

        ui.initialized = true;
    }

    function updateHeaderUi() {
        const headerAuth = document.querySelector(".header-auth");
        if (!headerAuth) return;

        const authed = Boolean(state.user && state.token);
        const isAdmin = authed && String(state.user.role || "").toLowerCase() === "admin";
        const userName = authed ? (state.user.fullName || state.user.email || "Connecté") : "";

        const calmToggle = document.getElementById("calm-mode-toggle");

        headerAuth.innerHTML = calmToggle ? calmToggle.outerHTML : "";

        injectLanguageToggle();

        if (!authed) {
            const btn = document.createElement("a");
            btn.id = "auth-open-btn";
            btn.href = "auth.html";
            btn.className = "btn primary";
            btn.textContent = state.lang === "en" ? "Sign In" : "Login";
            headerAuth.appendChild(btn);

            btn.addEventListener("click", (e) => {
                e.preventDefault();
                state.pendingNavigation = currentTarget();
                openAuthGate(state.pendingNavigation);
            });
        } else {
            const menuHtml = `
                <div class="user-menu" id="cc-user-menu">
                    <button class="user-trigger" id="cc-user-trigger">
                        <span>${escapeHtml(userName)}</span>
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M6 9l6 6 6-6" />
                        </svg>
                    </button>
                    <div class="user-dropdown">
                        ${isAdmin ? '<a href="admin.html">Admin Panel</a>' : ""}
                        <a href="dashboard.html">Dashboard</a>
                        <a href="post_trip.html">Publier un trajet</a>
                        <button class="logout-item" id="cc-logout-btn">${state.lang === "en" ? "Sign Out" : "Quitter"}</button>
                    </div>
                </div>
            `;
            const temp = document.createElement("div");
            temp.innerHTML = menuHtml;
            headerAuth.appendChild(temp.firstElementChild);

            const menu = document.getElementById("cc-user-menu");
            const trigger = document.getElementById("cc-user-trigger");
            if (trigger && menu) {
                trigger.addEventListener("click", (e) => {
                    e.stopPropagation();
                    menu.classList.toggle("is-active");
                });
            }

            const logoutBtn = document.getElementById("cc-logout-btn");
            if (logoutBtn) {
                logoutBtn.addEventListener("click", async () => {
                    await window.ccSupabase.auth.signOut();
                    // Nettoyer AUSSI le refresh_token : sinon la restauration de session
                    // (supabase-init.js) reconnecterait l'utilisateur tout seul.
                    localStorage.removeItem("cc_auth_token");
                    localStorage.removeItem("cc_refresh_token");
                    window.location.href = 'index.html';
                });
            }

            document.addEventListener("click", () => {
                menu?.classList.remove("is-active");
            }, { once: false });
        }

        const newCalmToggle = document.getElementById("calm-mode-toggle");
        if (newCalmToggle) {
            newCalmToggle.addEventListener("click", () => {
                document.body.classList.toggle("is-calm");
                const isCalm = document.body.classList.contains("is-calm");
                localStorage.setItem("calm-mode", isCalm);
            });
        }

        const file = currentFile();
        document.querySelectorAll(".main-nav .nav-link").forEach(link => {
            const href = link.getAttribute("href");
            if (!href) return;
            const isActive = href === file || (file === "index.html" && href === "index.html");
            link.classList.toggle("is-active", isActive);
        });

        applyTranslations();
        syncHeaderMobileUi();
    }


    function syncHeaderMobileUi() {
        const authed = Boolean(state.user && state.token);
        const isAdmin = authed && String(state.user.role || "").toLowerCase() === "admin";
        const isPartner = authed && String(state.user.role || "").toLowerCase() === "partner";
        const nav = document.querySelector(".mobile-bottom-nav");
        if (!nav) return;

        const file = currentFile();

        // Sync active class for existing generic mobile links
        nav.querySelectorAll(".mob-nav-item").forEach(item => {
            const href = item.getAttribute("href");
            if (!href) return;
            const isActive = href === file || (file === "index.html" && href === "index.html");
            item.classList.toggle("active", isActive);
        });

        // Admin Link
        let adminLink = document.getElementById("mobile-admin-link");
        if (isAdmin) {
            if (!adminLink) {
                const a = document.createElement("a");
                a.id = "mobile-admin-link";
                a.href = "admin.html";
                a.className = "mob-nav-item";
                a.innerHTML = `
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                    </svg>
                    <span>Admin</span>`;
                nav.appendChild(a);
                adminLink = a;
            }
            adminLink.classList.remove("hidden");
            const file = currentFile();
            const isAtAdmin = file === "admin.html" || file === "approvals.html";
            adminLink.classList.toggle("active", isAtAdmin);
        } else if (adminLink) {
            adminLink.remove();
        }

        // Partner Link
        let partnerMobileLink = document.getElementById("mobile-partner-link");
        if (isPartner) {
            if (!partnerMobileLink) {
                const a = document.createElement("a");
                a.id = "mobile-partner-link";
                a.href = "partner.html";
                a.className = "mob-nav-item";
                a.innerHTML = `
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                    </svg>
                    <span>Partenaire</span>`;
                // Insert before dashboard/profile link (last child)
                const lastChild = nav.lastElementChild;
                if (lastChild) nav.insertBefore(a, lastChild);
                else nav.appendChild(a);
                partnerMobileLink = a;
            }
            partnerMobileLink.classList.remove("hidden");
            const file = currentFile();
            partnerMobileLink.classList.toggle("active", file === "partner.html");
        } else if (partnerMobileLink) {
            partnerMobileLink.remove();
        }
    }

    // ── Notification Badges ────────────────────────────────────────────
    let _notifPollingTimer = null;

    function _applyBadgeToLink(link, chatCount, adminCount) {
        if (!link) return;
        // Wrap the content in a nav-notif-wrapper if not already done
        let wrapper = link.querySelector(".nav-notif-wrapper");
        if (!wrapper) {
            // Move all existing children into wrapper
            wrapper = document.createElement("span");
            wrapper.className = "nav-notif-wrapper";
            while (link.firstChild) wrapper.appendChild(link.firstChild);
            link.appendChild(wrapper);
        }

        // Remove old badges
        link.querySelectorAll(".notif-badge, .notif-badge-admin").forEach(el => el.remove());

        if (adminCount > 0) {
            // Yellow triangle (admin beats chat in priority)
            const tri = document.createElement("span");
            tri.className = "notif-badge-admin";
            tri.setAttribute("aria-label", `${adminCount} message(s) administrateur`);
            wrapper.appendChild(tri);
        } else if (chatCount > 0) {
            // Red circle bubble
            const bubble = document.createElement("span");
            bubble.className = "notif-badge";
            bubble.textContent = chatCount > 99 ? "99+" : String(chatCount);
            bubble.setAttribute("aria-label", `${chatCount} message(s) non lu(s)`);
            wrapper.appendChild(bubble);
        }
    }

    async function syncNotificationBadges() {
        if (!state.user || !state.token) return;
        try {
            const counts = await api("/api/me/notification-counts");
            const chat = Number(counts?.chatUnread || 0);
            const admin = Number(counts?.adminUnread || 0);

            // Desktop nav
            const desktopLinks = document.querySelectorAll(".main-nav a[href*='chat.html']");
            desktopLinks.forEach(link => _applyBadgeToLink(link, chat, admin));

            // Mobile bottom nav
            const mobileLinks = document.querySelectorAll(".mobile-bottom-nav a[href*='chat.html']");
            mobileLinks.forEach(link => _applyBadgeToLink(link, chat, admin));

        } catch {
            // Silently ignore – don't disrupt the UI if the call fails
        }
    }

    function startNotifPolling() {
        // Désactivé : le polling retournait toujours {chatUnread:0, adminUnread:0}
        // Réactiver quand le système de notifications sera implémenté
    }

    function stopNotifPolling() {
        if (_notifPollingTimer) {
            clearInterval(_notifPollingTimer);
            _notifPollingTimer = null;
        }
    }

    function bindHeaderEvents() {
        const logoutBtn = document.getElementById("logout-btn");
        if (logoutBtn && !logoutBtn.dataset.bound) {
            logoutBtn.dataset.bound = "true";
            logoutBtn.addEventListener("click", async () => {
                await logout();
                updateHeaderUi();
                window.location.href = "index.html";
            });
        }
    }

    function initProtectedNavigationInterceptor() {
        if (document.body.dataset.ccProtectedBound === "true") return;
        document.body.dataset.ccProtectedBound = "true";

        document.addEventListener("click", (event) => {
            const target = event.target;
            if (!(target instanceof HTMLElement)) return;
            if (target.closest("#cc-auth-modal")) return;
            if (target.closest("#cc-profile-modal")) return;

            const link = target.closest("a[href]");
            if (!link) return;

            const href = String(link.getAttribute("href") || "").trim();
            if (!href) return;
            if (href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) return;

            const pageTarget = pageTargetFromHref(href);
            if (!pageTarget) return;

            const page = targetFile(pageTarget);
            if (page === "auth.html" || page === "verification.html") return;
            if (!requiresAuthTarget(pageTarget)) return;

            if (!state.user || !state.token) {
                event.preventDefault();
                openAuthGate(pageTarget);
                return;
            }

            if (requiresCompletedProfileTarget(pageTarget) && !isUserVerified()) {
                event.preventDefault();
                openProfileCompletionGate(pageTarget);
            }
        }, true);
    }

    function requireAuth(target) {
        if (state.user && state.token) return true;
        openAuthGate(target || currentTarget());
        return false;
    }

    function requireProfileCompletion(target) {
        if (!requireAuth(target)) return false;
        if (isUserVerified()) return true;
        openProfileCompletionGate(target || currentTarget());
        return false;
    }

    // Purge silencieuse des offres dont la date de départ est passée
    async function purgeExpiredOffers() {
        try {
            const { error } = await window.ccSupabase.rpc('purge_expired_offers');
            if (error) console.warn('[CC] Purge offres expirées:', error.message);
        } catch (e) {
            // Silencieux — ne jamais bloquer l'init
        }
    }

    async function init(activePage = "") {
        await restoreSession();
        ensureAuthModal();
        updateHeaderUi();
        bindHeaderEvents();
        initProtectedNavigationInterceptor();

        if (state.user && state.token) {
            startNotifPolling();
        }

        // Purge silencieuse des offres expirées (arrière-plan, sans bloquer)
        purgeExpiredOffers().catch(() => { });

        // Chargement des taux de change depuis Supabase (non-bloquant, silencieux)
        loadExchangeRates().catch(() => { });

        if (!state.user && requiresAuthTarget(currentTarget())) {
            openAuthGate(currentTarget());
        }

        if (state.user && requiresCompletedProfileTarget(currentTarget()) && !isUserVerified()) {
            openProfileCompletionGate(currentTarget());
        }

        // Check if user needs to provide country info (for existing users logging in)
        if (state.user && state.token) {
            const needs = needsCountryInfo(state.user);
            if (needs) {
                const currentFileLower = currentFile();
                // Don't show on auth.html or verification.html to avoid conflicts
                if (currentFileLower !== "auth.html" && currentFileLower !== "verification.html") {
                    openCountryInfoPopup(needs);
                }
            }
        }

        if (activePage) {
            const links = Array.from(document.querySelectorAll(".main-nav .nav-link"));
            for (const link of links) {
                const href = String(link.getAttribute("href") || "").toLowerCase();
                const isMatch =
                    (activePage === "results" && href.includes("results.html")) ||
                    (activePage === "post_trip" && href.includes("post_trip.html")) ||
                    (activePage === "chat" && href.includes("chat.html")) ||
                    (activePage === "dashboard" && href.includes("dashboard.html")) ||
                    (activePage === "partner" && href.includes("partner.html")) ||
                    (activePage === "home" && (href === "index.html" || href === "/index.html")) ||
                    (activePage === "verification" && href.includes("verification.html"));
                link.classList.toggle("is-active", isMatch);
            }
        }

        document.documentElement.classList.add("cc-nav-ready");
        return state.user;
    }

    /**
     * Transforme un champ pays en autocomplete mobile-friendly (2026).
     * - Liste JS personnalisée (pas de datalist natif)
     * - Une seule flèche ▼
     * - Filtrage temps réel
     * - Sélection par clic uniquement
     * - Navigation clavier (↑↓ + Entrée)
     */
    // Cache pour la correspondance pays → code (requête Supabase légère)
    let _countryCodeMap = null;

    // Cache : ce pays possède-t-il des villes en base ?
    // Sert à NE PAS effacer la ville saisie quand la base ne contient aucune
    // ville pour ce pays (ex : Islande, Luxembourg) : on ne peut pas vérifier,
    // donc on ne refuse pas.
    const _paysAvecVilles = {};

    // ── LANGUE DES VILLES (Yoyo 2026-10-15) ──────────────────────────────────
    // La table `cities` porte desormais DEUX noms par ville :
    //   `name`    = nom international (anglais) — la liste historique ;
    //   `name_fr` = nom francais quand il existe, sinon le nom international.
    // Le site etant en francais, c'est la colonne francaise qui est cherchee ET
    // affichee. Pour le futur site multilingue, passer CC_VILLES_LANGUE a "auto" :
    // la liste suivra alors la langue du site (FR -> name_fr, EN -> name).
    const CC_VILLES_LANGUE = "fr";

    // Chercher AUSSI dans l'ancienne liste anglaise : taper « London » propose
    // quand meme « Londres ». Mettre false pour ne chercher que dans la liste
    // francaise (une ville anglaise connue de l'ancienne liste ne serait alors
    // plus reconnue, et les anciennes annonces enregistrees en anglais non plus).
    const CC_VILLES_CHERCHE_ANGLAIS = true;

    function langueVilles() {
        if (CC_VILLES_LANGUE === "auto") return state.lang === "en" ? "en" : "fr";
        return CC_VILLES_LANGUE;
    }

    // Colonne principale (cherchee et affichee) puis eventuellement la colonne
    // internationale, cherchée en secours.
    function colonnesVilles() {
        const principal = langueVilles() === "en" ? "name" : "name_fr";
        const secondaire = principal === "name" ? "name_fr" : "name";
        return CC_VILLES_CHERCHE_ANGLAIS ? [principal, secondaire] : [principal];
    }

    // Nom affiche pour une ligne de `cities` : le francais d'abord.
    function nomVille(ligne) {
        if (!ligne) return "";
        const nom = langueVilles() === "en" ? (ligne.name || ligne.name_fr)
                                            : (ligne.name_fr || ligne.name);
        return nom || "";
    }

    async function _paysPossedeVilles(code) {
        if (!code || !window.ccSupabase) return false;
        if (_paysAvecVilles[code] !== undefined) return _paysAvecVilles[code];
        try {
            const { count } = await window.ccSupabase.from('cities')
                .select('name', { count: 'exact', head: true }).eq('country_code', code);
            _paysAvecVilles[code] = (count || 0) > 0;
        } catch { _paysAvecVilles[code] = false; }
        return _paysAvecVilles[code];
    }

    // [FIX 2026-10-28] Codes ISO des pays presents dans la liste du formulaire
    // mais ABSENTS de la table `countries` (donc sans drapeau ni code stocke sur
    // l'annonce). Resolution 100 % locale : aucune ecriture en base, aucune
    // dependance reseau. Cle = nom normalise (accents/ponctuation ignores).
    const COUNTRY_ISO_FALLBACK = {
        "ouganda": "UG",
        "chypre": "CY",
        "luxembourg": "LU",
        "islande": "IS",
        "palestine": "PS",
        "birmanie": "MM",
        "cambodge": "KH",
        "coreedunord": "KP",
        "hongkong": "HK",
        "kirghizistan": "KG",
        "laos": "LA",
        "macao": "MO",
        "tadjikistan": "TJ",
        "taiwan": "TW",
        "turkmenistan": "TM",
        "jamaique": "JM",
        "kosovo": "XK",
        "antiguaetbarbuda": "AG",
        "micronesie": "FM",
        "ilesmarshall": "MH"
    };

    function _codeIsoLocal(paysName) {
        // normalize("NFD") decompose les accents ; [^a-z0-9] retire ensuite les
        // marques combinantes, les espaces et la ponctuation (une seule passe).
        const norm = (v) => String(v || "").toLowerCase().normalize("NFD")
            .replace(/[^a-z0-9]/g, "");
        return COUNTRY_ISO_FALLBACK[norm(paysName)] || null;
    }

    async function _getCountryCode(paysName) {
        if (!_countryCodeMap) _countryCodeMap = {};
        if (!paysName) return null;
        if (_countryCodeMap[paysName]) return _countryCodeMap[paysName];
        // Pays connus localement mais absents de la table : reponse immediate,
        // meme hors connexion (le drapeau s'affiche au lieu de rester vide).
        const codeLocal = _codeIsoLocal(paysName);
        if (codeLocal) {
            _countryCodeMap[paysName] = codeLocal;
            return codeLocal;
        }
        if (!window.ccSupabase) return null;
        try {
            // Normaliser pour la recherche (ignorer accents, casses)
            const norm = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
            const inputNorm = norm(paysName);

            // Chercher d'abord par nom exact (rapide)
            let { data } = await window.ccSupabase
                .from('countries').select('code,name').eq('name', paysName).maybeSingle();

            // Si pas trouvé, chercher par correspondance normalisée
            if (!data) {
                const { data: all } = await window.ccSupabase
                    .from('countries').select('code,name');
                if (all) {
                    data = all.find(c => norm(c.name) === inputNorm) || null;
                }
            }

            if (data) {
                _countryCodeMap[paysName] = data.code;
                _countryCodeMap[data.name] = data.code;
                return data.code;
            }
            _countryCodeMap[paysName] = null; // cache even misses
            return null;
        } catch { return null; }
    }

    // ── Verification des VILLES au moment de PUBLIER / MODIFIER une annonce ──────
    // Le pays etait deja reverifie a l'envoi ; la ville ne l'etait pas. Or le
    // controle du champ ne suffit pas : il se declenche quand on quitte le champ et
    // fait un aller-retour reseau. Taper une faute puis appuyer sur Entree (ou sur
    // « Publier ») enregistrait donc la faute, car l'envoi partait avant la fin du
    // controle. Cette fonction applique la MEME regle que le formulaire, au moment
    // de l'envoi : la ville doit exister pour le pays choisi (accents et casse
    // ignores) et est alors reecrite avec l'orthographe officielle.
    const _ACCENTS_VILLE = {
        a: "aàáâäãå", c: "cç", e: "eéèêë", i: "iíìîï",
        n: "nñ", o: "oóòôöõ", u: "uùúûü", y: "yýÿ"
    };

    function _ccNormaliserVille(t) {
        return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    }

    function _ccMotifVille(texte) {
        const base = _ccNormaliserVille(texte);
        if (!base) return "";
        let out = "";
        for (const ch of base) {
            if (_ACCENTS_VILLE[ch]) out += "[" + _ACCENTS_VILLE[ch] + "]";
            else if ("\\^$.|?*+()[]{}".includes(ch)) out += "\\" + ch;
            else out += ch;
        }
        return out;
    }

    // Villes du pays correspondant a la saisie (recherche tolerante aux accents).
    // Renvoie null si la base n'a pas pu etre interrogee (reseau) -> on ne bloque pas.
    async function _ccChercherVilles(code, texte) {
        const motif = _ccMotifVille(texte) || _ccNormaliserVille(texte);
        const brut = String(texte).trim().replace(/[%,()]/g, "");

        // Cherche dans les DEUX colonnes de noms (francais puis international) et
        // renvoie les noms AFFICHES (le francais). Renvoie null seulement si AUCUNE
        // colonne n'a pu etre interrogee -> l'appelant ne bloque pas la saisie.
        const tenter = async (colonne) => {
            try {
                const r = await window.ccSupabase.from('cities').select('name,name_fr')
                    .eq('country_code', code).filter(colonne, 'imatch', `.*${motif}.*`).limit(30);
                if (!r.error && r.data) return r.data.map(nomVille).filter(Boolean);
            } catch (e) { /* filtre imatch indisponible */ }
            try {
                const r2 = await window.ccSupabase.from('cities').select('name,name_fr')
                    .eq('country_code', code).ilike(colonne, `%${brut}%`).limit(30);
                if (r2 && !r2.error && r2.data) return r2.data.map(nomVille).filter(Boolean);
            } catch (e) { /* base injoignable */ }
            return null;
        };

        const resultats = await Promise.all(colonnesVilles().map(tenter));
        if (resultats.every(r => r === null)) return null;   // base injoignable

        const noms = [];
        const vus = {};
        resultats.forEach(liste => (liste || []).forEach(n => {
            if (n && !vus[n]) { vus[n] = 1; noms.push(n); }
        }));
        return noms;
    }

    /**
     * Controle d'une ville avant l'envoi d'une annonce.
     * @returns {Promise<{ok:boolean, ville:string, message?:string}>}
     */
    async function verifierVilleAnnonce(pays, ville) {
        const brut = String(ville || "").trim();
        if (!brut) {
            // Ville OPTIONNELLE (Yoyo 2026-10-04) : un champ vide est accepte, on ne bloque pas.
            return { ok: true, ville: "" };
        }
        if (!window.ccSupabase) return { ok: true, ville: brut };
        const code = await _getCountryCode(pays);
        if (!code) return { ok: true, ville: brut };    // pays inconnu de la base : rien a verifier

        // [PERF 2026-10-30] Cas normal (l'utilisateur a choisi une suggestion) :
        // une seule requete d'egalite insensible a la casse suffit. La recherche
        // complete ci-dessous (plusieurs requetes) coutait plusieurs secondes
        // avant de valider « Paris ». On ne l'utilise plus qu'en cas d'echec
        // (accents non saisis, faute de frappe, ville inconnue).
        try {
            const colonne = langueVilles() === "en" ? "name" : "name_fr";
            const cible = _ccNormaliserVille(brut);
            const { data: exacts, error: exactErr } = await window.ccSupabase
                .from("cities").select("name,name_fr")
                .eq("country_code", code)
                .ilike(colonne, brut.replace(/[%_]/g, ""))
                .limit(5);
            if (!exactErr && Array.isArray(exacts)) {
                const row = exacts.find((r) => _ccNormaliserVille(nomVille(r)) === cible)
                    || exacts.find((r) => _ccNormaliserVille(r.name) === cible);
                if (row) return { ok: true, ville: nomVille(row) };
            }
        } catch (e) { /* on retombe sur la recherche complete */ }

        const liste = await _ccChercherVilles(code, brut);
        if (liste === null) return { ok: true, ville: brut };   // base injoignable : on ne bloque pas
        const cible = _ccNormaliserVille(brut);
        const exact = liste.find(v => _ccNormaliserVille(v) === cible);
        if (exact) return { ok: true, ville: exact };   // orthographe officielle retablie
        const connues = await _paysPossedeVilles(code);
        if (!connues) return { ok: true, ville: brut }; // pays sans villes en base : saisie acceptee
        return {
            ok: false,
            ville: "",
            message: "Ville inconnue pour " + (pays || "ce pays") +
                " : choisissez une ville dans la liste."
        };
    }

    /**
     * Autocomplete ville lié au pays — requête Supabase légère.
     * Seules les villes du pays sélectionné sont chargées.
     */
    function setupCityAutocomplete(cityInput, countryInput) {
        if (!cityInput || !countryInput || cityInput.dataset.ccCityDone === "true") return;
        cityInput.dataset.ccCityDone = "true";

        const container = document.createElement("div");
        container.className = "cc-autocomplete-ctn";
        const wrapper = document.createElement("div");
        wrapper.className = "cc-input-wrapper";
        cityInput.parentNode.insertBefore(container, cityInput);
        wrapper.appendChild(cityInput);
        container.appendChild(wrapper);

        const list = document.createElement("ul");
        list.className = "cc-suggestions-list";
        container.appendChild(list);

        let _lastQuery = "";

        // --- Recherche de villes TOLERANTE AUX ACCENTS (bug Yoyo 2026-09) ---
        // Avant : on retirait les accents du texte saisi PUIS on l'envoyait a la base
        // en ILIKE. Resultat : « Sétif » etait introuvable, que le client tape
        // « setif » ou « Sétif » (19 % des villes francaises ont un accent).
        // Maintenant : on construit un motif tolerant ("setif" -> "s[eéèêë]t[iíìîï]f")
        // et on interroge la base avec imatch (regex insensible a la casse).
        const CLASSES_ACCENTS = {
            a: "aàáâäãå", c: "cç", e: "eéèêë", i: "iíìîï",
            n: "nñ", o: "oóòôöõ", u: "uùúûü", y: "yýÿ"
        };

        function motifTolerant(texte) {
            const base = String(texte || "").toLowerCase()
                .normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
            if (!base) return "";
            let out = "";
            for (const ch of base) {
                if (CLASSES_ACCENTS[ch]) {
                    out += "[" + CLASSES_ACCENTS[ch] + "]";
                } else if ("\\^$.|?*+()[]{}".includes(ch)) {
                    out += "\\" + ch;          // caractere special regex : echappe
                } else {
                    out += ch;
                }
            }
            return out;
        }

        async function rechercherVilles(pays, texte) {
            if (!pays || !texte || !window.ccSupabase) return [];
            const t = normaliserVille(texte);
            if (!t) return [];
            const code = await _getCountryCode(pays);
            if (!code) return [];
            const motif = motifTolerant(texte) || t;
            const brut = String(texte).trim().replace(/[%,()]/g, "");

            // Un seul point d'entree pour les requetes : imatch (regex, insensible aux
            // accents) puis repli automatique sur ilike si la librairie/le serveur
            // ne connait pas ce filtre. On interroge la colonne francaise ET la colonne
            // internationale, mais on n'AFFICHE jamais que le nom francais.
            const lancer = async (colonne, filtre, debut) => {
                // [FIX 2026-10-28] ORDER BY + limite plus large. Sans tri, la base
                // renvoyait 20 lignes arbitraires : pour « Par », les arrondissements
                // (« Paris 09 Opera »...) saturaient la limite et « Paris » n'etait
                // jamais proposee. L'ordre alphabetique place « Paris » avant
                // « Paris 09 ... » (chaine plus courte = triee en premier).
                try {
                    const r = await window.ccSupabase.from('cities').select('name,name_fr')
                        .eq('country_code', code).filter(colonne, 'imatch', filtre)
                        .order(colonne, { ascending: true }).limit(50);
                    if (!r.error && r.data) return r.data;
                } catch (e) { /* filtre imatch indisponible */ }
                try {
                    const r2 = await window.ccSupabase.from('cities').select('name,name_fr')
                        .eq('country_code', code).ilike(colonne, debut ? `${brut}%` : `%${brut}%`)
                        .order(colonne, { ascending: true }).limit(50);
                    if (r2 && r2.error) return null;
                    return (r2 && r2.data) || [];
                } catch (e) { return null; }   // base injoignable : signal distinct (null)
            };

            // 1) les villes qui COMMENCENT par la saisie (les plus pertinentes)
            // 2) celles qui la contiennent simplement (ex : « Mar » -> Aimargues)
            //    Le « ^ » est indispensable : sans lui, la recherche Postgres trouve le
            //    motif n'importe ou dans le nom.
            const colonnes = colonnesVilles();
            const resultats = await Promise.all([
                lancer(colonnes[0], `^${motif}`, true),
                lancer(colonnes[0], `.*${motif}.*`, false),
                lancer(colonnes[1], `^${motif}`, true),
                lancer(colonnes[1], `.*${motif}.*`, false)
            ]);
            // [FIX 2026-10-28] Correspondance EXACTE, en plus des 4 recherches.
            // Les requetes sont limitees a 20 lignes sans tri : pour « Paris »,
            // les arrondissements (« Paris 09 Opera »...) saturaient la limite et
            // la ville « Paris » elle-meme n'apparaissait pas. validerVille ne
            // trouvait alors aucun exact et EFFACAIT la saisie.
            const exacts = await Promise.all(
                colonnes.map((col) => lancer(col, `^${motif}$`, true))
            );

            // Base injoignable (les requetes ont echoue) : on ne peut RIEN verifier.
            // On le signale par null pour ne pas effacer une ville valide hors connexion.
            if (resultats.some(r => r === null)) return null;

            const noms = [];
            const vus = {};
            // Les correspondances exactes passent en premier (elles ne doivent
            // jamais etre coupees par la limite d'affichage).
            (exacts || []).forEach(liste => {
                (liste || []).forEach(ligne => {
                    const nom = nomVille(ligne);
                    if (nom && !vus[nom]) {
                        vus[nom] = 1;
                        noms.push(nom);
                    }
                });
            });
            resultats.forEach(liste => {
                (liste || []).forEach(ligne => {
                    const nom = nomVille(ligne);
                    if (nom && !vus[nom]) {
                        vus[nom] = 1;
                        noms.push(nom);
                    }
                });
            });

            // Tri par pertinence : d'abord les villes qui COMMENCENT par la saisie,
            // puis les plus courtes, puis l'alphabet.
            // (Avant : ordre aleatoire de la base -> pour « Mar » la 1re proposition
            //  etait « Aimargues », pas Marseille.)
            return noms.sort((a, b) => {
                const na = normaliserVille(a), nb = normaliserVille(b);
                const pa = na.startsWith(t) ? 0 : 1, pb = nb.startsWith(t) ? 0 : 1;
                if (pa !== pb) return pa - pb;
                if (na.length !== nb.length) return na.length - nb.length;
                return na.localeCompare(nb, "fr");
            });
        }

        function showVilles(villes) {
            list.innerHTML = "";
            if (!villes.length) { list.style.display = "none"; return; }
            villes.slice(0, 12).forEach(v => {
                const li = document.createElement("li");
                li.textContent = v;
                li.addEventListener("click", () => {
                    cityInput.value = v;
                    cityInput.classList.remove("cc-country-invalid");
                    cityInput.removeAttribute("title");
                    _lastQuery = "";
                    list.style.display = "none";
                });
                list.appendChild(li);
            });
            list.style.display = "block";
        }

        let _minuteurVille = null;
        cityInput.addEventListener("input", () => {
            // Toute frappe relance la saisie : on retire le signalement rouge precedent
            // (le rouge ne doit apparaitre qu'au moment ou une ville non valide est validee).
            cityInput.classList.remove("cc-country-invalid");
            cityInput.removeAttribute("title");
            const pays = countryInput.value.trim();
            const texte = cityInput.value;
            const key = pays + "|" + texte;
            if (key === _lastQuery) return;
            _lastQuery = key;
            // Petite attente avant d'interroger la base : evite une requete par touche
            // et evite qu'une reponse tardive revienne apres une saisie plus recente.
            if (_minuteurVille) clearTimeout(_minuteurVille);
            _minuteurVille = setTimeout(async () => {
                const villes = await rechercherVilles(pays, texte);
                if (_lastQuery !== key) return;              // une saisie plus recente existe
                if (cityInput.value !== texte) return;       // le champ a change entre-temps
                showVilles(villes || []);                    // base injoignable -> aucune suggestion
            }, 250);
        });

        // Changement de PAYS -> la ville saisie appartenait a l'ancien pays : on la vide.
        // (Sans ce correctif, le client gardait « Paris » en passant au Senegal.)
        let _lastCountry = (countryInput.value || "").trim();
        const viderVilleSiPaysChange = () => {
            const now = (countryInput.value || "").trim();
            if (now === _lastCountry) return;
            _lastCountry = now;
            if (cityInput.value) cityInput.value = "";
            _lastQuery = "";
            list.innerHTML = "";
            list.style.display = "none";
        };
        countryInput.addEventListener("input", viderVilleSiPaysChange);
        countryInput.addEventListener("change", viderVilleSiPaysChange);
        countryInput.addEventListener("blur", viderVilleSiPaysChange);

        // --- Validation stricte de la ville (Yoyo 2026-09) : meme regle que pour le pays.
        //     Une ville qui ne fait PAS partie des suggestions est refusee : le champ est
        //     vide et signale en rouge. Il faut donc choisir dans la liste pour que la
        //     valeur soit conservee dans le formulaire. ---
        function normaliserVille(t) {
            return String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
        }

        async function validerVille() {
            const val = cityInput.value.trim();
            if (!val) {
                cityInput.classList.remove("cc-country-invalid");
                cityInput.removeAttribute("title");
                return;
            }
            const pays = countryInput.value.trim();
            // Sans pays choisi, on ne peut ni proposer ni verifier une ville : on ne
            // touche pas a la saisie (on ne peut rien affirmer).
            if (!pays) {
                cityInput.classList.remove("cc-country-invalid");
                cityInput.removeAttribute("title");
                return;
            }
            const suggestions = await rechercherVilles(pays, val);
            // Si le champ a change pendant la requete (clic sur une suggestion entre-temps),
            // on ne touche a rien : c'est CE cas qui effacait la ville que le client
            // venait de choisir dans la liste.
            if (cityInput.value.trim() !== val) return;
            const cible = normaliserVille(val);
            const exact = (suggestions || []).find(v => normaliserVille(v) === cible);
            if (exact) {
                cityInput.value = exact;                 // on remet l'orthographe officielle
                cityInput.classList.remove("cc-country-invalid");
                cityInput.removeAttribute("title");
                return;
            }
            // Base injoignable pendant la verification : on ne peut pas savoir si la ville
            // est valide -> on ne detruit pas la saisie (hors connexion on ne touche a rien).
            if (!suggestions) {
                cityInput.classList.remove("cc-country-invalid");
                cityInput.removeAttribute("title");
                return;
            }
            // --- MEME REGLE QUE LE CHAMP PAYS (Yoyo 2026-10-04) ---
            // Une ville qui n'est pas EXACTEMENT une des suggestions est RETIREE du champ :
            // le texte saisi disparait (il n'est plus conserve en rouge). Le champ est
            // signale en rouge pour expliquer la disparition. La ville etant optionnelle,
            // un champ vide est accepte : la publication n'est jamais bloquee.
            cityInput.value = "";
            cityInput.classList.add("cc-country-invalid");
            cityInput.title = "Ville inconnue pour " + (pays || "ce pays") +
                " : choisissez une ville dans la liste (le texte saisi est retire).";
            _lastQuery = "";                             // retaper la meme chose reaffiche les suggestions
            list.innerHTML = "";
            list.style.display = "none";
        }

        // Un clic sur une suggestion ne doit pas retirer le focus au champ : sinon le
        // navigateur declenche le blur, la validation part avec le texte PARTIEL et
        // efface la ville selectionnee (bug « je clique et ca se supprime »).
        list.addEventListener("mousedown", (e) => { e.preventDefault(); });

        cityInput.addEventListener("blur", () => {
            setTimeout(() => { list.style.display = "none"; }, 200);
            validerVille();
        });

        // Entree → on valide la saisie (suggestion choisie ou saisie libre refusee)
        cityInput.addEventListener("keydown", (e) => {
            if (e.key !== "Enter") return;
            list.style.display = "none";
            validerVille();
        });

        // Le clic sur une suggestion est un choix valide : on efface le signalement d'erreur
        list.addEventListener("click", () => {
            cityInput.classList.remove("cc-country-invalid");
        });

        document.addEventListener("click", (e) => {
            if (!e.target.closest(".cc-autocomplete-ctn")) list.style.display = "none";
        }, { passive: true });
    }

    /**
     * Génère les champs Pays + Ville pour un type (departure/destination).
     */
    function initLocationFields(selector) {
        document.querySelectorAll(selector + " .location-group").forEach(container => {
            if (container.dataset.ccLocationDone === "true") return;
            container.dataset.ccLocationDone = "true";

            const type = container.dataset.type; // "departure" ou "destination"
            if (!type) return;

            const prefix = container.dataset.prefix || ""; // préfixe optionnel pour IDs uniques
            const label = type === "departure" ? "départ" : "arrivée";
            const countryPlaceholder = type === "departure" ? "France" : "Sénégal";
            const cityPlaceholder = type === "departure" ? "Paris" : "Dakar";
            const sep = prefix ? "-" : "";
            const countryId = prefix + sep + type;
            const cityId = "city-" + prefix + sep + type;
            const datalistId = container.dataset.listId || "country-options-trip";

            // data-guide : identifie les champs pour le moteur de guidage
            // (le personnage doit pouvoir pointer « pays de depart », etc.)
            const guideType = (type === "departure") ? "departure" : "arrival";
            container.innerHTML = `
                <div class="form-group">
                    <label for="${countryId}">Pays de ${label}</label>
                    <input type="text" id="${countryId}" class="form-input" list="${datalistId}"
                        data-guide="${guideType}-country"
                        placeholder="Ex: ${countryPlaceholder}" autocomplete="off" required>
                </div>
                <div class="form-group">
                    <label for="${cityId}">Ville de ${label}</label>
                    <input type="text" id="${cityId}" class="form-input"
                        data-guide="${guideType}-city"
                        placeholder="Ex: ${cityPlaceholder}" autocomplete="off">
                </div>
            `;

            // Setup autocomplete pays
            const countryInput = document.getElementById(countryId);
            if (countryInput) setupCountryInput(countryInput);

            // Setup autocomplete ville liée au pays
            const cityInput = document.getElementById(cityId);
            if (cityInput && countryInput) {
                setupCityAutocomplete(cityInput, countryInput);
            }
        });
    }

    /**
     * Ajoute un champ ville après un champ pays existant (sans casser les IDs).
     * @param {string} countryId - ID du champ pays existant
     * @param {string} cityId - ID souhaité pour le champ ville
     * @param {string} placeholder - Placeholder (ex: "Paris")
     */
    function addCityAfterCountry(countryId, cityId, placeholder) {
        const countryInput = document.getElementById(countryId);
        if (!countryInput || document.getElementById(cityId)) return;

        const formGroup = countryInput.closest(".form-group");
        if (!formGroup) return;

        const label = formGroup.querySelector("label");
        const labelText = label ? label.textContent.replace("Pays", "Ville") : "Ville";

        const cityGroup = document.createElement("div");
        cityGroup.className = "form-group";
        cityGroup.innerHTML = `
            <label for="${cityId}">${labelText}</label>
            <input type="text" id="${cityId}" class="form-input" placeholder="Ex: ${placeholder || ''}" autocomplete="off">
        `;

        formGroup.parentNode.insertBefore(cityGroup, formGroup.nextSibling);

        const cityInput = document.getElementById(cityId);
        if (cityInput) setupCityAutocomplete(cityInput, countryInput);
    }

    function setupCountryInput(input) {
        if (!input || input.dataset.ccCountrySetup === "true") return;
        if (input.closest(".cc-autocomplete-ctn")) return;
        input.dataset.ccCountrySetup = "true";

        const $input = input;
        const origPlaceholder = $input.getAttribute("placeholder") || "Ex: France";
        const origValue = $input.value || "";
        const parent = $input.parentNode;
        const sibling = $input.nextSibling;

        // 1. Container principal
        const ctn = document.createElement("div");
        ctn.className = "cc-autocomplete-ctn";

        // 2. Wrapper input + flèche
        const wrapper = document.createElement("div");
        wrapper.className = "cc-input-wrapper";

        // Déplacer l'input dans le wrapper
        wrapper.appendChild($input);

        // Nettoyer et paramétrer l'input
        $input.removeAttribute("list");
        $input.className = ($input.className || "") + " cc-autocomplete-input";
        $input.setAttribute("autocomplete", "off");
        $input.placeholder = origPlaceholder;

        // 3. Flèche personnalisée unique
        const arrow = document.createElement("span");
        arrow.className = "cc-custom-arrow";
        arrow.textContent = "▼";
        wrapper.appendChild(arrow);

        ctn.appendChild(wrapper);

        // 4. Liste de suggestions
        const list = document.createElement("ul");
        list.className = "cc-suggestions-list";
        ctn.appendChild(list);

        // Un clic sur une suggestion ne doit pas retirer le focus au champ : sinon le
        // blur valide le texte PARTIEL (« Belg ») et signale une erreur pour rien.
        list.addEventListener("mousedown", (e) => { e.preventDefault(); });

        // Insérer le container dans le DOM
        if (sibling) {
            parent.insertBefore(ctn, sibling);
        } else {
            parent.appendChild(ctn);
        }

        // Restaurer la valeur existante
        if (origValue) $input.value = origValue;

        // --- LOGIQUE MOTEUR DE RECHERCHE ---

        function normaliser(t) {
            // [FIX 2026-10-28] Ponctuation, apostrophes, tirets et espaces ignores :
            // "cote divoire", "cote d'ivoire" et "Cote-d'Ivoire" designent le meme
            // pays. Avant, taper un espace au lieu de l'apostrophe (ou du tiret)
            // ne proposait AUCUN pays : "etats unis", "royaume uni" et
            // "guinee bissau" etaient introuvables.
            return String(t || "").toLowerCase().normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-z0-9]/g, "");
        }

        function filtrerPays(texte) {
            const t = normaliser(texte);
            if (!t) return [];
            return (COUNTRY_OPTIONS || []).filter(pays =>
                normaliser(pays).includes(t)
            );
        }

        function afficherSuggestions(pays) {
            list.innerHTML = "";
            if (!pays.length) {
                list.style.display = "none";
                return;
            }
            pays.forEach(p => {
                const li = document.createElement("li");
                li.textContent = p;
                li.addEventListener("click", function (e) {
                    e.stopPropagation();
                    $input.value = p;
                    list.style.display = "none";
                    $input.classList.remove("cc-country-invalid"); // choix valide → plus de rouge
                    $input.dispatchEvent(new Event("change", { bubbles: true }));
                });
                li.addEventListener("mouseenter", function () {
                    list.querySelectorAll("li").forEach(l => l.classList.remove("active"));
                    this.classList.add("active");
                });
                list.appendChild(li);
            });
            list.style.display = "block";
        }

        // Sur frappe → filtrer et afficher
        $input.addEventListener("input", function () {
            const texte = this.value;
            const pays = filtrerPays(texte);
            afficherSuggestions(pays);
            if (texte && !pays.length) {
                this.classList.add("cc-country-invalid");
            } else {
                this.classList.remove("cc-country-invalid");
            }
        });

        // Au focus → montrer la liste si déjà du texte
        let valeurAuFocus = "";
        $input.addEventListener("focus", function () {
            valeurAuFocus = this.value;
            this.classList.remove("cc-country-invalid");
            if (this.value.trim()) {
                const pays = filtrerPays(this.value);
                afficherSuggestions(pays);
            }
        });

        // À la perte de focus → valider et nettoyer
        // VIDAGE SYNCHRONE : le submit lit la valeur AVANT les setTimeout différés,
        // donc une valeur libre serait soumise si on attendait 200ms.
        $input.addEventListener("blur", function () {
            const val = this.value.trim();
            const cible = normaliser(val);
            // Saisie exacte OU prefixe qui ne correspond qu'a UN seul pays : on
            // complete (auparavant « sen » etait efface alors que « Senegal »
            // etait la seule suggestion visible). Un prefixe ambigu (« guin »)
            // reste refuse : la regle « pas de saisie libre » est conservee.
            const correspondances = val
                ? (COUNTRY_OPTIONS || []).filter(c => normaliser(c).includes(cible))
                : [];
            const exact = correspondances.find(c => normaliser(c) === cible);
            const unique = correspondances.length === 1 ? correspondances[0] : null;
            const match = exact || unique;
            const isValid = val ? !!match : true;
            if (!isValid) {
                this.value = "";
                this.classList.add("cc-country-invalid");
            } else if (val) {
                this.value = match;
                this.classList.remove("cc-country-invalid");
            }
            // Saisie au clavier (sans clic sur une suggestion) : la valeur a change,
            // on previent les composants dependants (devise, villes...) exactement
            // comme un choix dans la liste. Sans ca, la monnaie restait celle de
            // l'ancien pays tant que l'utilisateur ne rouvrait pas la liste.
            if (this.value !== valeurAuFocus) {
                $input.dispatchEvent(new Event("change", { bubbles: true }));
            }
            setTimeout(() => { list.style.display = "none"; }, 200);
        });

        // Navigation clavier ↑↓ + Entrée
        $input.addEventListener("keydown", function (e) {
            const items = list.querySelectorAll("li");
            if (!items.length) return;
            const active = list.querySelector("li.active");
            let idx = active ? Array.from(items).indexOf(active) : -1;

            if (e.key === "ArrowDown") {
                e.preventDefault();
                idx = Math.min(idx + 1, items.length - 1);
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                idx = Math.max(idx - 1, 0);
            } else if (e.key === "Enter") {
                if (active) {
                    e.preventDefault();
                    $input.value = active.textContent;
                    list.style.display = "none";
                    $input.classList.remove("cc-country-invalid"); // choix valide → plus de rouge
                    $input.dispatchEvent(new Event("change", { bubbles: true }));
                    return;
                }
                // Pas de suggestion active : on soumet seulement si la valeur est un pays valide,
                // sinon on vide le champ et on bloque la soumission (pas de valeur libre)
                const val = $input.value.trim();
                const isValid = val ? (COUNTRY_OPTIONS || []).some(c => normaliser(c) === normaliser(val)) : false;
                if (!isValid) {
                    e.preventDefault();
                    $input.value = "";
                    this.classList.add("cc-country-invalid");
                }
                return;
            } else return;

            items.forEach(l => l.classList.remove("active"));
            items[idx].classList.add("active");
            items[idx].scrollIntoView({ block: "nearest" });
        });

        // Fermer la liste en cliquant ailleurs
        document.addEventListener("click", function (e) {
            if (!e.target.closest(".cc-autocomplete-ctn")) {
                list.style.display = "none";
            }
        }, { passive: true });
    }

    /**
     * Configure automatiquement tous les champs pays du site.
     */
    function setupAllCountryInputs() {
        const selecteurs = [
            "input[list*='country' i]",
            "input[list*='destination' i]",
            "input#register-country",
            "input#cc-country-input",
            "input#dash-demande-origin",
            "input#dash-demande-destination",
            "input#edit-parcel-origin",
            "input#edit-parcel-destination",
            "input#offer-origin",
            "input#offer-destination",
            "input#demande-origin",
            "input#demande-destination",
            "input#cc-inline-country",
            "input#est-origin",
            "input#est-dest",
            "input#est-pays-depart",
            "input#est-pays-arrivee",
            "input#res-origin",
            "input#res-dest",
            "input#mf-origin",
            "input#mf-dest"
        ];
        selecteurs.forEach(sel => {
            document.querySelectorAll(sel).forEach(input => setupCountryInput(input));
        });
        // Fallback : les inputs dont le name est "country"
        document.querySelectorAll('input[name="country"]').forEach(input => setupCountryInput(input));
    }

    // Auto-exécution
    // === CHAMPS NUMERIQUES (prix, poids) : garde-fou global ===
    // Ces champs ne doivent accepter QUE des chiffres (+ une decimale).
    // Delegation au document : couvre aussi les champs crees dynamiquement.
    const NUMERIC_SEL = 'input[type="number"], input[data-numeric]';
    const PHONE_SEL = 'input[type="tel"], input[data-phone]';
    const CODE_SEL = "#cc-auth-otp-input, #pm-otp-code, .otp-field, input[data-code]";
    function estPrix(el) { return !!(el && el.matches && el.matches(NUMERIC_SEL)); }
    function estTelephone(el) { return !!(el && el.matches && el.matches(PHONE_SEL)); }
    function estCode(el) { return !!(el && el.matches && el.matches(CODE_SEL)); }
    function isNumericField(el) { return estPrix(el) || estTelephone(el) || estCode(el); }
    function cleanNumber(el) {
        const brut = String(el.value || "");
        let v = brut.replace(/[^0-9.,]/g, "");
        const i = v.search(/[.,]/);
        if (i !== -1) v = v.slice(0, i + 1) + v.slice(i + 1).replace(/[.,]/g, "");
        if (v !== brut) el.value = v;
        return v;
    }
    function cleanPhone(el) {
        const brut = String(el.value || "");
        let v = brut.replace(/[^0-9+\-(). ]/g, "");
        if (v.indexOf("+") !== -1) v = (v.charAt(0) === "+" ? "+" : "") + v.replace(/\+/g, "");
        if (v !== brut) el.value = v;
        return v;
    }
    function cleanCode(el) {
        const brut = String(el.value || "");
        const v = brut.replace(/[^0-9]/g, "").slice(0, 6);
        if (v !== brut) el.value = v;
        return v;
    }
    function cleanField(el) {
        if (estCode(el)) return cleanCode(el);
        if (estTelephone(el)) return cleanPhone(el);
        return cleanNumber(el);
    }
    function prepareNumericField(el) {
        if (estPrix(el)) {
            if (!el.getAttribute("inputmode")) el.setAttribute("inputmode", "decimal");
            el.setAttribute("autocomplete", "off");
        } else if (estTelephone(el)) {
            el.setAttribute("inputmode", "tel");
            el.setAttribute("autocomplete", "off");
        } else if (estCode(el)) {
            el.setAttribute("inputmode", "numeric");
            el.setAttribute("autocomplete", "one-time-code");
            el.setAttribute("maxlength", "6");
        }
    }
    function installerGardeFouNumerique() {
        document.querySelectorAll(NUMERIC_SEL + ", " + PHONE_SEL + ", " + CODE_SEL).forEach(prepareNumericField);
        if (!document.body || document.body.dataset.numericGuard === "on") return;
        document.body.dataset.numericGuard = "on";
        document.addEventListener("keydown", (e) => {
            const el = e.target;
            if (!isNumericField(el)) return;
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            if (!e.key || e.key.length !== 1) return;
            const ok = estCode(el) ? /[0-9]/ : (estTelephone(el) ? /[0-9+\-(). ]/ : /[0-9.,]/);
            if (!ok.test(e.key)) e.preventDefault();
        }, true);
        document.addEventListener("input", (e) => { if (isNumericField(e.target)) cleanField(e.target); }, true);
        document.addEventListener("change", (e) => { if (isNumericField(e.target)) cleanField(e.target); }, true);
        document.addEventListener("focusin", (e) => { prepareNumericField(e.target); }, true);
    }

    document.addEventListener("DOMContentLoaded", () => {
        setTimeout(setupAllCountryInputs, 150);
        setTimeout(installerGardeFouNumerique, 150);
    });

    window.CCCommon = {
        installNumericGuards: installerGardeFouNumerique,
        state,
        api,
        setSession,
        restoreSession,
        logout,
        requireAuth,
        requireProfileCompletion,
        requireCompletedProfile: requireProfileCompletion,
        getProfileCompletion,
        isProfileComplete,
        isUserVerified,
        estRestreint,
        init,
        nextPath,
        escapeHtml,
        normalizeText,
        openAuthGate,
        openAuthForms,
        openProfileCompletionGate,
        toVerificationPath,
        syncNotificationBadges,
        startNotifPolling,
        stopNotifPolling,
        formatAmount,
        CURRENCY_META,
        currencySymbol,
        currencyName,
        currencyLabel,
        convertCurrency,
        getSmartRoundedAmount,
        getUserCurrency,
        saveCurrencyChoice,
        getCurrencyChoice,
        loadExchangeRates,
        EXCHANGE_RATES,
        COUNTRY_CURRENCIES,
        COUNTRY_CALLING_CODES,
        COUNTRY_OPTIONS,
        // Country info popup helpers
        isGoogleUser,
        needsCountryInfo,
        openCountryInfoPopup,
        closeCountryInfoPopup,
        submitCountryInfo,
        // Country input validation (selection only from datalist)
        setupCountryInput,
        setupAllCountryInputs,
        setupCityAutocomplete,
        // Location fields generator (pays + ville)
        initLocationFields,
        addCityAfterCountry,
        // Verification ville AVANT l'envoi d'une annonce (meme regle que le pays)
        verifierVilleAnnonce,
        // Diagnostic
        _getCountryCode
    };

    // Auto-init on DOMContentLoaded if not already done manually
    document.addEventListener("DOMContentLoaded", () => {
        // Small delay to let other scripts potentially call init manually if needed
        setTimeout(() => {
            if (!ui.initialized) {
                window.CCCommon.init().catch(err => console.error("Auto-init failed:", err));
            }
        }, 100);
    });
})();
