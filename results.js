/* ============================================================
   results.js — place de marché ColisConnect (refonte 2026-11-02)
   -----------------------------------------------------------------
   Un seul état appliqué (state.filters) alimente :
     - la barre de recherche desktop
     - la feuille de filtres mobile (brouillon + Appliquer)
     - les pastilles, les chips et le tri
   Un seul point de rendu par section : renderOffers() / renderDemands().
   Les cartes viennent de results-card.js (aucun template inline).
   ============================================================ */
(() => {
    "use strict";

    const CC = window.CCCommon;
    const $ = (id) => document.getElementById(id);
    const esc = (value) => (CC && CC.escapeHtml
        ? CC.escapeHtml(String(value === undefined || value === null ? "" : value))
        : String(value === undefined || value === null ? "" : value)
            .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])));
    const mq = window.matchMedia("(max-width: 768px)");
    const isMobile = () => mq.matches;

    const state = {
        section: "traveler",              // traveler | cargo | demand | risque
        previousSection: "traveler",      // section d'ou l'on revient apres « Personnes a risque »
        subSection: "traveler",           // dernier choix Simple / Cargo de la famille Offres
        currency: "EUR",
        filters: {
            origin: "",
            destination: "",
            date: "",
            minKg: null,
            verified: false,
            urgent: false,
            sort: "date",
            demandCapacity: null
        },
        // 19/12/2026 — filtre public de la section Personnes a risque.
        filtersRisque: { nom: "", telephone: "", pays: "" },
        risques: [],
        risquesLoaded: false,
        risquesError: false,
        risquesLoading: false,
        offers: [],
        demands: [],
        offersLoaded: false,
        demandsLoaded: false,
        visibleOffers: 20,
        offersPageSize: 20,
        loading: { offers: false, demands: false },
        error: { offers: "", demands: "" },
        seq: { offers: 0, demands: 0 },
        lastFocus: null,
        sheetDraft: null,
        sheetDirty: false,
        demandDirty: false,
        demandTrigger: null,
        editingDemandId: null,
        demandStep: 1,
        confirmResolve: null,
        toastTimer: null
    };

    if (!CC) {
        console.error("results.js : CCCommon absent (standalone-common.js non chargé).");
        return;
    }

    const els = {
        shell: $("results-shell"),
        headline: $("results-headline"),
        risqueBack: $("risque-back"),
        risqueAdd: $("risque-add-btn"),
        risqueFilterPanel: $("risque-filter-panel"),
        risqueFilterForm: $("risque-filter-form"),
        risqueFilterNom: $("risque-filter-nom"),
        risqueFilterTel: $("risque-filter-tel"),
        risqueFilterPays: $("risque-filter-pays"),
        risqueFilterClear: $("risque-filter-clear"),
        risqueFilterTrigger: $("risque-filter-trigger"),
        risqueFilterOverlay: $("risque-filter-overlay"),
        risqueFilterSheet: $("risque-filter-sheet"),
        risqueFilterClose: $("rf-close"),
        risqueMfNom: $("risque-mf-nom"),
        risqueMfTel: $("risque-mf-tel"),
        risqueMfPays: $("risque-mf-pays"),
        risqueMfApply: $("risque-mf-apply"),
        risqueMfClear: $("risque-mf-clear"),
        risqueModal: $("risque-modal"),
        risqueFoot: $("risque-modal-foot"),
        risqueRetour: $("risque-retour"),
        risqueCompris: $("risque-compris"),
        risqueEnvoyer: $("risque-envoyer"),
        subtitle: $("results-subtitle"),
        counter: $("results-counter"),
        demandCreate: $("demand-create-btn"),
        demandCreateMobile: $("demand-create-mobile-btn"),
        currencyTrigger: $("currency-trigger-btn"),
        currencyValue: $("current-currency-val"),
        currencyMenu: $("currency-menu"),
        currencySearch: $("currency-search-input"),
        currencyList: $("currency-options-list"),
        switchDesktop: document.querySelector(".cc-switch-desktop"),
        switchMobile: document.querySelector(".cc-switch-mobile"),
        currencyWrap: $("currency-wrap"),
        desktopTabs: [$("tab-traveler"), $("tab-cargo"), $("tab-demand")],
        mobileTabs: [$("mobile-tab-traveler"), $("mobile-tab-demand")],
        subSwitch: $("sub-switch"),
        searchPanel: $("search-panel"),
        searchForm: $("search-form"),
        searchOrigin: $("search-origin"),
        searchDest: $("search-dest"),
        searchDate: $("search-date"),
        searchWeight: $("search-weight"),
        searchCapacity: $("search-capacity"),
        searchWeightError: $("search-weight-error"),
        searchCapacityError: $("search-capacity-error"),
        searchWeightField: $("search-weight-field"),
        searchCapacityField: $("search-capacity-field"),
        searchOptions: $("search-options"),
        searchSubmit: $("search-submit"),
        searchClear: $("search-clear"),
        sortSelect: $("sort-select"),
        pillVerified: $("pill-verified"),
        pillWeight: $("pill-weight"),
        pillUrgent: $("pill-urgent"),
        activeFilters: $("active-filters"),
        activeChips: $("active-chips"),
        clearAllFilters: $("clear-all-filters"),
        offlineBanner: $("offline-banner"),
        offlineRetry: $("offline-retry"),
        resultsPanel: $("results-panel"),
        progress: $("results-progress"),
        list: $("offers-list"),
        loadMore: $("load-more-btn"),
        loadMoreStatus: $("load-more-status"),
        floating: $("mobile-filter-trigger"),
        sheet: $("mobile-filter-sheet"),
        sheetOverlay: $("mobile-filter-overlay"),
        sheetClose: $("mf-close"),
        sheetBody: $("mf-body"),
        sheetDraftNote: $("mf-draft-note"),
        mfOrigin: $("mf-origin"),
        mfDest: $("mf-dest"),
        mfDate: $("mf-date"),
        mfWeight: $("mf-weight"),
        mfWeightError: $("mf-weight-error"),
        mfWeightRange: $("mf-weight-range"),
        mfWeightRangeWrap: $("mf-weight-range-wrap"),
        mfWeightField: $("mf-weight-field"),
        mfCapacity: $("mf-capacity"),
        mfCapacityError: $("mf-capacity-error"),
        mfCapacityField: $("mf-capacity-field"),
        mfVerified: $("mf-verified"),
        mfUrgent: $("mf-urgent"),
        mfConfidence: $("mf-confidence"),
        mfUrgentSection: $("mf-urgent-section"),
        mfSortSection: $("mf-sort-section"),
        mfTags: $("mf-tags"),
        mfApply: $("mf-apply"),
        mfClearAll: $("mf-clear-all"),
        demandModal: $("demand-modal"),
        demandForm: $("demand-form"),
        demandTitle: $("demand-modal-title"),
        demandClose: $("demand-close"),
        demandOrigin: $("demand-origin"),
        demandCityOrigin: $("demand-city-origin"),
        demandDestination: $("demand-destination"),
        demandCityDestination: $("demand-city-destination"),
        demandDate: $("demand-date"),
        demandColisRows: $("demand-colis-rows"),
        demandAddColis: $("demand-add-colis"),
        demandError: $("demand-error"),
        demandPrev: $("demand-prev"),
        demandNext: $("demand-next"),
        demandSubmit: $("demand-submit"),
        demandFeedback: $("demand-feedback"),
        confirm: $("cc-confirm"),
        confirmTitle: $("cc-confirm-title"),
        confirmText: $("cc-confirm-text"),
        confirmCancel: $("cc-confirm-cancel"),
        confirmOk: $("cc-confirm-ok"),
        toast: $("cc-toast"),
        themeToggle: $("theme-toggle"),
        themeIcon: $("theme-toggle-icon")
    };

    // ─────────────────────────────────────────────────────────────
    // Utilitaires
    // ─────────────────────────────────────────────────────────────
    const normalize = (value) => String(value || "").toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

    function todayISO() {
        const now = new Date();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");
        return `${now.getFullYear()}-${month}-${day}`;
    }

    function dateOnly(value) {
        return String(value || "").slice(0, 10);
    }

    function validDate(value) {
        if (!value) return null;
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? null : date;
    }

    function shortFr(value) {
        const date = validDate(value);
        if (!date) return "";
        return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
    }

    function currentUserId() {
        return CC.state?.user?.id || "";
    }

    function userCurrency() {
        return state.currency || CC.getUserCurrency?.() || "EUR";
    }

    // C-28 : un seul controle de poids, une seule validation. Vide = « Tous ».
    function validateKgField(input, errorEl) {
        if (!input) return true;
        const raw = String(input.value || "").trim();
        let message = "";
        if (raw !== "") {
            const value = Number(raw);
            if (!Number.isFinite(value)) message = "Nombre attendu";
            else if (value < 1) message = "Indiquez au moins 1 kg";
        }
        if (errorEl) {
            errorEl.textContent = message;
            errorEl.hidden = !message;
        }
        input.classList.toggle("is-invalid", Boolean(message));
        if (message && errorEl) input.setAttribute("aria-describedby", errorEl.id);
        else input.removeAttribute("aria-describedby");
        return !message;
    }

    function clearKgErrors() {
        [
            [els.searchWeight, els.searchWeightError],
            [els.searchCapacity, els.searchCapacityError],
            [els.mfWeight, els.mfWeightError],
            [els.mfCapacity, els.mfCapacityError]
        ].forEach(([input, errorEl]) => {
            if (errorEl) {
                errorEl.textContent = "";
                errorEl.hidden = true;
            }
            input?.classList.remove("is-invalid");
            input?.removeAttribute("aria-describedby");
        });
    }

    function validateActiveSearchNumber() {
        return state.section === "demand"
            ? validateKgField(els.searchCapacity, els.searchCapacityError)
            : validateKgField(els.searchWeight, els.searchWeightError);
    }

    function validateActiveSheetNumber() {
        return state.section === "demand"
            ? validateKgField(els.mfCapacity, els.mfCapacityError)
            : validateKgField(els.mfWeight, els.mfWeightError);
    }

    // Acronyme affiché dans le sélecteur (pas le symbole du montant) :
    // EUR, USD, FCFA, DZD — jamais « EUR - Euro » en petit (CA-55).
    function currencyAcronym(code) {
        const key = String(code || "").toUpperCase();
        return key === "XOF" || key === "XAF" ? "FCFA" : key;
    }

    function showToast(message, type = "success") {
        if (!els.toast) return;
        const node = document.createElement("div");
        node.className = `cc-toast ${type === "error" ? "cc-toast--error" : "cc-toast--success"}`;
        node.setAttribute("role", type === "error" ? "alert" : "status");
        node.innerHTML = `<span>${esc(message)}</span><button type="button" aria-label="Fermer">&times;</button>`;
        node.querySelector("button")?.addEventListener("click", () => node.remove());
        els.toast.appendChild(node);
        // C-37 : le succes disparait seul (4 s) ; l'erreur reste jusqu'a action.
        if (type !== "error") window.setTimeout(() => node.remove(), 4000);
    }

    // ─────────────────────────────────────────────────────────────
    // Libellés et compteurs
    // ─────────────────────────────────────────────────────────────
    const SECTION_META = {
        traveler: {
            title: "Voyageurs disponibles",
            subtitle: "Comparez les voyageurs qui partent vers votre destination.",
            loading: "Chargement des voyageurs…",
            refresh: "Actualisation des offres…",
            empty: "voyageur"
        },
        cargo: {
            title: "Cargo disponibles",
            subtitle: "Comparez les transporteurs cargo et leurs unités de prix.",
            loading: "Chargement du cargo…",
            refresh: "Actualisation des offres…",
            empty: "cargo"
        },
        demand: {
            title: "Demandes de transport",
            subtitle: "Trouvez un expéditeur qui a besoin de vous.",
            loading: "Chargement des demandes…",
            refresh: "Actualisation des demandes…",
            empty: "demande"
        },
        // 19/12/2026 — section publique « Signalements de litiges non résolus »
        // (meme page, meme mecanisme de section que Simple / Cargo / Demande).
        risque: {
            title: "Signalements de litiges non résolus",
            subtitle: "Signalements communautaires vérifiés par l'équipe. Ils ne constituent pas une condamnation.",
            loading: "Chargement…",
            refresh: "",
            empty: "signalement"
        }
    };

    function counterLabel(count) {
        if (state.section === "risque") return `${count} signalement${count > 1 ? "s" : ""}`;
        if (state.section === "demand") return `${count} demande${count > 1 ? "s" : ""}`;
        if (state.section === "cargo") return `${count} cargo${count > 1 ? "s" : ""} disponible${count > 1 ? "s" : ""}`;
        return `${count} voyageur${count > 1 ? "s" : ""} disponible${count > 1 ? "s" : ""}`;
    }

    function setCounter(html) {
        if (!els.counter) return;
        const offline = navigator.onLine === false
            ? ' <span class="cc-offline-badge">hors ligne</span>'
            : "";
        els.counter.innerHTML = html + offline;
    }

    function setCounterCount(count) {
        setCounter(count === 0 ? "Aucun résultat" : esc(counterLabel(count)));
    }

    // Le titre et le sous-titre suivent la section dès le premier instant,
    // y compris pendant le squelette et l'erreur (CA-03, C-03).
    function syncHeadline() {
        const meta = SECTION_META[state.section] || SECTION_META.traveler;
        if (els.headline) els.headline.textContent = meta.title;
        if (els.subtitle) {
            els.subtitle.textContent = meta.subtitle;
            els.subtitle.hidden = isMobile() && state.section === "demand";
        }
    }

    // ─────────────────────────────────────────────────────────────
    // Chips de filtres (état appliqué ou brouillon de feuille)
    // ─────────────────────────────────────────────────────────────
    function chipsFor(filters, section) {
        const chips = [];
        if (section === "risque") return chips;
        if (filters.origin) chips.push({ key: "origin", label: `Départ : ${filters.origin}` });
        if (filters.destination) chips.push({ key: "destination", label: `Arrivée : ${filters.destination}` });
        if (filters.date) chips.push({ key: "date", label: `Date : ${shortFr(filters.date) || filters.date}` });
        if (section !== "demand" && filters.minKg !== null && filters.minKg !== undefined) {
            chips.push({ key: "minKg", label: `${filters.minKg} kg et +` });
        }
        if (section !== "demand" && filters.verified) chips.push({ key: "verified", label: "Voyageurs vérifiés" });
        if (section !== "demand" && filters.urgent) chips.push({ key: "urgent", label: "Départ proche" });
        if (section === "demand" && filters.demandCapacity !== null && filters.demandCapacity !== undefined) {
            chips.push({ key: "demandCapacity", label: `Capacité : ${filters.demandCapacity} kg` });
        }
        if (section !== "demand" && filters.sort && filters.sort !== "date") {
            chips.push({ key: "sort", label: "Tri : Prix croissant" });
        }
        return chips;
    }

    function chipsHtml(chips, attrName) {
        return chips.map((chip) => `
          <span class="cc-chip">
            <span>${esc(chip.label)}</span>
            <button type="button" class="cc-chip-remove" ${attrName}="${esc(chip.key)}" aria-label="Retirer le filtre ${esc(chip.label)}">&times;</button>
          </span>`).join("");
    }

    function renderActiveChips() {
        if (!els.activeFilters || !els.activeChips) return;
        const chips = chipsFor(state.filters, state.section);
        els.activeFilters.hidden = chips.length === 0;
        els.activeChips.innerHTML = chipsHtml(chips, "data-remove-filter");
    }

    function renderSheetChips() {
        if (!els.mfTags || !state.sheetDraft) return;
        const chips = chipsFor(state.sheetDraft, state.section);
        els.mfTags.innerHTML = chips.length
            ? chipsHtml(chips, "data-remove-draft")
            : '<span class="cc-muted cc-small">Aucun filtre actif</span>';
    }

    // ─────────────────────────────────────────────────────────────
    // Recherche : état ↔ champs
    // ─────────────────────────────────────────────────────────────
    function readSearchFields() {
        const filters = state.filters;
        filters.origin = els.searchOrigin?.value.trim() || "";
        filters.destination = els.searchDest?.value.trim() || "";
        filters.date = els.searchDate?.value || "";
        if (state.section === "demand") {
            const capacity = Number(els.searchCapacity?.value);
            filters.demandCapacity = els.searchCapacity?.value && Number.isFinite(capacity) && capacity > 0
                ? capacity : null;
        } else {
            const kg = Number(els.searchWeight?.value);
            filters.minKg = els.searchWeight?.value && Number.isFinite(kg) && kg > 0 ? kg : null;
        }
    }

    function syncSearchFields() {
        if (els.searchOrigin) els.searchOrigin.value = state.filters.origin;
        if (els.searchDest) els.searchDest.value = state.filters.destination;
        if (els.searchDate) els.searchDate.value = state.filters.date;
        if (els.searchWeight) els.searchWeight.value = state.filters.minKg ?? "";
        if (els.searchCapacity) els.searchCapacity.value = state.filters.demandCapacity ?? "";
        if (els.sortSelect) els.sortSelect.value = state.filters.sort || "date";
        clearKgErrors();
        syncPills();
    }

    function syncPills() {
        const weightOn = state.filters.minKg !== null && state.filters.minKg !== undefined && state.filters.minKg >= 10;
        if (els.pillVerified) els.pillVerified.setAttribute("aria-pressed", state.filters.verified ? "true" : "false");
        if (els.pillWeight) els.pillWeight.setAttribute("aria-pressed", weightOn ? "true" : "false");
        if (els.pillUrgent) els.pillUrgent.setAttribute("aria-pressed", state.filters.urgent ? "true" : "false");
    }

    function setBusy(busy) {
        if (els.list) els.list.setAttribute("aria-busy", busy ? "true" : "false");
        if (els.progress) els.progress.hidden = !busy;
        if (els.searchSubmit) {
            els.searchSubmit.classList.toggle("is-loading", Boolean(busy));
            els.searchSubmit.setAttribute("aria-busy", busy ? "true" : "false");
        }
        if (els.loadMore) els.loadMore.disabled = Boolean(busy);
    }

    // ─────────────────────────────────────────────────────────────
    // Chargement des données
    // ─────────────────────────────────────────────────────────────
    function skeletonHtml(count = 3) {
        return Array.from({ length: count }, () => `
          <div class="cc-skeleton-card" aria-hidden="true">
            <div class="cc-skeleton cc-skeleton-route"></div>
            <div class="cc-skeleton cc-skeleton-meta"></div>
            <div class="cc-skeleton cc-skeleton-foot"></div>
          </div>`).join("");
    }

    function renderSkeleton(section) {
        if (!els.list) return;
        const key = SECTION_META[section] ? section : state.section;
        const meta = SECTION_META[key] || SECTION_META.traveler;
        syncHeadline();
        // Le nombre visible de squelettes est réglé par les media queries du
        // breakpoint 768 (3 / 2 / 1) : aucun second seuil en JS.
        els.list.innerHTML = `<p class="cc-sr-only" role="status">${esc(meta.loading)}</p>${skeletonHtml(3)}`;
        setCounter("Chargement…");
    }

    async function loadOffers() {
        if (!els.list) return;
        const seq = ++state.seq.offers;
        state.loading.offers = true;
        state.error.offers = "";
        const hasData = state.offers.length > 0;
        if (!hasData) renderSkeleton(state.section);
        else {
            setBusy(true);
            setCounter(SECTION_META[state.section === "cargo" ? "cargo" : "traveler"].refresh);
        }

        readSearchFields();
        // S-17 : aucun pageSize factice. La source renvoie la liste complète ;
        // « Afficher plus » pagine localement, sans troncature silencieuse.
        const params = new URLSearchParams();
        if (state.filters.origin) params.set("origin", state.filters.origin);
        if (state.filters.destination) params.set("destination", state.filters.destination);
        if (state.filters.minKg !== null) params.set("minKg", String(state.filters.minKg));

        try {
            const payload = await CC.api(`/api/offers?${params.toString()}`, { auth: false });
            if (seq !== state.seq.offers) return;
            const items = Array.isArray(payload?.items) ? payload.items
                : Array.isArray(payload) ? payload : [];
            state.offers = items;
            state.offersLoaded = true;
            state.visibleOffers = state.offersPageSize;
            if (state.section !== "demand") renderOffers();
        } catch (error) {
            if (seq !== state.seq.offers) return;
            console.error("Chargement des offres impossible :", error);
            state.error.offers = error?.message || "Erreur réseau";
            if (state.section !== "demand") renderOffersError();
        } finally {
            if (seq === state.seq.offers) {
                state.loading.offers = false;
                setBusy(false);
            }
        }
    }

    async function loadDemands() {
        if (!els.list) return;
        const seq = ++state.seq.demands;
        state.loading.demands = true;
        state.error.demands = "";
        if (!state.demands.length) renderSkeleton("demand");
        else {
            setBusy(true);
            setCounter(SECTION_META.demand.refresh);
        }

        let items = [];
        try {
            if (window.ccSupabase) {
                const ownerColumns = CC.state?.user
                    ? "*, owner:profiles!parcel_requests_user_id_fkey(full_name, is_verified, profile_type, profile_photo)"
                    : "*";
                const { data, error } = await window.ccSupabase
                    .from("parcel_requests")
                    .select(ownerColumns)
                    .eq("status", "pending")
                    .order("created_at", { ascending: false });
                if (error) throw error;
                items = data || [];
            } else {
                const payload = await CC.api("/api/parcel-requests", { auth: false });
                items = Array.isArray(payload?.items) ? payload.items
                    : Array.isArray(payload) ? payload : [];
            }
            if (seq !== state.seq.demands) return;
            items = await enrichDemandCountryCodes(items);
            state.demands = items;
            state.demandsLoaded = true;
            if (state.section === "demand") renderDemands();
        } catch (error) {
            if (seq !== state.seq.demands) return;
            console.warn("Chargement des demandes impossible :", error);
            state.error.demands = error?.message || "Erreur réseau";
            if (state.section === "demand") renderDemandsError();
        } finally {
            if (seq === state.seq.demands) {
                state.loading.demands = false;
                setBusy(false);
            }
        }
    }

    // ─────────────────────────────────────────────────────────────
    // Filtrage et tri
    // ─────────────────────────────────────────────────────────────
    function offerMatches(offer, filters) {
        const mode = String(offer.mode || "").trim();
        if (state.subSection === "traveler" && mode !== "") return false;
        if (state.subSection === "cargo" && mode === "") return false;

        if (filters.origin) {
            const haystack = `${normalize(offer.origin)} ${normalize(offer.city_origin || offer.cityOrigin)}`;
            if (!haystack.includes(normalize(filters.origin))) return false;
        }
        if (filters.destination) {
            const haystack = `${normalize(offer.destination)} ${normalize(offer.city_destination || offer.cityDestination)}`;
            if (!haystack.includes(normalize(filters.destination))) return false;
        }
        if (filters.minKg !== null) {
            const available = Number(offer.availableKg ?? offer.available_kg);
            if (!Number.isFinite(available) || available < filters.minKg) return false;
        }
        if (filters.verified && !(offer.ownerIsVerified || offer.owner_is_verified)) return false;
        if (filters.urgent) {
            const departure = validDate(offer.departureDate || offer.departure_date);
            if (!departure) return false;
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const limit = new Date(today);
            limit.setDate(limit.getDate() + 7);
            if (departure < today || departure > new Date(limit.getTime() + 86399999)) return false;
        }
        if (filters.date) {
            const departure = validDate(offer.departureDate || offer.departure_date);
            const limit = validDate(filters.date);
            if (departure && limit && departure > new Date(limit.getTime() + 86399999)) return false;
        }
        return true;
    }

    function sortOffers(items, filters) {
        const sorted = [...items];
        if (filters.sort === "price") {
            const rates = CC.EXCHANGE_RATES || {};
            const price = (offer) => {
                const value = Number(offer.pricePerKg ?? offer.price_per_kg);
                if (!Number.isFinite(value)) return Number.POSITIVE_INFINITY;
                const from = String(offer.baseCurrency || offer.base_currency || "EUR").toUpperCase();
                const to = userCurrency();
                if (from !== to && (!rates[from] || !rates[to])) return value;
                return CC.convertCurrency(value, from, to);
            };
            sorted.sort((a, b) => price(a) - price(b));
        } else {
            sorted.sort((a, b) => {
                const dateA = validDate(a.departureDate || a.departure_date);
                const dateB = validDate(b.departureDate || b.departure_date);
                if (!dateA && !dateB) return 0;
                if (!dateA) return 1;
                if (!dateB) return -1;
                return dateA - dateB;
            });
        }
        return sorted;
    }

    function demandMatches(demand, filters) {
        if (filters.origin) {
            const haystack = `${normalize(demand.origin)} ${normalize(demand.origin_city)}`;
            if (!haystack.includes(normalize(filters.origin))) return false;
        }
        if (filters.destination) {
            const haystack = `${normalize(demand.destination)} ${normalize(demand.destination_city)}`;
            if (!haystack.includes(normalize(filters.destination))) return false;
        }
        if (filters.date) {
            const limit = dateOnly(demand.needed_by_date || demand.neededByDate);
            if (limit && limit > filters.date) return false;
        }
        if (filters.demandCapacity !== null && filters.demandCapacity !== undefined) {
            const weight = Number(demand.weight_kg);
            if (!Number.isFinite(weight) || weight > filters.demandCapacity) return false;
        }
        return true;
    }

    function splitOwn(items) {
        const userId = currentUserId();
        const own = [];
        const others = [];
        items.forEach((item) => {
            const ownerId = item.user_id || item.userId || "";
            if (userId && String(ownerId).trim() !== "" && String(ownerId) === String(userId)) own.push(item);
            else others.push(item);
        });
        return { own, others };
    }

    // 18/12/2026 — acces a la section « Personnes a risque » : le bouton vit sur
    // la LIGNE du titre « Toutes les offres » (pas un ecran separe). Demande Yoyo.
    // 19/12/2026 — le bouton Personnes a risque ne doit plus dependre du contenu
    // de la liste : un compte qui n'a que ses propres publications, une liste vide
    // ou un filtre sans resultat le voyait disparaitre.
    function risqueTriggerHtml() {
        return `<button type="button" class="cc-risque-trigger" data-open-risque aria-label="Voir les signalements de litiges">
                <svg class="cc-risque-ico" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3l13 24H3z"></path><path d="M16 11v7M16 23v.5"></path></svg>
                <span>Signalements de litiges</span>
              </button>`;
    }

    function groupHeadHtml(label, avecRisque) {
        if (avecRisque) {
            return `<div class="cc-group-head-row">
              <h2 class="cc-group-head">${esc(label)}</h2>
              ${risqueTriggerHtml()}
            </div>`;
        }
        return `<h2 class="cc-group-head">${esc(label)}</h2>`;
    }

    function groupHtml(own, others, renderCard, ownLabel, otherLabel, innerClass) {
        const gridClass = innerClass || "cc-card-grid cc-card-grid--inner";
        const groups = [];
        // Le bouton vit sur le groupe des autres ("Toutes les offres" / "Toutes les
        // demandes") quand il existe ; sinon sur le groupe propre, pour rester visible.
        if (own.length) {
            groups.push(`<section class="cc-group" aria-label="${esc(ownLabel)}">
              ${groupHeadHtml(ownLabel, !others.length)}
              <div class="${gridClass}">${own.map(renderCard).join("")}</div>
            </section>`);
        }
        if (others.length) {
            const label = own.length ? otherLabel : (state.section === "demand" ? "Toutes les demandes" : "Toutes les offres");
            groups.push(`<section class="cc-group" aria-label="${esc(label)}">
              ${groupHeadHtml(label, true)}
              <div class="${gridClass}">${others.map(renderCard).join("")}</div>
            </section>`);
        }
        return groups.join("");
    }

    // ─────────────────────────────────────────────────────────────
    // Carte d'offre : format historique cc3 (offer-card.js)
    // ─────────────────────────────────────────────────────────────
    // La refonte avait remplacé la carte d'offre par .cc-card. La carte
    // revient au format cc3 — le même que celui du dashboard voyageur — et
    // garde tout le reste de la refonte (groupes, filtres, pagination).
    // Les cartes de DEMANDE restent en .cc-card (results-card.js).
    const OFFER_GRID_CLASS = "cc-card-grid cc-card-grid--inner cards-list cards-list--cc3";

    function renderOfferCard(offer) {
        if (window.CCOfferCard && typeof window.CCOfferCard.html === "function") {
            return window.CCOfferCard.html(offer, {
                userCurrency: userCurrency(),
                currentUserId: currentUserId()
            });
        }
        // Repli : la carte de la refonte, si offer-card.js n'est pas chargé.
        return window.CCResultsCard.offer(offer, {
            currency: userCurrency(),
            userId: currentUserId()
        });
    }

    // ─────────────────────────────────────────────────────────────
    // Rendu de la liste
    // ─────────────────────────────────────────────────────────────
    function flagsAfterRender() {
        if (!els.list || !CC._getCountryCode) return;
        els.list.querySelectorAll(".cc-flag[data-flag-country]").forEach((flag) => {
            if (flag.classList.contains("fi")) return;
            const country = flag.getAttribute("data-flag-country");
            if (!country) return;
            CC._getCountryCode(country)
                .then((code) => {
                    if (flag.isConnected && /^[A-Za-z]{2}$/.test(String(code || ""))) {
                        flag.classList.add("fi", "fis", `fi-${String(code).toLowerCase()}`);
                    }
                })
                .catch(() => { /* pays inconnu : drapeau laissé vide */ });
        });
        // Carte cc3 : le drapeau est déjà posé quand l'offre porte son code pays.
        // Sinon on le résout ici à partir du nom du pays affiché (même source
        // que la carte de la refonte), pour ne pas perdre les drapeaux.
        els.list.querySelectorAll(".cc3-route").forEach((route) => {
            const places = route.querySelectorAll(".cc3-place");
            const flags = route.querySelectorAll(".cc3-flag");
            places.forEach((place, index) => {
                const flag = flags[index];
                if (!flag || flag.classList.contains("fi")) return;
                const countryEl = place.querySelector(".cc3-country");
                const country = countryEl ? countryEl.textContent.trim() : "";
                if (!country) return;
                CC._getCountryCode(country)
                    .then((code) => {
                        if (flag.isConnected && /^[A-Za-z]{2}$/.test(String(code || ""))) {
                            flag.classList.add("fi", "fis", `fi-${String(code).toLowerCase()}`);
                        }
                    })
                    .catch(() => { /* pays inconnu : drapeau laissé vide */ });
            });
        });
    }

    function emptyStateHtml(kind) {
        const isDemand = state.section === "demand";
        const accesRisque = `<div class="cc-empty-risque">${risqueTriggerHtml()}</div>`;
        if (kind === "filter") {
            return `${accesRisque}
              <div class="cc-empty" role="status">
                <svg class="cc-empty-icon" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="22" cy="22" r="13"></circle><path d="M31.5 31.5L40 40"></path><path d="M16 22h12"></path></svg>
                <h2>${isDemand ? "Aucune demande ne correspond à votre recherche." : "Aucune offre ne correspond à votre recherche."}</h2>
                <p>${isDemand ? "Modifiez vos filtres ou effacez-les pour voir toutes les demandes." : "Modifiez vos filtres ou effacez-les pour voir toutes les offres."}</p>
                <div class="cc-empty-actions">
                  <button type="button" class="cc-btn cc-btn-secondary" data-action="clear-filters">Effacer les filtres</button>
                </div>
              </div>`;
        }
        if (isDemand) {
            return `${accesRisque}
              <div class="cc-empty" role="status">
                <svg class="cc-empty-icon" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 8h20v34H14z"></path><path d="M18 4h12v8H18z"></path><path d="M20 20h8M20 28h8M20 36h5"></path></svg>
                <h2>Aucune demande en ce moment. Revenez plus tard !</h2>
                <p>Un expéditeur qui a besoin de vous publiera peut-être sa demande bientôt.</p>
                <div class="cc-empty-actions">
                  <button type="button" class="cc-btn cc-btn-primary" data-action="create-demand">Faire une demande de trajet</button>
                </div>
              </div>`;
        }
        return `${accesRisque}
          <div class="cc-empty" role="status">
            <svg class="cc-empty-icon" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 36l32-12-8 10-4 10-5-10z"></path><path d="M8 20l32-12-8 10-4 10-5-10z"></path></svg>
            <h2>Aucune offre publiée pour le moment.</h2>
            <p>Soyez le premier à proposer un trajet, ou publiez une demande pour que les voyageurs vous contactent.</p>
            <div class="cc-empty-actions">
              <a class="cc-btn cc-btn-secondary" href="post_trip.html">Publier un trajet</a>
              <button type="button" class="cc-btn cc-btn-primary" data-action="create-demand">Faire une demande de trajet</button>
            </div>
          </div>`;
    }

    function errorHtml(section) {
        const message = section === "demand" ? "Impossible de charger les demandes." : "Impossible de charger les offres.";
        const cause = navigator.onLine === false
            ? "hors ligne"
            : (state.error[section === "demand" ? "demands" : "offers"] || "Erreur réseau");
        return `<div class="cc-empty-risque">${risqueTriggerHtml()}</div>
          <div class="cc-error-panel" role="alert">
            <svg class="cc-error-icon" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 3l13 24H3z"></path><path d="M16 11v7M16 23v.5"></path></svg>
            <div class="cc-error-text">
              <h2>${esc(message)}</h2>
              <p>Cause : ${esc(cause)}</p>
            </div>
            <button type="button" class="cc-btn cc-btn-secondary" data-action="retry">Réessayer</button>
          </div>`;
    }

    function renderOffersError() {
        if (!els.list) return;
        syncHeadline();
        els.list.innerHTML = errorHtml("offers");
        els.loadMore.hidden = true;
        els.loadMoreStatus.hidden = true;
        setCounter("Indisponible");
        setBusy(false);
    }

    function renderDemandsError() {
        if (!els.list) return;
        syncHeadline();
        els.list.innerHTML = errorHtml("demands");
        els.loadMore.hidden = true;
        els.loadMoreStatus.hidden = true;
        setCounter("Indisponible");
        setBusy(false);
    }

    function renderOffers() {
        if (!els.list) return;
        // Une réponse vide est un état vide, pas un chargement en cours : la
        // garde s'appuie sur offersLoaded, pas sur loading (sinon squelette infini).
        if (state.loading.offers && !state.offersLoaded) {
            renderSkeleton(state.section);
            return;
        }
        if (state.error.offers) {
            renderOffersError();
            return;
        }
        const everything = state.offers.filter((offer) => {
            const mode = String(offer.mode || "").trim();
            return state.subSection === "cargo" ? mode !== "" : mode === "";
        });
        const filtered = sortOffers(everything.filter((offer) => offerMatches(offer, state.filters)), state.filters);
        updateCounterAndTitle(filtered.length);

        if (!filtered.length) {
            els.list.innerHTML = emptyStateHtml(everything.length ? "filter" : "catalog");
            els.loadMore.hidden = true;
            els.loadMoreStatus.hidden = true;
            renderActiveChips();
            setBusy(false);
            return;
        }

        // « Afficher plus » pagine localement le résultat déjà filtré : aucune
        // troncature silencieuse, le compteur affiche le total filtré (C-40).
        const ordered = splitOwn(filtered);
        const allOrdered = ordered.own.concat(ordered.others);
        const visible = allOrdered.slice(0, state.visibleOffers);
        const { own, others } = splitOwn(visible);
        els.list.innerHTML = groupHtml(
            own,
            others,
            renderOfferCard,
            "Mes publications",
            "Toutes les offres",
            OFFER_GRID_CLASS
        );
        flagsAfterRender();
        renderActiveChips();
        updateLoadMore(visible.length, filtered.length);
        setBusy(false);
    }

    // ── Les demandes ne stockent pas les codes pays : on les resout une fois pour
    // afficher les drapeaux comme sur les cartes d'offres.
    async function enrichDemandCountryCodes(items) {
        const getCode = window.CCCommon && window.CCCommon._getCountryCode;
        if (typeof getCode !== "function" || !Array.isArray(items)) return items;
        const cache = new Map();
        const codeDe = async (nom) => {
            const cle = String(nom || "").trim();
            if (!cle) return "";
            if (cache.has(cle)) return cache.get(cle);
            let code = "";
            try { code = (await getCode(cle)) || ""; } catch (e) { code = ""; }
            cache.set(cle, code);
            return code;
        };
        for (const demande of items) {
            if (!demande.originCountryCode) demande.originCountryCode = await codeDe(demande.origin);
            if (!demande.destCountryCode) demande.destCountryCode = await codeDe(demande.destination);
        }
        return items;
    }

    function renderDemands() {
        if (!els.list) return;
        if (state.loading.demands && !state.demandsLoaded) {
            renderSkeleton("demand");
            return;
        }
        if (state.error.demands) {
            renderDemandsError();
            return;
        }
        const filtered = (state.demands || []).filter((demand) => demandMatches(demand, state.filters));
        updateCounterAndTitle(filtered.length);
        if (!filtered.length) {
            els.list.innerHTML = emptyStateHtml(state.demands.length ? "filter" : "catalog");
            els.loadMore.hidden = true;
            els.loadMoreStatus.hidden = true;
            renderActiveChips();
            setBusy(false);
            return;
        }
        const { own, others } = splitOwn(filtered);
        els.list.innerHTML = groupHtml(
            own,
            others,
            (demand) => window.CCResultsCard.demand(demand, { currency: userCurrency(), userId: currentUserId() }),
            "Mes demandes",
            "Toutes les demandes",
            OFFER_GRID_CLASS
        );
        flagsAfterRender();
        renderActiveChips();
        els.loadMore.hidden = true;
        els.loadMoreStatus.hidden = true;
        setBusy(false);
    }

    // ─────────────────────────────────────────────────────────────
    // Personnes a risque — 19/12/2026 : cartes du site (gabarit cc3) completes.
    // Source : RPC publique cc_risques_publics() (publications confirmees) :
    // identite, nationalite ou trajet, telephone, email, raison (texte IA a la
    // confirmation, repli cause), compteurs j'aime / commentaires et etat aime.
    // ─────────────────────────────────────────────────────────────
    function initialesRisque(nom) {
        if (window.CCOfferCard?.getInitials) return window.CCOfferCard.getInitials(nom);
        const parts = String(nom || "").trim().split(/\s+/).filter(Boolean);
        if (!parts.length) return "?";
        if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
        return parts[0].slice(0, 2).toUpperCase();
    }

    function valeurConnue(v) {
        const s = String(v === undefined || v === null ? "" : v).trim();
        return s && s.toLowerCase() !== "nan" && s.toLowerCase() !== "null" ? s : "";
    }

    // 19/12/2026 — telephone public masque : indicatif pays conserve (s'il a ete
    // saisi), puis 3 premiers chiffres du numero, le reste en etoiles jusqu'a la fin.
    function separerIndicatifRisque(valeur) {
        const s = String(valeur === undefined || valeur === null ? "" : valeur).trim();
        if (!s) return { ind: "", num: "" };
        const codes = Object.values(CC.COUNTRY_CALLING_CODES || {})
            .filter((c) => typeof c === "string" && c.startsWith("+"))
            .sort((a, b) => b.length - a.length);
        for (const code of codes) {
            if (!s.startsWith(code)) continue;
            const reste = s.slice(code.length);
            if (reste && /^[\s.\-]/.test(reste)) {
                const num = reste.replace(/^[\s.\-]+/, "");
                if (num) return { ind: code, num };
            }
        }
        const compact = s.replace(/\s+/g, "");
        for (const code of codes) {
            const codeCompact = code.replace(/[\s\-]/g, "");
            if (compact.startsWith(codeCompact) && compact.length > codeCompact.length) {
                return { ind: code, num: compact.slice(codeCompact.length) };
            }
        }
        return { ind: "", num: s };
    }

    function masquerTelephoneRisque(valeur) {
        const s = valeurConnue(valeur);
        if (!s) return "inconnu";
        // 19/12/2026 — le serveur renvoie deja le numero masque (etoiles) :
        // on l'affiche tel quel, sans re-masquer les chiffres visibles.
        if (s.includes("*")) return s;
        const { ind, num } = separerIndicatifRisque(s);
        const chiffres = num.replace(/\D/g, "");
        const prefixe = ind ? `${ind} ` : "";
        if (!chiffres) return `${prefixe}${num}`.trim();
        if (chiffres.length <= 4) return `${prefixe}${chiffres}`;
        return `${prefixe}${chiffres.slice(0, 3)}${"*".repeat(chiffres.length - 4)}${chiffres.slice(-1)}`;
    }

    function lieuRisque(p) {
        const nat = valeurConnue(p.nationalite);
        if (nat) return nat;
        const dep = valeurConnue(p.pays_depart);
        const arr = valeurConnue(p.pays_arrivee);
        if (dep || arr) return `${dep || "?"} → ${arr || "?"}`;
        const pays = valeurConnue(p.pays);
        return pays ? pays.replace(/\s*->\s*/g, " → ") : "";
    }

    function tempsRisque(iso) {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return "";
        const s = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
        if (s < 60) return "à l'instant";
        if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
        if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
        if (s < 86400 * 7) return `il y a ${Math.floor(s / 86400)} j`;
        return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
    }

    function estVrai(v) {
        return v === true || v === "true" || v === 1 || v === "1";
    }

    function renderRisqueCommentaire(c) {
        const id = Number(c && c.id) || 0;
        const nom = valeurConnue(c && c.nom) || "Membre ColisConnect";
        const nb = Number(c && c.nb_likes) || 0;
        const aime = estVrai(c && c.aime);
        return `<li class="cc-risque-comment" data-comment-id="${id}">
  <span class="cc-risque-cav" aria-hidden="true">${esc(initialesRisque(nom))}</span>
  <div class="cc-risque-cb">
    <div class="cc-risque-cn">${esc(nom)}<span class="cc-risque-ctemps">${esc(tempsRisque(c && c.created_at))}</span></div>
    <p class="cc-risque-ctexte">${esc((c && c.texte) || "")}</p>
  </div>
  <button type="button" class="cc-risque-clike" data-risque-comment-like="${id}" aria-pressed="${aime ? "true" : "false"}" aria-label="Aimer ce commentaire">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>
    <span class="cc-risque-n" data-comment-like-count>${nb > 0 ? nb : ""}</span>
  </button>
</li>`;
    }

    function renderRisqueCard(personne) {
        const id = Number(personne && personne.id) || 0;
        const nom = valeurConnue(personne && personne.nom) || "Personne signalée";
        const lieu = lieuRisque(personne || {});
        const tel = masquerTelephoneRisque(personne && personne.telephone);
        const raison = valeurConnue(personne && (personne.raison || personne.cause))
            || "Un signalement concernant un litige non résolu a été enregistré.";
        const nbLikes = Number(personne && personne.nb_likes) || 0;
        const nbCom = Number(personne && personne.nb_commentaires) || 0;
        const aime = estVrai(personne && personne.aime);
        return `
<div class="offer-wrap">
  <article class="cc3-card cc-risque-card" data-risque-id="${id}">
    <img class="cc3-planet cc3-dark" src="assets/card-image-version/planet-route-cutout.png" alt="" aria-hidden="true">
    <img class="cc3-planet cc3-light" src="assets/card-image-version/planet-route-light-cutout.png" alt="" aria-hidden="true">
    <img class="cc3-skyline cc3-dark" src="assets/card-image-version/bottom-city-watermark.png" alt="" aria-hidden="true">
    <img class="cc3-skyline cc3-light" src="assets/card-image-version/bottom-city-watermark-light.png" alt="" aria-hidden="true">
    <button type="button" class="cc-risque-head" data-risque-toggle="${id}" aria-expanded="false" aria-controls="risque-comments-${id}">
      <span class="cc3-avatar" aria-hidden="true">${esc(initialesRisque(nom))}</span>
      <span class="cc-risque-idblock">
        <span class="cc3-name">${esc(nom)}</span>
        ${lieu ? `<span class="cc-risque-sub">${esc(lieu)}</span>` : ""}
      </span>
      <svg class="cc-risque-chev" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"></path></svg>
    </button>
    <div class="cc3-rule"></div>
    <div class="cc-risque-details">
      <div class="cc-risque-detail">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
        <span class="cc-sr-only">Téléphone : </span><span>${esc(tel)}</span>
      </div>
    </div>
    <div class="cc-risque-why">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
      <div class="cc-risque-why-txt">
        <span class="cc-risque-label">Faits signalés</span>
        <p class="cc-risque-raison">${esc(raison)}</p>
      </div>
    </div>
    <div class="cc-risque-actions">
      <button type="button" class="cc-risque-pill cc-risque-like" data-risque-like="${id}" aria-pressed="${aime ? "true" : "false"}" aria-label="Aimer ce signalement">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>
        <span class="cc-risque-n" data-risque-like-count>${nbLikes > 0 ? nbLikes : ""}</span>
      </button>
      <button type="button" class="cc-risque-pill cc-risque-comment-btn" data-risque-comment="${id}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>
        <span>Commenter</span>
        <span class="cc-risque-n" data-risque-comment-count>${nbCom > 0 ? nbCom : ""}</span>
      </button>
    </div>
    <section class="cc-risque-comments" id="risque-comments-${id}" hidden>
      <h2 class="cc-risque-comments-title">Commentaires</h2>
      <ul class="cc-risque-clist" data-risque-comments-list="${id}"></ul>
      <form class="cc-risque-composer" data-risque-comment-form="${id}">
        <label class="cc-risque-composer-label" for="risque-comment-input-${id}">Ajouter un commentaire</label>
        <div class="cc-risque-composer-row">
          <input id="risque-comment-input-${id}" class="cc-risque-comment-input" type="text" maxlength="400" placeholder="Écrire un commentaire (sans contact)…" autocomplete="off">
          <button type="submit" class="cc-risque-send" aria-label="Publier le commentaire">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>
          </button>
        </div>
      </form>
    </section>
  </article>
</div>`;
    }

    function basculerRisqueCard(head, forcer) {
        const card = head && head.closest ? head.closest(".cc-risque-card") : null;
        if (!card) return;
        const ouvert = typeof forcer === "boolean" ? forcer : head.getAttribute("aria-expanded") !== "true";
        head.setAttribute("aria-expanded", ouvert ? "true" : "false");
        card.classList.toggle("is-open", ouvert);
        const comments = card.querySelector(".cc-risque-comments");
        if (comments) comments.hidden = !ouvert;
        if (ouvert && card.dataset.commentsLoaded !== "1") {
            chargerCommentairesRisque(card.dataset.risqueId);
        }
    }

    function chargerCommentairesRisque(id) {
        const sb = window.ccSupabase;
        if (!sb || !els.list) return Promise.resolve();
        const card = Array.from(els.list.querySelectorAll(".cc-risque-card"))
            .find((c) => String(c.dataset.risqueId) === String(id));
        if (!card) return Promise.resolve();
        const liste = card.querySelector("[data-risque-comments-list]");
        if (liste && !liste.children.length) {
            liste.innerHTML = '<li class="cc-risque-cempty">Chargement des commentaires…</li>';
        }
        return sb.rpc("cc_risque_commentaires", { p_risque: Number(id) }).then((r) => {
            if (r.error) throw r.error;
            const items = Array.isArray(r.data) ? r.data : [];
            if (liste) {
                liste.innerHTML = items.length
                    ? items.map(renderRisqueCommentaire).join("")
                    : '<li class="cc-risque-cempty">Aucun commentaire pour le moment. Ajoutez le premier ci-dessous.</li>';
            }
            card.dataset.commentsLoaded = "1";
            const compteur = card.querySelector("[data-risque-comment-count]");
            if (compteur) compteur.textContent = items.length > 0 ? String(items.length) : "";
        }).catch((error) => {
            console.error("Chargement commentaires risque impossible :", error);
            if (liste) liste.innerHTML = '<li class="cc-risque-cempty">Commentaires indisponibles pour le moment.</li>';
        });
    }

    async function basculerLikeRisque(btn) {
        const sb = window.ccSupabase;
        const id = Number(btn && btn.getAttribute("data-risque-like"));
        if (!sb || !id) return;
        if (!currentUserId()) {
            showToast("Connectez-vous pour aimer ce signalement.", "error");
            return;
        }
        if (btn.dataset.busy === "1") return;
        btn.dataset.busy = "1"; btn.disabled = true;
        try {
            const { data, error } = await sb.rpc("cc_risque_like", { p_risque: id });
            if (error) throw error;
            const d = data || {};
            const nb = Number(d.nb_likes) || 0;
            btn.setAttribute("aria-pressed", estVrai(d.aime) ? "true" : "false");
            const n = btn.querySelector("[data-risque-like-count]");
            if (n) n.textContent = nb > 0 ? String(nb) : "";
        } catch (error) {
            console.error("J'aime risque impossible :", error);
            showToast(error?.message || "Action impossible.", "error");
        } finally {
            btn.disabled = false; delete btn.dataset.busy;
        }
    }

    async function basculerLikeCommentaireRisque(btn) {
        const sb = window.ccSupabase;
        const id = Number(btn && btn.getAttribute("data-risque-comment-like"));
        if (!sb || !id) return;
        if (!currentUserId()) {
            showToast("Connectez-vous pour aimer ce commentaire.", "error");
            return;
        }
        if (btn.dataset.busy === "1") return;
        btn.dataset.busy = "1"; btn.disabled = true;
        try {
            const { data, error } = await sb.rpc("cc_risque_commentaire_like", { p_commentaire: id });
            if (error) throw error;
            const d = data || {};
            const nb = Number(d.nb_likes) || 0;
            btn.setAttribute("aria-pressed", estVrai(d.aime) ? "true" : "false");
            const n = btn.querySelector("[data-comment-like-count]");
            if (n) n.textContent = nb > 0 ? String(nb) : "";
        } catch (error) {
            console.error("J'aime commentaire impossible :", error);
            showToast(error?.message || "Action impossible.", "error");
        } finally {
            btn.disabled = false; delete btn.dataset.busy;
        }
    }

    // 19/12/2026 — anti-contournement des frais : refus cote site AVANT tout
    // appel serveur de tout commentaire contenant un telephone, une adresse,
    // une localisation ou un contact (meme regle que l'Edge Function).
    const MSG_CONTACT_COMMENTAIRE = "Ce commentaire ne peut pas être publié : les numéros de téléphone, adresses, localisations et coordonnées de contact sont interdits.";
    const RE_TELEPHONE_COMMENTAIRE = /(?:\+?\d[\s.\-()]*){7,}\d/;
    const RE_EMAIL_COMMENTAIRE = /[^\s@]+@[^\s@]+\.[^\s@]+/;
    const RE_PSEUDO_COMMENTAIRE = /@[a-z0-9._-]{2,}/i;
    const RE_URL_COMMENTAIRE = /(?:https?:\/\/|www\.|wa\.me|t\.me\/|t\.me\b|snapchat\.com|instagram\.com|facebook\.com|tiktok\.com|linktr\.ee)\S*/i;
    const RE_DOMAINE_COMMENTAIRE = /\b[a-z0-9-]+\.(?:com|fr|sn|net|org|info|me|io|co|ci|ml|bf|tg|bj|ne|cm|ga|cd|cg|cf|dj|gm|gn|gw|km|lr|mg|mr|mu|rw|sc|sl|so|ss|st|td|tz|ug|zm|zw|app|link|site|online|xyz)\b/i;
    const RE_CONTACT_MOTS_COMMENTAIRE = /\b(?:whats\s*app\w*|waths\s*app\w*|ouats\s*app\w*|whatsap\w*|wassap\w*|watsap\w*|telegram\w*|snapchat\w*|snap|instagram\w*|insta|facebook\w*|fb|tiktok\w*|linkedin\w*|signal|imessage\w*|contact\w*|joign\w*|appel\w*|telephone\w*|portables?|mobiles?|num(?:eros?)?|ecri(?:s|vez)[-\s]?moi|mail\w*|courriel\w*|adresses?|localis\w*|position|gps|coordonnees?|rdv|rendez[-\s]?vous|chez\s+moi|habite[zr]?|reside[zr]?|residence|je\s+vis\s+a|je\s+suis\s+(?:a|au|aux|en|dans|sur|chez)|quartier\w*|viens?|passe[rz]?\s+me\s+voir|communique\w*|mp|dm|message\s+prive|en\s+prive|envoie\w*\s+(?:moi\s+)?(?:ton|votre)\s+(?:num|tel|mail|adresse|contact))\b/;

    function commentaireContientContact(texte) {
        const brut = String(texte || "");
        if (RE_EMAIL_COMMENTAIRE.test(brut) || RE_PSEUDO_COMMENTAIRE.test(brut)
            || RE_TELEPHONE_COMMENTAIRE.test(brut) || RE_URL_COMMENTAIRE.test(brut)
            || RE_DOMAINE_COMMENTAIRE.test(brut)) return true;
        const normalise = brut.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/[\u0153\u0152]/g, "oe").toLowerCase();
        return RE_CONTACT_MOTS_COMMENTAIRE.test(normalise);
    }

    async function envoyerCommentaireRisque(form) {
        const sb = window.ccSupabase;
        const id = Number(form && form.getAttribute("data-risque-comment-form"));
        const input = form ? form.querySelector(".cc-risque-comment-input") : null;
        const texte = String(input?.value || "").trim();
        if (!id || !sb) return;
        if (!currentUserId()) {
            showToast("Connectez-vous pour commenter.", "error");
            return;
        }
        if (!texte) {
            showToast("Écrivez un commentaire.", "error");
            input?.focus();
            return;
        }
        if (commentaireContientContact(texte)) {
            showToast(MSG_CONTACT_COMMENTAIRE, "error");
            input?.focus();
            return;
        }
        const bouton = form.querySelector(".cc-risque-send");
        if (bouton) bouton.disabled = true;
        try {
            // 19/12/2026 — le commentaire passe par la reecriture LIA avant
            // enregistrement (Edge Function risque-commentaire). La RPC directe
            // est revoquee : impossible de publier un texte brut.
            const res = await sb.functions.invoke("risque-commentaire", {
                body: { risque_id: id, texte }
            });
            if (res?.error) throw res.error;
            if (!res?.data?.success) {
                throw new Error((res?.data?.erreur) || "Commentaire impossible. Réessayez.");
            }
            if (input) input.value = "";
            await chargerCommentairesRisque(id);
        } catch (error) {
            console.error("Commentaire risque impossible :", error);
            showToast(error?.message || "Commentaire impossible. Réessayez.", "error");
        } finally {
            if (bouton) bouton.disabled = false;
        }
    }

    // 19/12/2026 — filtre public Personnes a risque. Le numero n'est pas compare
    // aux chiffres caches : on construit le motif AFFICHE (3 premiers chiffres +
    // etoiles + dernier, avec l'indicatif s'il existe), la saisie est comparee
    // position par position et les etoiles acceptent n'importe quel chiffre
    // jusqu'a la premiere contradiction (ex. 070******9 : 07089 -> oui,
    // 0709213780 -> non car 0 != 9, 090 -> non car 9 != 7).
    function motifTelephoneMasque(telephone) {
        const brut = valeurConnue(telephone);
        if (!brut) return [];
        const { ind, num } = separerIndicatifRisque(brut);
        // 19/12/2026 — si le telephone vient deja masque du serveur (+221 770*****1),
        // on garde ses etoiles telles quelles ; sinon (ancien format brut) on
        // reconstruit le motif a partir des chiffres.
        const dejaMasque = brut.includes("*");
        const chiffres = String(num || "").replace(dejaMasque ? /[^0-9*]/g : /\D/g, "");
        if (!chiffres) return [];
        const motifLocal = dejaMasque
            ? chiffres
            : (chiffres.length <= 4
                ? chiffres
                : `${chiffres.slice(0, 3)}${"*".repeat(chiffres.length - 4)}${chiffres.slice(-1)}`);
        const motifs = [motifLocal];
        const indChiffres = String(ind || "").replace(/\D/g, "");
        if (indChiffres) motifs.push(indChiffres + motifLocal);
        return motifs;
    }

    function telephoneMasqueCorrespond(motif, saisieChiffres) {
        if (!saisieChiffres || !motif) return true;
        if (saisieChiffres.length > motif.length) return false;
        for (let i = 0; i < saisieChiffres.length; i += 1) {
            const c = motif[i];
            if (c !== "*" && c !== saisieChiffres[i]) return false;
        }
        return true;
    }

    function personneRisqueCorrespondFiltre(personne, filtres) {
        const f = filtres || {};
        const nom = normalize(f.nom);
        const nomPublic = (personne && (personne.prenom || personne.nom)) || "";
        if (nom && !normalize(nomPublic).includes(nom)) return false;
        const pays = normalize(f.pays);
        if (pays) {
            const zone = normalize([
                personne && personne.pays,
                personne && personne.nationalite,
                personne && personne.pays_depart,
                personne && personne.pays_arrivee
            ].filter(Boolean).join(" "));
            if (!zone.includes(pays)) return false;
        }
        const saisieChiffres = String(f.telephone || "").replace(/\D/g, "");
        if (saisieChiffres) {
            const motifs = motifTelephoneMasque(personne && personne.telephone);
            if (!motifs.some((motif) => telephoneMasqueCorrespond(motif, saisieChiffres))) return false;
        }
        return true;
    }

    function filtrerRisquesPublics(liste) {
        return (Array.isArray(liste) ? liste : [])
            .filter((personne) => personneRisqueCorrespondFiltre(personne, state.filtersRisque));
    }

    function renderRisquePublicList() {
        if (state.section !== "risque" || !els.list) return;
        const liste = Array.isArray(state.risques) ? state.risques : [];
        const filtres = filtrerRisquesPublics(liste);
        updateCounterAndTitle(filtres.length);
        els.loadMore.hidden = true;
        els.loadMoreStatus.hidden = true;
        if (state.risquesError) {
            els.list.innerHTML = `<div class="cc-empty" role="status">
                <h2>Impossible de charger les signalements.</h2>
                <p>Reessayez dans un instant.</p>
            </div>`;
        } else if (!liste.length) {
            els.list.innerHTML = `<div class="cc-empty" role="status">
                <h2>Aucun signalement publié pour le moment.</h2>
                <p>Les signalements confirmés par l'équipe apparaîtront ici.</p>
            </div>`;
        } else if (!filtres.length) {
            els.list.innerHTML = `<div class="cc-empty" role="status">
                <h2>Aucun signalement ne correspond à votre recherche.</h2>
                <p>Essayez un autre prénom, un autre numéro ou un autre pays.</p>
            </div>`;
        } else {
            els.list.innerHTML = `<section class="cc-group" aria-label="Signalements de litiges">
                <div class="${OFFER_GRID_CLASS}">${filtres.map(renderRisqueCard).join("")}</div>
            </section>`;
        }
        renderActiveChips();
        setBusy(false);
    }

    function afficherRisques(items, erreur) {
        if (state.section !== "risque") return;
        state.risques = Array.isArray(items) ? items : [];
        state.risquesLoaded = true;
        state.risquesError = !!erreur;
        renderRisquePublicList();
    }

    function renderRisque() {
        if (!els.list) return;
        els.loadMore.hidden = true;
        els.loadMoreStatus.hidden = true;
        const sb = window.ccSupabase;
        if (!sb) { afficherRisques([]); return; }
        state.risquesLoaded = false;
        state.risquesError = false;
        els.list.innerHTML = skeletonHtml(3);
        setCounter("Chargement…");
        sb.rpc("cc_risques_publics").then((r) => {
            if (state.section !== "risque") return;
            if (r.error) throw r.error;
            afficherRisques(r.data || []);
        }).catch((error) => {
            if (state.section !== "risque") return;
            console.error("Chargement personnes a risque impossible :", error);
            afficherRisques([], true);
        });
    }

    function syncRisqueFilterInputs() {
        const f = state.filtersRisque || {};
        if (els.risqueFilterNom) els.risqueFilterNom.value = f.nom || "";
        if (els.risqueFilterTel) els.risqueFilterTel.value = f.telephone || "";
        if (els.risqueFilterPays) els.risqueFilterPays.value = f.pays || "";
        if (els.risqueMfNom) els.risqueMfNom.value = f.nom || "";
        if (els.risqueMfTel) els.risqueMfTel.value = f.telephone || "";
        if (els.risqueMfPays) els.risqueMfPays.value = f.pays || "";
    }

    function lireFiltresRisque(nomId, telId, paysId) {
        state.filtersRisque = {
            nom: String($(nomId)?.value || "").trim(),
            telephone: String($(telId)?.value || "").trim(),
            pays: String($(paysId)?.value || "").trim()
        };
    }

    function appliquerFiltresRisque() {
        syncRisqueFilterInputs();
        if (state.section === "risque" && state.risquesLoaded) {
            renderRisquePublicList();
        } else if (state.section === "risque") {
            renderRisque();
        }
    }

    function openRisqueFilterSheet() {
        if (!els.risqueFilterSheet || !els.risqueFilterOverlay) return;
        state.lastFocus = document.activeElement;
        syncRisqueFilterInputs();
        els.risqueFilterOverlay.hidden = false;
        els.risqueFilterSheet.hidden = false;
        document.documentElement.classList.add("cc-sheet-open");
        setBackgroundInert(true);
        els.risqueMfNom?.focus();
    }

    function closeRisqueFilterSheet({ restoreFocus = true } = {}) {
        if (!els.risqueFilterSheet || !els.risqueFilterOverlay) return;
        els.risqueFilterSheet.hidden = true;
        els.risqueFilterOverlay.hidden = true;
        document.documentElement.classList.remove("cc-sheet-open");
        setBackgroundInert(false);
        if (restoreFocus && state.lastFocus && typeof state.lastFocus.focus === "function") {
            state.lastFocus.focus();
        }
        state.lastFocus = null;
    }

    function bindRisqueFilter() {
        els.risqueFilterForm?.addEventListener("submit", (event) => {
            event.preventDefault();
            lireFiltresRisque("risque-filter-nom", "risque-filter-tel", "risque-filter-pays");
            appliquerFiltresRisque();
        });
        els.risqueFilterClear?.addEventListener("click", () => {
            state.filtersRisque = { nom: "", telephone: "", pays: "" };
            appliquerFiltresRisque();
        });
        els.risqueFilterTrigger?.addEventListener("click", openRisqueFilterSheet);
        els.risqueFilterClose?.addEventListener("click", () => closeRisqueFilterSheet());
        els.risqueFilterOverlay?.addEventListener("click", () => closeRisqueFilterSheet());
        els.risqueFilterSheet?.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                closeRisqueFilterSheet();
                return;
            }
            trapFocus(event, els.risqueFilterSheet);
        });
        document.addEventListener("keydown", (event) => {
            if (event.key !== "Escape") return;
            if (els.risqueFilterSheet && !els.risqueFilterSheet.hidden) {
                event.preventDefault();
                closeRisqueFilterSheet();
            }
        });
        els.risqueMfClear?.addEventListener("click", () => {
            ["risque-mf-nom", "risque-mf-tel", "risque-mf-pays"].forEach((id) => {
                const input = $(id);
                if (input) input.value = "";
            });
            els.risqueMfNom?.focus();
        });
        els.risqueMfApply?.addEventListener("click", () => {
            lireFiltresRisque("risque-mf-nom", "risque-mf-tel", "risque-mf-pays");
            closeRisqueFilterSheet({ restoreFocus: true });
            appliquerFiltresRisque();
        });
    }

    // ─────────────────────────────────────────────────────────────
    // Volet utilisateur « Ajouter une personne a risque » (18/12/2026)
    // Etape 1 : la personne est-elle sur la plateforme ?
    //  - sur la plateforme : renvoi vers le profil + le litige (Retour / Compris)
    //  - hors plateforme : formulaire (nom, numero, mail, nationalite, cause)
    // L'envoi en base / la section admin « en attente » viennent a l'etape suivante.
    // ─────────────────────────────────────────────────────────────
    function etapeRisque(nom) {
        if (!els.risqueModal) return;
        els.risqueModal.querySelectorAll("[data-risque-step]").forEach((step) => {
            step.hidden = step.getAttribute("data-risque-step") !== nom;
        });
        if (els.risqueFoot) els.risqueFoot.hidden = nom === "choix";
        if (els.risqueRetour) els.risqueRetour.hidden = nom === "choix" || nom === "envoye";
        if (els.risqueCompris) els.risqueCompris.hidden = nom !== "plateforme" && nom !== "envoye";
        if (els.risqueEnvoyer) els.risqueEnvoyer.hidden = nom !== "hors";
        const body = els.risqueModal.querySelector(".cc-modal-body");
        if (body) body.scrollTop = 0;
        const card = els.risqueModal.querySelector(".cc-modal-card");
        if (card) card.focus({ preventScroll: true });
    }

    // 18/12/2026 — Tous les champs obligatoires par defaut ; seul un « Je ne sais pas »
    // explicite (bouton) dispense le champ correspondant (demande Yoyo).
    const risqueSkip = { trajet: false, numero: false, mail: false };
    let risqueEditionId = null;

    function paysRisqueConnu(valeur) {
        const cible = normalize(valeur).replace(/[^a-z0-9]/g, "");
        if (!cible) return false;
        return (CC.COUNTRY_OPTIONS || []).some((pays) => normalize(pays).replace(/[^a-z0-9]/g, "") === cible);
    }

    function basculerRisqueSkip(cle, actif) {
        risqueSkip[cle] = !!actif;
        if (cle === "trajet") {
            ["risque-trajet-depart", "risque-trajet-arrivee"].forEach((id) => {
                const el = $(id);
                if (!el) return;
                el.disabled = !!actif;
                el.required = !actif;
                el.classList.remove("is-invalid");
                if (actif) el.value = "";
            });
            const b = $("risque-trajet-jsaispas");
            if (b) {
                b.classList.toggle("active", !!actif);
                b.setAttribute("aria-pressed", actif ? "true" : "false");
            }
            return;
        }
        const input = $(cle === "numero" ? "risque-numero" : "risque-mail");
        const bouton = $(cle === "numero" ? "risque-numero-jsaispas" : "risque-mail-jsaispas");
        if (input) {
            input.disabled = !!actif;
            input.required = !actif;
            input.classList.remove("is-invalid");
            if (actif) input.value = "";
        }
        if (cle === "numero") {
            const indicatif = $("risque-indicatif");
            if (indicatif) {
                indicatif.disabled = !!actif;
                indicatif.classList.remove("is-invalid");
                if (actif) indicatif.value = "";
            }
        }
        if (bouton) {
            bouton.classList.toggle("active", !!actif);
            bouton.setAttribute("aria-pressed", actif ? "true" : "false");
        }
    }

    // Nationalite <-> Trajet de disparition : le bouton « Je ne sais pas » remplace
    // le champ pays par deux champs pays (depart -> arrivee) sur une meme ligne.
    function modeRisquePays(mode) {
        const nat = $("risque-nationalite-bloc");
        const trajet = $("risque-trajet-bloc");
        if (nat) nat.hidden = mode === "trajet";
        if (trajet) trajet.hidden = mode !== "trajet";
        const natInput = $("risque-nationalite");
        if (natInput) {
            natInput.required = mode !== "trajet";
            natInput.classList.remove("is-invalid");
        }
        if (mode !== "trajet") basculerRisqueSkip("trajet", false);
    }

    function reinitialiserRisqueForm() {
        ["risque-nom", "risque-numero", "risque-mail", "risque-nationalite",
         "risque-cause", "risque-trajet-depart", "risque-trajet-arrivee"].forEach((id) => {
            const el = $(id);
            if (el) {
                el.value = "";
                el.disabled = false;
                el.required = true;
                el.classList.remove("is-invalid");
            }
        });
        const indicatif = $("risque-indicatif");
        if (indicatif) {
            indicatif.value = "";
            indicatif.disabled = false;
            indicatif.classList.remove("is-invalid");
        }
        basculerRisqueSkip("numero", false);
        basculerRisqueSkip("mail", false);
        basculerRisqueSkip("trajet", false);
        if (els.risqueEnvoyer) {
            els.risqueEnvoyer.disabled = false;
            els.risqueEnvoyer.textContent = "Envoyer";
        }
        modeRisquePays("nationalite");
    }

    function validerRisqueForm() {
        // Nom et cause = toujours obligatoires. Nationalite (ou trajet), numero et
        // email = obligatoires sauf si l'utilisateur a clique « Je ne sais pas ».
        const aVerifier = [
            [$("risque-nom"), (v) => !!v.trim()],
            [$("risque-cause"), (v) => !!v.trim()]
        ];
        const natVisible = !$("risque-nationalite-bloc")?.hidden;
        if (natVisible) {
            aVerifier.push([$("risque-nationalite"), (v) => paysRisqueConnu(v)]);
        } else if (!risqueSkip.trajet) {
            aVerifier.push([$("risque-trajet-depart"), (v) => paysRisqueConnu(v)]);
            aVerifier.push([$("risque-trajet-arrivee"), (v) => paysRisqueConnu(v)]);
        }
        if (!risqueSkip.numero) aVerifier.push([$("risque-numero"), (v) => !!v.trim()]);
        if (!risqueSkip.mail) aVerifier.push([$("risque-mail"), (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())]);
        let premier = null;
        aVerifier.forEach(([el, test]) => {
            if (!el) return;
            const ok = test(String(el.value || ""));
            el.classList.toggle("is-invalid", !ok);
            if (!ok && !premier) premier = el;
        });
        if (premier) {
            premier.focus();
            return false;
        }
        return true;
    }

    // 19/12/2026 — envoi du formulaire en base (table personnes_risque, source client,
    // statut en_attente). La section admin « Personnes a risque en attente » lit ces lignes.
    async function envoyerRisque() {
        const user = CC.state?.user;
        const sb = window.ccSupabase;
        if (!sb || !user?.id) {
            showToast("Connectez-vous pour envoyer ce signalement.", "error");
            return;
        }
        const natVisible = !$("risque-nationalite-bloc")?.hidden;
        const prenomSaisi = $("risque-nom")?.value.trim() || "";
        const payload = {
            source: "client",
            statut: "en_attente",
            cree_par: user.id,
            // 19/12/2026 — seul le prenom est demande et publie ; le nom complet
            // n'est plus collecte pour les signalements hors plateforme.
            nom: prenomSaisi,
            prenom: prenomSaisi,
            nationalite: natVisible ? ($("risque-nationalite")?.value.trim() || null) : null,
            pays_depart: (!natVisible && !risqueSkip.trajet) ? ($("risque-trajet-depart")?.value.trim() || null) : null,
            pays_arrivee: (!natVisible && !risqueSkip.trajet) ? ($("risque-trajet-arrivee")?.value.trim() || null) : null,
            pays_inconnu: !natVisible && risqueSkip.trajet,
            telephone: risqueSkip.numero ? null : (() => {
                const ind = $("risque-indicatif")?.value.trim() || "";
                const num = $("risque-numero")?.value.trim() || "";
                if (!num) return null;
                return ind && !num.startsWith("+") ? `${ind} ${num}` : num;
            })(),
            email: risqueSkip.mail ? null : ($("risque-mail")?.value.trim() || null),
            cause: $("risque-cause")?.value.trim() || ""
        };
        const estModif = Number.isFinite(Number(risqueEditionId)) && Number(risqueEditionId) > 0;
        const bouton = els.risqueEnvoyer;
        const texteBouton = estModif ? "Enregistrer les modifications" : "Envoyer";
        if (bouton) {
            bouton.disabled = true;
            bouton.textContent = estModif ? "Enregistrement…" : "Envoi…";
        }
        try {
            if (estModif) {
                const { error } = await sb.rpc("cc_risque_modifier", {
                    p_id: Number(risqueEditionId),
                    p_nom: payload.prenom,
                    p_cause: payload.cause,
                    p_nationalite: payload.nationalite,
                    p_pays_depart: payload.pays_depart,
                    p_pays_arrivee: payload.pays_arrivee,
                    p_pays_inconnu: payload.pays_inconnu,
                    p_telephone: payload.telephone,
                    p_email: payload.email
                });
                if (error) throw error;
            } else {
                const { error } = await sb.from("personnes_risque").insert(payload);
                if (error) throw error;
            }
            etapeRisque("envoye");
        } catch (error) {
            console.error("Envoi personne a risque impossible :", error);
            showToast(error?.message || "Envoi impossible. Réessayez.", "error");
            if (bouton) {
                bouton.disabled = false;
                bouton.textContent = texteBouton;
            }
        }
    }

    function ouvrirRisqueModal() {
        if (!els.risqueModal) return;
        risqueEditionId = null;
        const titre = $("risque-modal-title");
        if (titre) titre.textContent = "Signaler un litige";
        const envTexte = $("risque-envoye-texte");
        if (envTexte) envTexte.textContent = "Merci. Votre signalement a été enregistré et sera vérifié par l'équipe avant toute publication éventuelle.";
        reinitialiserRisqueForm();
        etapeRisque("choix");
        els.risqueModal.hidden = false;
        document.documentElement.classList.add("cc-modal-open");
        const card = els.risqueModal.querySelector(".cc-modal-card");
        if (card) card.focus({ preventScroll: true });
    }

    // 19/12/2026 — modification d'UNE publication de risque (bouton du message
    // support lie par action_ref = id de la publication). La modale existante est
    // reutilisee, pre-remplie via cc_risque_lire ; l'enregistrement passe par
    // cc_risque_modifier (proprietaire seulement, statut remis en attente).
    function ouvrirRisqueModification(id) {
        if (!els.risqueModal) return;
        const sb = window.ccSupabase;
        const numId = Number(id);
        if (!sb || !Number.isFinite(numId) || numId <= 0) {
            showToast("Signalement introuvable.", "error");
            return;
        }
        risqueEditionId = numId;
        reinitialiserRisqueForm();
        const titre = $("risque-modal-title");
        if (titre) titre.textContent = "Modifier mon signalement";
        const envTexte = $("risque-envoye-texte");
        if (envTexte) envTexte.textContent = "Vos modifications ont été enregistrées.";
        if (els.risqueEnvoyer) els.risqueEnvoyer.textContent = "Enregistrer les modifications";
        els.risqueModal.hidden = false;
        document.documentElement.classList.add("cc-modal-open");
        etapeRisque("hors");
        sb.rpc("cc_risque_lire", { p_id: numId }).then((r) => {
            if (r.error) throw r.error;
            const d = r.data;
            if (!d || typeof d !== "object") throw new Error("Publication introuvable");
            if ($("risque-nom")) $("risque-nom").value = d.prenom || d.nom || "";
            if ($("risque-cause")) $("risque-cause").value = d.cause || "";
            if (d.nationalite) {
                modeRisquePays("nationalite");
                if ($("risque-nationalite")) $("risque-nationalite").value = d.nationalite;
            } else {
                modeRisquePays("trajet");
                if (d.pays_inconnu) {
                    basculerRisqueSkip("trajet", true);
                } else {
                    if ($("risque-trajet-depart")) $("risque-trajet-depart").value = d.pays_depart || "";
                    if ($("risque-trajet-arrivee")) $("risque-trajet-arrivee").value = d.pays_arrivee || "";
                }
            }
            if (d.telephone) {
                const sep = separerIndicatifRisque(d.telephone);
                const selInd = $("risque-indicatif");
                const numEl = $("risque-numero");
                const optionOk = selInd && sep.ind && Array.from(selInd.options).some((o) => o.value === sep.ind);
                if (selInd) selInd.value = optionOk ? sep.ind : "";
                if (numEl) numEl.value = optionOk ? sep.num : d.telephone;
            } else {
                basculerRisqueSkip("numero", true);
            }
            if (d.email) {
                if ($("risque-mail")) $("risque-mail").value = d.email;
            } else {
                basculerRisqueSkip("mail", true);
            }
        }).catch((error) => {
            console.error("Lecture signalement impossible :", error);
            showToast(error?.message || "Signalement introuvable.", "error");
            fermerRisqueModal();
        });
    }

    function fermerRisqueModal() {
        if (!els.risqueModal) return;
        els.risqueModal.hidden = true;
        document.documentElement.classList.remove("cc-modal-open");
        risqueEditionId = null;
        try {
            const url = new URL(window.location.href);
            if (url.searchParams.has("modifierRisque")) {
                url.searchParams.delete("modifierRisque");
                window.history.replaceState({}, "", url.pathname + url.search + url.hash);
            }
        } catch (e) { /* historique indisponible */ }
        els.risqueAdd?.focus({ preventScroll: true });
    }

    function bindRisqueModal() {
        els.risqueAdd?.addEventListener("click", ouvrirRisqueModal);
        els.risqueModal?.addEventListener("click", (event) => {
            if (event.target.closest("[data-risque-close]") || event.target.closest("#risque-modal-close")) {
                fermerRisqueModal();
                return;
            }
            const choix = event.target.closest("[data-risque-choix]");
            if (choix) {
                etapeRisque(choix.getAttribute("data-risque-choix") === "plateforme" ? "plateforme" : "hors");
            }
        });
        els.risqueRetour?.addEventListener("click", () => etapeRisque("choix"));
        els.risqueCompris?.addEventListener("click", fermerRisqueModal);
        $("risque-jsaispas")?.addEventListener("click", () => {
            const nat = $("risque-nationalite");
            if (nat) {
                nat.value = "";
                nat.classList.remove("is-invalid");
            }
            modeRisquePays("trajet");
            $("risque-trajet-depart")?.focus();
        });
        // Boutons « Je ne sais pas » : rendent leur champ facultatif (bascule).
        $("risque-trajet-jsaispas")?.addEventListener("click", () => basculerRisqueSkip("trajet", !risqueSkip.trajet));
        $("risque-numero-jsaispas")?.addEventListener("click", () => basculerRisqueSkip("numero", !risqueSkip.numero));
        $("risque-mail-jsaispas")?.addEventListener("click", () => basculerRisqueSkip("mail", !risqueSkip.mail));
        els.risqueEnvoyer?.addEventListener("click", () => {
            // Validation : tous les champs obligatoires sauf « Je ne sais pas » clique,
            // puis envoi en base (source client, statut en_attente).
            if (!validerRisqueForm()) return;
            envoyerRisque();
        });
        $("risque-indicatif")?.addEventListener("change", (event) => event.target.classList.remove("is-invalid"));
        ["risque-nom", "risque-cause", "risque-nationalite", "risque-trajet-depart",
         "risque-trajet-arrivee", "risque-numero", "risque-mail"].forEach((id) => {
            const el = $(id);
            if (el) el.addEventListener("input", () => el.classList.remove("is-invalid"));
        });
        document.addEventListener("keydown", (event) => {
            if (event.key !== "Escape") return;
            if (els.risqueModal && !els.risqueModal.hidden) {
                event.preventDefault();
                fermerRisqueModal();
            }
        });
    }

    function updateCounterAndTitle(filteredCount) {
        syncHeadline();
        setCounterCount(filteredCount);
    }

    function updateLoadMore(displayed, total) {
        if (!els.loadMore) return;
        const more = displayed < total;
        els.loadMore.hidden = !more;
        els.loadMore.disabled = state.loading.offers;
        els.loadMore.textContent = `${displayed} offres affichées sur ${total} — Afficher plus`;
        if (els.loadMoreStatus) els.loadMoreStatus.hidden = more;
    }

    // ─────────────────────────────────────────────────────────────
    // Sections
    // ─────────────────────────────────────────────────────────────
    function sectionFromTab(tab) {
        return tab === "cargo" ? "cargo" : tab === "demand" ? "demand" : "traveler";
    }

    function setSection(section, { focus = false } = {}) {
        if (!SECTION_META[section]) return;
        if (section === "risque") {
            if (state.section !== "risque") state.previousSection = state.section;
        } else {
            state.previousSection = section;
        }
        state.section = section;
        if (section !== "demand" && section !== "risque") state.subSection = section;
        syncSectionUi();
        renderActiveChips();

        if (section === "risque") {
            renderRisque();
        } else if (section === "demand") {
            if (!state.demandsLoaded && !state.loading.demands) loadDemands();
            else renderDemands();
        } else {
            state.visibleOffers = state.offersPageSize;
            if (!state.offersLoaded && !state.loading.offers) loadOffers();
            else renderOffers();
        }
        if (focus) {
            const target = section === "demand" ? els.desktopTabs[2]
                : section === "cargo" ? els.desktopTabs[1]
                : section === "traveler" ? els.desktopTabs[0] : null;
            target?.focus();
        }
    }

    function syncSectionUi() {
        const section = state.section;
        const activeTab = section === "demand" ? "demand" : section === "cargo" ? "cargo" : section === "traveler" ? "traveler" : "";
        const tabIds = ["traveler", "cargo", "demand"];
        els.desktopTabs.forEach((tab, index) => {
            if (!tab) return;
            const selected = tabIds[index] === activeTab;
            tab.setAttribute("aria-selected", selected ? "true" : "false");
            tab.tabIndex = selected ? 0 : -1;
        });
        els.mobileTabs.forEach((tab, index) => {
            if (!tab) return;
            const selected = section === "risque" ? false : index === (section === "demand" ? 1 : 0);
            tab.setAttribute("aria-selected", selected ? "true" : "false");
            tab.tabIndex = selected ? 0 : -1;
        });

        // Sous-switch : famille Offres seulement
        if (els.subSwitch) {
            els.subSwitch.hidden = section === "demand" || section === "risque";
            els.subSwitch.querySelectorAll('input[name="offer-sub"]').forEach((input) => {
                input.checked = input.value === (section === "demand" ? state.subSection : section);
            });
        }

        // Barre de recherche : variante demandes (masquee dans la section risque)
        if (els.searchPanel) {
            els.searchPanel.classList.toggle("cc-search-panel--demand", section === "demand");
            els.searchPanel.hidden = section === "risque";
        }
        if (els.risqueFilterPanel) els.risqueFilterPanel.hidden = section !== "risque";
        if (els.risqueFilterTrigger) els.risqueFilterTrigger.hidden = section !== "risque";
        if (section !== "risque" && els.risqueFilterSheet && !els.risqueFilterSheet.hidden) {
            closeRisqueFilterSheet({ restoreFocus: false });
        }
        if (els.searchWeightField) els.searchWeightField.hidden = section === "demand";
        if (els.searchCapacityField) els.searchCapacityField.hidden = section !== "demand";
        if (els.searchOptions) els.searchOptions.hidden = section === "demand";
        if (els.demandCreate) els.demandCreate.hidden = section !== "demand";
        if (els.demandCreateMobile) els.demandCreateMobile.hidden = section !== "demand";
        // 18/12/2026 — dans la section « Personnes a risque » on ne voit ni le
        // switch de section ni le selecteur de devise (demande Yoyo) : le retour
        // passe par la fleche. La regle [hidden] de results-refonte les masque.
        if (els.switchDesktop) els.switchDesktop.hidden = section === "risque";
        if (els.switchMobile) els.switchMobile.hidden = section === "risque";
        if (els.currencyWrap) els.currencyWrap.hidden = section === "risque";
        if (els.floating) els.floating.hidden = section === "risque";
        if (els.risqueBack) els.risqueBack.hidden = section !== "risque";
        if (els.risqueAdd) els.risqueAdd.hidden = section !== "risque";
        if (els.resultsPanel) {
            const label = section === "risque" ? "results-headline"
                : isMobile()
                ? (section === "demand" ? "mobile-tab-demand" : "mobile-tab-traveler")
                : (section === "demand" ? "tab-demand" : section === "cargo" ? "tab-cargo" : "tab-traveler");
            els.resultsPanel.setAttribute("aria-labelledby", label);
        }
        syncHeadline();
        syncSearchFields();
        syncSheetVariant();
    }

    function syncSheetVariant() {
        const demand = state.section === "demand";
        if (els.mfWeightField) els.mfWeightField.hidden = demand;
        if (els.mfWeightRangeWrap) els.mfWeightRangeWrap.hidden = demand;
        if (els.mfCapacityField) els.mfCapacityField.hidden = !demand;
        if (els.mfConfidence) els.mfConfidence.hidden = demand;
        if (els.mfUrgentSection) els.mfUrgentSection.hidden = demand;
        if (els.mfSortSection) els.mfSortSection.hidden = demand;
    }

    function reloadActive() {
        // Une recherche explicite relit la source : une demande créée depuis le
        // chargement initial doit apparaître (CA-18), comme une offre publiée.
        if (state.section === "demand") return loadDemands();
        return loadOffers();
    }

    function clearFilters({ keepSort = true } = {}) {
        const sort = keepSort ? state.filters.sort : "date";
        state.filters = {
            origin: "",
            destination: "",
            date: "",
            minKg: null,
            verified: false,
            urgent: false,
            sort,
            demandCapacity: null
        };
        syncSearchFields();
        syncPills();
        renderActiveChips();
        return reloadActive();
    }

    function updateFilter(key, value) {
        state.filters[key] = value;
        syncSearchFields();
        renderActiveChips();
    }

    function removeFilter(key) {
        if (key === "sort") state.filters.sort = "date";
        else if (key === "minKg") state.filters.minKg = null;
        else if (key === "demandCapacity") state.filters.demandCapacity = null;
        else if (key === "verified" || key === "urgent") state.filters[key] = false;
        else state.filters[key] = "";
        syncSearchFields();
        renderActiveChips();
        return reloadActive();
    }

    // ─────────────────────────────────────────────────────────────
    // Changement de section (onglets desktop / mobile / sous-switch)
    // ─────────────────────────────────────────────────────────────
    function bindSectionControls() {
        els.desktopTabs.forEach((tab, index) => {
            if (!tab) return;
            tab.addEventListener("click", () => setSection(sectionFromTab(["traveler", "cargo", "demand"][index]), { focus: false }));
            tab.addEventListener("keydown", (event) => {
                const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
                if (!keys.includes(event.key)) return;
                event.preventDefault();
                let next = index;
                if (event.key === "ArrowLeft") next = (index - 1 + 3) % 3;
                if (event.key === "ArrowRight") next = (index + 1) % 3;
                if (event.key === "Home") next = 0;
                if (event.key === "End") next = 2;
                const target = els.desktopTabs[next];
                target?.focus();
                setSection(["traveler", "cargo", "demand"][next]);
            });
        });
        els.mobileTabs.forEach((tab, index) => {
            if (!tab) return;
            tab.addEventListener("click", () => {
                if (index === 1) setSection("demand");
                else setSection(state.subSection);
            });
            tab.addEventListener("keydown", (event) => {
                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                event.preventDefault();
                const next = event.key === "ArrowLeft" || event.key === "Home" ? 0 : 1;
                els.mobileTabs[next]?.focus();
                setSection(next === 1 ? "demand" : state.subSection);
            });
        });
        els.subSwitch?.querySelectorAll('input[name="offer-sub"]').forEach((input) => {
            input.addEventListener("change", () => {
                if (!input.checked) return;
                state.subSection = input.value === "cargo" ? "cargo" : "traveler";
                if (state.section !== "demand") setSection(state.subSection);
            });
        });
        els.risqueBack?.addEventListener("click", () => {
            setSection(state.previousSection || state.subSection || "traveler");
        });
    }

    // ─────────────────────────────────────────────────────────────
    // Recherche, pastilles, tri, chips
    // ─────────────────────────────────────────────────────────────
    function bindSearchControls() {
        els.searchForm?.addEventListener("submit", (event) => {
            event.preventDefault();
            if (!validateActiveSearchNumber()) {
                (state.section === "demand" ? els.searchCapacity : els.searchWeight)?.focus();
                return;
            }
            readSearchFields();
            renderActiveChips();
            reloadActive();
        });
        els.searchClear?.addEventListener("click", () => clearFilters());
        els.clearAllFilters?.addEventListener("click", () => clearFilters());
        [els.searchWeight, els.searchCapacity].forEach((input) => {
            if (!input) return;
            input.addEventListener("input", () => {
                const errorEl = input === els.searchWeight ? els.searchWeightError : els.searchCapacityError;
                validateKgField(input, errorEl);
            });
        });
        els.offlineRetry?.addEventListener("click", () => {
            if (navigator.onLine === false) {
                showToast("Toujours hors ligne. Vérifiez votre connexion.", "error");
                return;
            }
            reloadActive();
        });

        els.pillVerified?.addEventListener("click", () => {
            readSearchFields();
            state.filters.verified = !state.filters.verified;
            syncPills();
            renderActiveChips();
            reloadActive();
        });
        els.pillUrgent?.addEventListener("click", () => {
            readSearchFields();
            state.filters.urgent = !state.filters.urgent;
            syncPills();
            renderActiveChips();
            reloadActive();
        });
        els.pillWeight?.addEventListener("click", () => {
            readSearchFields();
            const active = state.filters.minKg !== null && state.filters.minKg >= 10;
            state.filters.minKg = active ? null : 10;
            syncSearchFields();
            renderActiveChips();
            reloadActive();
        });
        els.sortSelect?.addEventListener("change", () => {
            readSearchFields();
            state.filters.sort = els.sortSelect.value === "price" ? "price" : "date";
            renderActiveChips();
            if (state.section === "demand") renderDemands();
            else {
                state.visibleOffers = state.offersPageSize;
                renderOffers();
            }
        });

        els.activeChips?.addEventListener("click", (event) => {
            const button = event.target.closest("[data-remove-filter]");
            if (!button) return;
            removeFilter(button.getAttribute("data-remove-filter"));
        });

        els.list?.addEventListener("click", handleListClick);
        els.list?.addEventListener("submit", (event) => {
            const form = event.target.closest?.("[data-risque-comment-form]");
            if (!form) return;
            event.preventDefault();
            envoyerCommentaireRisque(form);
        });
        els.loadMore?.addEventListener("click", () => {
            if (!els.loadMore || els.loadMore.disabled) return;
            state.visibleOffers += state.offersPageSize;
            renderOffers();
        });
    }

    function handleListClick(event) {
        const risqueTrigger = event.target.closest("[data-open-risque]");
        if (risqueTrigger) {
            setSection("risque");
            return;
        }
        // 19/12/2026 — interactions de la carte publique personne a risque.
        const risqueToggle = event.target.closest("[data-risque-toggle]");
        if (risqueToggle) { basculerRisqueCard(risqueToggle); return; }
        const risqueLike = event.target.closest("[data-risque-like]");
        if (risqueLike) { basculerLikeRisque(risqueLike); return; }
        const risqueComment = event.target.closest("[data-risque-comment]");
        if (risqueComment) {
            const card = risqueComment.closest(".cc-risque-card");
            const head = card?.querySelector("[data-risque-toggle]");
            if (head && head.getAttribute("aria-expanded") !== "true") basculerRisqueCard(head, true);
            card?.querySelector(".cc-risque-comment-input")?.focus();
            return;
        }
        const commentLike = event.target.closest("[data-risque-comment-like]");
        if (commentLike) { basculerLikeCommentaireRisque(commentLike); return; }
        const action = event.target.closest("[data-action]");
        if (action) {
            const name = action.getAttribute("data-action");
            if (name === "create-demand") openDemandModal();
            if (name === "clear-filters") clearFilters();
            if (name === "retry") reloadActive();
            return;
        }

        // Dépliant « Voir tous les colis » des cartes de demande (colis 2, 3...).
        const demandeToggle = event.target.closest("[data-demand-expand]");
        if (demandeToggle) {
            const grille = demandeToggle.closest(".cc3-special-grid");
            const ouvert = grille ? grille.classList.toggle("expanded") : false;
            demandeToggle.setAttribute("aria-expanded", ouvert ? "true" : "false");
            demandeToggle.classList.toggle("is-expanded", ouvert);
            const libelle = demandeToggle.querySelector(".cc3-toggle-label");
            if (libelle && libelle.dataset.label === undefined) libelle.dataset.label = libelle.textContent;
            if (libelle) libelle.textContent = ouvert ? "Voir moins" : (libelle.dataset.label || "Voir tous");
            return;
        }

        const accordion = event.target.closest("[data-cc-expand]");
        if (accordion) {
            const body = accordion.parentElement?.querySelector(".cc-accordion-body");
            const open = accordion.getAttribute("aria-expanded") === "true";
            accordion.setAttribute("aria-expanded", open ? "false" : "true");
            accordion.classList.toggle("is-open", !open);
            if (body) body.hidden = open;
            return;
        }

        const more = event.target.closest("[data-demand-more]");
        if (more) {
            const body = more.closest(".cc-demand-body");
            const lines = body?.querySelector(".cc-demand-lines");
            const open = more.getAttribute("aria-expanded") === "true";
            more.setAttribute("aria-expanded", open ? "false" : "true");
            lines?.classList.toggle("is-expanded", !open);
            more.textContent = open ? `Voir plus (${more.dataset.count || ""})` : "Voir moins";
            return;
        }

        const edit = event.target.closest("[data-edit-own-offer], [data-edit-own-demand]");
        if (edit) {
            const demandId = edit.getAttribute("data-edit-own-demand");
            const offerId = edit.getAttribute("data-edit-own-offer");
            if (demandId) openDemandeEditor(demandId);
            else if (offerId) window.location.href = `post_trip.html?editOffer=${encodeURIComponent(offerId)}`;
            return;
        }

        const removeDemand = event.target.closest("[data-delete-own-demand]");
        if (removeDemand) {
            deleteDemand(removeDemand.getAttribute("data-delete-own-demand"));
            return;
        }
        const removeOffer = event.target.closest("[data-delete-own-offer]");
        if (removeOffer) {
            deleteOffer(removeOffer.getAttribute("data-delete-own-offer"));
            return;
        }

        const contactDemand = event.target.closest("[data-contact-request]");
        if (contactDemand) {
            startDemandContact(contactDemand.getAttribute("data-contact-request"));
            return;
        }
        const contactOffer = event.target.closest("[data-reserve-offer]");
        if (contactOffer) {
            startReservation(contactOffer.getAttribute("data-reserve-offer"));
        }
    }

    // ─────────────────────────────────────────────────────────────
    // Contact, suppression
    // ─────────────────────────────────────────────────────────────
    async function startReservation(offerId) {
        const id = String(offerId || "").trim();
        if (!id) return;
        const target = `chat.html?offerId=${encodeURIComponent(id)}`;
        if (!CC.requireAuth(target)) return;
        const user = CC.state?.user;
        if (user && !user.profile_type) {
            try {
                const response = await CC.api("/users/me/profile", {
                    method: "PATCH",
                    body: { profileType: "client" }
                });
                if (response?.success) CC.state.user.profile_type = "client";
            } catch (error) {
                console.warn("Profil client non mis à jour :", error);
            }
        }
        window.location.href = target;
    }

    // ─────────────────────────────────────────────────────────────
    // TRAJETS PHARES — à lire avant de modifier cette partie
    //
    // Le corridor d'une demande contactée est enregistré dans la table
    // `route_preferences` pour le rôle choisi. Cette table alimente les
    // notifications : quand un voyageur publie une offre sur un corridor, les
    // clients qui ont ce trajet phare reçoivent une alerte (et inversement pour
    // les demandes). Un seul corridor par (utilisateur, rôle) : jamais de doublon.
    //
    // RÈGLES À NE PAS CASSER
    //  * Pas de filtre de budget : les clients donnent un prix global, pas un
    //    prix au kilo (décision de Yoyo, 29/11/2026). Le rapprochement se fait
    //    sur le corridor uniquement.
    //  * Le changement de statut passe OBLIGATOIREMENT par /users/me/profile
    //    (hiérarchie client < traveler < cargo, garde de non-régression côté
    //    adaptateur). Ne pas écrire profiles.profile_type directement : cela
    //    créerait un second système de statut.
    //  * Un échec de mise à jour du statut ne doit JAMAIS bloquer le contact.
    //  * Les erreurs d'enregistrement du trajet sont volontairement silencieuses
    //    (console.warn) : le contact reste prioritaire.
    // ─────────────────────────────────────────────────────────────
    async function codePays(libelle) {
        const brut = String(libelle || "").trim();
        if (!brut) return null;
        if (/^[A-Za-z]{2}$/.test(brut)) return brut.toUpperCase();
        try {
            const { data } = await window.ccSupabase.rpc("cc_pays", { libelle: brut });
            return (typeof data === "string" && data.length === 2) ? data.toUpperCase() : null;
        } catch (error) {
            console.warn("cc_pays indisponible :", error);
            return null;
        }
    }

    async function enregistrerTrajetPhare(demand, role) {
        try {
            if (!window.ccSupabase || !demand || !role) return;
            const userId = currentUserId();
            if (!userId) return;
            const [origine, destination] = await Promise.all([
                codePays(demand.origin),
                codePays(demand.destination)
            ]);
            if (!origine || !destination || origine === destination) return;
            const { error } = await window.ccSupabase.from("route_preferences").upsert({
                user_id: userId,
                role: role,
                origin_country_code: origine,
                destination_country_code: destination,
                origin_city: demand.origin_city || null,
                destination_city: demand.destination_city || null,
                source: "contact"
            }, { onConflict: "user_id,role,origin_country_code,destination_country_code" });
            if (error) console.warn("Trajet phare non enregistré :", error.message);
        } catch (error) {
            console.warn("Trajet phare : erreur ignorée", error);
        }
    }

    function demanderRoleContact() {
        return new Promise((resolve) => {
            const voile = document.createElement("div");
            voile.setAttribute("role", "dialog");
            voile.setAttribute("aria-modal", "true");
            voile.setAttribute("aria-label", "Sous quel statut voulez-vous contacter ce client ?");
            voile.style.cssText = "position:fixed;inset:0;background:rgba(6,10,16,.72);display:flex;align-items:center;justify-content:center;z-index:9999;padding:20px;";
            const carte = document.createElement("div");
            carte.style.cssText = "background:var(--cc-surface,#111a26);color:var(--cc-text,#eaf2fb);border-radius:16px;padding:22px;max-width:420px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.5);";
            carte.innerHTML = [
                '<h2 style="margin:0 0 8px;font-size:1.05rem;">Vous contactez ce client</h2>',
                '<p style="margin:0 0 16px;line-height:1.45;opacity:.85;font-size:.95rem;">',
                "Sous quel statut voulez-vous le contacter ? Votre statut sera mis à jour une seule fois, avec le système habituel.",
                "</p>",
                '<div style="display:flex;flex-direction:column;gap:10px;">',
                '<button type="button" class="cc-btn cc-btn-primary" data-role="voyageur">En tant que voyageur</button>',
                '<button type="button" class="cc-btn cc-btn-primary" data-role="cargo">En tant que cargo</button>',
                '<button type="button" class="cc-btn" data-role="client">En tant que client</button>',
                '<button type="button" class="cc-btn" data-role="">Annuler</button>',
                "</div>"
            ].join("");
            const fermer = (valeur) => {
                document.removeEventListener("keydown", surEchap);
                voile.remove();
                resolve(valeur);
            };
            const surEchap = (e) => { if (e.key === "Escape") fermer(""); };
            carte.addEventListener("click", (e) => {
                const bouton = e.target.closest("button[data-role]");
                if (!bouton) return;
                fermer(bouton.getAttribute("data-role") || "");
            });
            voile.addEventListener("click", (e) => { if (e.target === voile) fermer(""); });
            document.addEventListener("keydown", surEchap);
            voile.appendChild(carte);
            document.body.appendChild(voile);
            carte.querySelector("button[data-role]")?.focus();
        });
    }

    async function startDemandContact(requestId) {
        const id = String(requestId || "").trim();
        if (!id) return;
        const demand = state.demands.find((item) => String(item.id) === id);
        if (demand && currentUserId() && String(demand.user_id) === String(currentUserId())) return;
        const target = `chat.html?requestId=${encodeURIComponent(id)}`;
        if (!CC.requireAuth(target)) return;

        const typeActuel = String(CC.state?.user?.profile_type || "").toLowerCase();
        if (typeActuel && typeActuel !== "client") {
            await enregistrerTrajetPhare(demand, typeActuel === "cargo" ? "cargo" : "voyageur");
            window.location.href = target;
            return;
        }

        const choix = await demanderRoleContact();
        if (!choix) return;

        if (choix !== "client") {
            try {
                const reponse = await CC.api("/users/me/profile", {
                    method: "PATCH",
                    body: { profileType: choix }
                });
                if (reponse?.success && CC.state?.user) CC.state.user.profile_type = choix;
            } catch (error) {
                // Le contact ne doit jamais être bloqué par un échec de statut.
                console.warn("Statut non mis à jour :", error);
            }
        }
        await enregistrerTrajetPhare(demand, choix);
        window.location.href = target;
    }

    function maybeSessionExpired(error) {
        const message = String(error?.message || error || "");
        if (!/jwt|session|token|auth|401/i.test(message)) return false;
        openConfirm({
            title: "Votre session a expiré.",
            text: "Reconnectez-vous pour continuer.",
            okLabel: "Se reconnecter",
            danger: false
        }).then((ok) => {
            if (!ok) return;
            const next = encodeURIComponent(`${location.pathname}${location.search}`);
            window.location.href = `auth.html?next=${next}`;
        });
        return true;
    }

    function openConfirm({ title, text, okLabel = "Supprimer", danger = true }) {
        if (!els.confirm || !els.confirmTitle || !els.confirmText) return Promise.resolve(false);
        state.lastFocus = document.activeElement;
        els.confirmTitle.textContent = title;
        els.confirmText.textContent = text;
        els.confirmOk.textContent = okLabel;
        els.confirmOk.classList.toggle("cc-btn-danger", danger);
        els.confirmOk.classList.toggle("cc-btn-primary", !danger);
        els.confirm.hidden = false;
        els.confirmCancel?.focus();
        return new Promise((resolve) => { state.confirmResolve = resolve; });
    }

    function settleConfirm(value) {
        if (!els.confirm || els.confirm.hidden) return;
        els.confirm.hidden = true;
        const resolve = state.confirmResolve;
        state.confirmResolve = null;
        if (typeof resolve === "function") resolve(value);
        if (state.lastFocus && typeof state.lastFocus.focus === "function") state.lastFocus.focus();
    }

    async function deleteDemand(demandId) {
        const id = String(demandId || "").trim();
        if (!id) return;
        const ok = await openConfirm({
            title: "Supprimer cette demande ?",
            text: "Cette action est définitive. Les conversations liées seront supprimées.",
            okLabel: "Supprimer"
        });
        if (!ok) return;
        if (!window.ccSupabase) {
            showToast("Suppression indisponible : mode dégradé sans base de données.", "error");
            return;
        }
        const userId = currentUserId();
        if (!userId) {
            showToast("Vous devez être connecté pour supprimer votre demande.", "error");
            return;
        }
        try {
            const { data, error } = await window.ccSupabase
                .from("parcel_requests")
                .delete()
                .eq("id", id)
                .eq("user_id", userId)
                .select("id");
            if (error) throw error;
            if (!data || !data.length) {
                throw new Error("Suppression refusée par la base (aucune ligne supprimée). Droits manquants : politique RLS DELETE sur parcel_requests.");
            }
            state.demands = state.demands.filter((demand) => String(demand.id) !== id);
            renderDemands();
            showToast("Demande supprimée.");
        } catch (error) {
            console.error("Erreur suppression demande :", error);
            if (!maybeSessionExpired(error)) showToast(error?.message || "Suppression impossible.", "error");
        }
    }

    async function deleteOffer(offerId) {
        const id = String(offerId || "").trim();
        if (!id) return;
        const ok = await openConfirm({
            title: "Supprimer ce trajet ?",
            text: "Cette action est définitive. Les conversations liées seront supprimées.",
            okLabel: "Supprimer"
        });
        if (!ok) return;
        if (!window.ccSupabase) {
            showToast("Suppression indisponible : mode dégradé sans base de données.", "error");
            return;
        }
        try {
            const { data: deleted, error: deleteError } = await window.ccSupabase.rpc("cc_delete_own_offer", { p_offer_id: Number(id) });
            if (deleteError) throw deleteError;
            let done = deleted || 0;
            if (!done) {
                const { data: archived, error: archiveError } = await window.ccSupabase.rpc("cc_archive_own_offer", { p_offer_id: Number(id) });
                if (archiveError) throw archiveError;
                done = archived || 0;
            }
            if (!done) {
                throw new Error("Suppression refusée par la base (aucune ligne supprimée) : ce trajet n'a pas été trouvé, ou il ne vous appartient pas.");
            }
            // Nettoyage des données liées (au mieux, ne bloque jamais la suppression).
            try {
                const { data: reservations } = await window.ccSupabase.from("reservations").select("id").eq("offer_id", id);
                if (reservations && reservations.length) {
                    const reservationIds = reservations.map((row) => row.id);
                    const { data: threads } = await window.ccSupabase.from("chat_threads").select("id").in("reservation_id", reservationIds);
                    const threadIds = (threads || []).map((row) => row.id);
                    if (threadIds.length) {
                        await window.ccSupabase.from("chat_messages").delete().in("thread_id", threadIds);
                        await window.ccSupabase.from("chat_threads").delete().in("id", threadIds);
                    }
                    await window.ccSupabase.from("reservations").delete().in("id", reservationIds);
                }
                const { data: directThreads } = await window.ccSupabase.from("chat_threads").select("id").eq("offer_id", id);
                if (directThreads && directThreads.length) {
                    const threadIds = directThreads.map((row) => row.id);
                    await window.ccSupabase.from("chat_messages").delete().in("thread_id", threadIds);
                    await window.ccSupabase.from("chat_threads").delete().in("id", threadIds);
                }
            } catch (cleanupError) {
                console.warn("Nettoyage annexe partiel :", cleanupError);
            }
            state.offers = state.offers.filter((offer) => String(offer.id) !== id);
            renderOffers();
            showToast("Trajet supprimé.");
        } catch (error) {
            console.error("Erreur suppression trajet :", error);
            if (!maybeSessionExpired(error)) showToast(error?.message || "Suppression impossible.", "error");
        }
    }

    // ─────────────────────────────────────────────────────────────
    // Devise
    // ─────────────────────────────────────────────────────────────
    function currencyCodes() {
        const meta = CC.CURRENCY_META || {};
        const codes = Object.keys(meta);
        if (!codes.length) {
            const rates = CC.EXCHANGE_RATES || {};
            return Object.keys(rates).length ? Object.keys(rates) : ["EUR"];
        }
        return codes.sort((a, b) => a.localeCompare(b));
    }

    function currencyOptions(filter = "") {
        const needle = normalize(filter);
        const rates = CC.EXCHANGE_RATES || {};
        const hasRates = Object.keys(rates).length > 1;
        return currencyCodes()
            .filter((code) => {
                if (!needle) return true;
                const name = CC.currencyName?.(code) || "";
                return normalize(code).includes(needle) || normalize(name).includes(needle);
            })
            .map((code) => ({
                code,
                acronym: currencyAcronym(code),
                name: CC.currencyName?.(code) || `Devise ${code}`,
                missingRate: hasRates && !rates[code]
            }));
    }

    function renderCurrencyOptions(filter = "") {
        if (!els.currencyList) return;
        const options = currencyOptions(filter);
        if (!options.length) {
            els.currencyList.innerHTML = '<li class="cc-currency-empty" role="presentation">Aucun résultat</li>';
            return;
        }
        els.currencyList.innerHTML = options.map((option) => `
          <li role="option" id="cc-cur-opt-${esc(option.code)}" class="cc-currency-option${option.code === state.currency ? " is-selected" : ""}"
              data-value="${esc(option.code)}" aria-selected="${option.code === state.currency ? "true" : "false"}" tabindex="-1">
            <span class="cc-currency-option-code">${esc(option.acronym)}</span>
            <span class="cc-currency-option-name">${esc(option.name)}</span>
            ${option.missingRate ? '<span class="cc-warn-badge">Taux indisponible</span>' : ""}
            ${option.code === state.currency ? '<svg class="cc-currency-check" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9"></path></svg>' : ""}
          </li>`).join("");
    }

    function openCurrencyMenu() {
        if (!els.currencyMenu || !els.currencyTrigger) return;
        els.currencyMenu.hidden = false;
        els.currencyTrigger.setAttribute("aria-expanded", "true");
        if (els.currencySearch) {
            els.currencySearch.value = "";
            els.currencySearch.focus();
        }
        renderCurrencyOptions("");
    }

    function closeCurrencyMenu({ focusTrigger = false } = {}) {
        if (!els.currencyMenu) return;
        els.currencyMenu.hidden = true;
        els.currencyTrigger?.setAttribute("aria-expanded", "false");
        if (focusTrigger) els.currencyTrigger?.focus();
    }

    function selectCurrency(code) {
        if (!code) return;
        state.currency = code;
        CC.saveCurrencyChoice?.(code);
        if (els.currencyValue) els.currencyValue.textContent = currencyAcronym(code);
        closeCurrencyMenu({ focusTrigger: true });
        if (state.section === "demand") renderDemands();
        else if (state.section === "risque") renderRisque();
        else renderOffers();
    }

    function bindCurrency() {
        els.currencyTrigger?.addEventListener("click", () => {
            if (els.currencyMenu?.hidden) openCurrencyMenu();
            else closeCurrencyMenu({ focusTrigger: true });
        });
        els.currencyTrigger?.addEventListener("keydown", (event) => {
            if (["Enter", " ", "ArrowDown"].includes(event.key)) {
                event.preventDefault();
                openCurrencyMenu();
            }
            if (event.key === "Escape") closeCurrencyMenu({ focusTrigger: true });
        });
        els.currencySearch?.addEventListener("input", () => renderCurrencyOptions(els.currencySearch.value));
        els.currencySearch?.addEventListener("keydown", (event) => {
            if (event.key === "ArrowDown") {
                event.preventDefault();
                els.currencyList?.querySelector('[role="option"]')?.focus();
            }
            if (event.key === "Escape") {
                event.preventDefault();
                closeCurrencyMenu({ focusTrigger: true });
            }
        });
        els.currencyList?.addEventListener("click", (event) => {
            const option = event.target.closest('[role="option"]');
            if (option) selectCurrency(option.getAttribute("data-value"));
        });
        els.currencyList?.addEventListener("focusin", (event) => {
            const option = event.target.closest('[role="option"]');
            if (!option) return;
            els.currencyList.setAttribute("aria-activedescendant", option.id);
        });
        els.currencyList?.addEventListener("keydown", (event) => {
            const options = Array.from(els.currencyList.querySelectorAll('[role="option"]'));
            const index = options.indexOf(document.activeElement);
            if (event.key === "ArrowDown") {
                event.preventDefault();
                options[Math.min(index + 1, options.length - 1)]?.focus();
            } else if (event.key === "ArrowUp") {
                event.preventDefault();
                if (index <= 0) els.currencySearch?.focus();
                else options[index - 1]?.focus();
            } else if (event.key === "Home") {
                event.preventDefault();
                options[0]?.focus();
            } else if (event.key === "End") {
                event.preventDefault();
                options[options.length - 1]?.focus();
            } else if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                if (index >= 0) selectCurrency(options[index].getAttribute("data-value"));
            } else if (event.key === "Escape") {
                event.preventDefault();
                closeCurrencyMenu({ focusTrigger: true });
            }
        });
        document.addEventListener("click", (event) => {
            if (!event.target.closest("#currency-wrap")) closeCurrencyMenu();
        });
    }

    // ─────────────────────────────────────────────────────────────
    // Feuille de filtres (brouillon)
    // ─────────────────────────────────────────────────────────────
    function openSheet() {
        if (!els.sheet || !els.sheetOverlay) return;
        state.lastFocus = document.activeElement;
        state.sheetDraft = {
            origin: state.filters.origin,
            destination: state.filters.destination,
            date: state.filters.date,
            minKg: state.filters.minKg,
            verified: state.filters.verified,
            urgent: state.filters.urgent,
            sort: state.filters.sort,
            demandCapacity: state.filters.demandCapacity
        };
        state.sheetDirty = false;
        syncSheetFromDraft();
        els.sheetOverlay.hidden = false;
        els.sheet.hidden = false;
        document.documentElement.classList.add("cc-sheet-open");
        setBackgroundInert(true);
        setSheetDraftUi();
        els.sheetClose?.focus();
    }

    function closeSheet({ apply = false, restoreFocus = true } = {}) {
        if (!els.sheet || !els.sheetOverlay) return;
        if (apply && state.sheetDraft) {
            state.filters = { ...state.sheetDraft };
            syncSearchFields();
            renderActiveChips();
        }
        els.sheet.hidden = true;
        els.sheetOverlay.hidden = true;
        document.documentElement.classList.remove("cc-sheet-open");
        setBackgroundInert(false);
        state.sheetDraft = null;
        state.sheetDirty = false;
        if (restoreFocus && state.lastFocus && typeof state.lastFocus.focus === "function") {
            state.lastFocus.focus();
        }
        state.lastFocus = null;
        if (apply) reloadActive();
    }

    function syncSheetFromDraft() {
        const draft = state.sheetDraft;
        if (!draft) return;
        if (els.mfOrigin) els.mfOrigin.value = draft.origin || "";
        if (els.mfDest) els.mfDest.value = draft.destination || "";
        if (els.mfDate) els.mfDate.value = draft.date || "";
        if (els.mfWeight) els.mfWeight.value = draft.minKg ?? "";
        if (els.mfWeightRange) els.mfWeightRange.value = String(Math.min(100, draft.minKg ?? 0));
        if (els.mfCapacity) els.mfCapacity.value = draft.demandCapacity ?? "";
        if (els.mfVerified) els.mfVerified.checked = Boolean(draft.verified);
        if (els.mfUrgent) els.mfUrgent.checked = Boolean(draft.urgent);
        const sort = els.sheet?.querySelector(`input[name="mf-sort"][value="${draft.sort === "price" ? "price" : "date"}"]`);
        if (sort) sort.checked = true;
        validateKgField(els.mfWeight, els.mfWeightError);
        validateKgField(els.mfCapacity, els.mfCapacityError);
        renderSheetChips();
        setSheetDraftUi();
    }

    function readSheetDraft() {
        if (!state.sheetDraft) return;
        state.sheetDraft.origin = els.mfOrigin?.value.trim() || "";
        state.sheetDraft.destination = els.mfDest?.value.trim() || "";
        state.sheetDraft.date = els.mfDate?.value || "";
        if (state.section === "demand") {
            const capacity = Number(els.mfCapacity?.value);
            state.sheetDraft.demandCapacity = els.mfCapacity?.value && Number.isFinite(capacity) && capacity > 0 ? capacity : null;
        } else {
            const kg = Number(els.mfWeight?.value);
            state.sheetDraft.minKg = els.mfWeight?.value && Number.isFinite(kg) && kg > 0 ? kg : null;
        }
        state.sheetDraft.verified = Boolean(els.mfVerified?.checked);
        state.sheetDraft.urgent = Boolean(els.mfUrgent?.checked);
        const sort = els.sheet?.querySelector('input[name="mf-sort"]:checked');
        state.sheetDraft.sort = sort?.value === "price" ? "price" : "date";
    }

    function markSheetDirty() {
        readSheetDraft();
        state.sheetDirty = true;
        renderSheetChips();
        setSheetDraftUi();
    }

    function setSheetDraftUi() {
        if (!els.sheetDraftNote) return;
        els.sheetDraftNote.hidden = !state.sheetDirty;
    }

    function clearSheetDraft() {
        if (!state.sheetDraft) return;
        state.sheetDraft = {
            origin: "",
            destination: "",
            date: "",
            minKg: null,
            verified: false,
            urgent: false,
            sort: "date",
            demandCapacity: null
        };
        state.sheetDirty = true;
        syncSheetFromDraft();
        setSheetDraftUi();
    }

    function setBackgroundInert(inert) {
        if (!("inert" in HTMLElement.prototype)) return;
        [$("results-shell"), $("site-header-root"), $("mobile-bottom-nav-root"), els.floating,
         els.risqueFilterTrigger, els.risqueAdd, els.risqueBack].forEach((element) => {
            if (element) element.inert = Boolean(inert);
        });
    }

    function focusableIn(container) {
        if (!container) return [];
        return Array.from(container.querySelectorAll(
            'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )).filter((element) => !element.hidden && element.offsetParent !== null);
    }

    function trapFocus(event, container) {
        if (event.key !== "Tab") return;
        const focusables = focusableIn(container);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    }

    function bindSheet() {
        els.floating?.addEventListener("click", openSheet);
        els.sheetClose?.addEventListener("click", () => closeSheet());
        els.sheetOverlay?.addEventListener("click", () => closeSheet());
        els.sheet?.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                closeSheet();
                return;
            }
            trapFocus(event, els.sheet);
        });
        document.addEventListener("keydown", (event) => {
            if (event.key !== "Escape") return;
            if (els.sheet && !els.sheet.hidden) {
                event.preventDefault();
                closeSheet();
            }
        });
        ["input", "change"].forEach((type) => {
            els.sheetBody?.addEventListener(type, (event) => {
                if (!event.target.closest("input, select, textarea")) return;
                markSheetDirty();
            });
        });

        els.mfWeight?.addEventListener("input", () => {
            const value = Number(els.mfWeight.value);
            if (els.mfWeightRange) els.mfWeightRange.value = String(Number.isFinite(value) && value > 0 ? Math.min(100, value) : 0);
        });
        els.mfWeightRange?.addEventListener("input", () => {
            const value = Number(els.mfWeightRange.value);
            if (els.mfWeight) els.mfWeight.value = value > 0 ? String(value) : "";
            validateKgField(els.mfWeight, els.mfWeightError);
        });

        els.mfClearAll?.addEventListener("click", clearSheetDraft);
        els.mfApply?.addEventListener("click", () => {
            if (!validateActiveSheetNumber()) {
                (state.section === "demand" ? els.mfCapacity : els.mfWeight)?.focus();
                return;
            }
            readSheetDraft();
            closeSheet({ apply: true, restoreFocus: true });
        });
        [els.mfWeight, els.mfCapacity].forEach((input) => {
            if (!input) return;
            input.addEventListener("input", () => {
                const errorEl = input === els.mfWeight ? els.mfWeightError : els.mfCapacityError;
                validateKgField(input, errorEl);
            });
        });
        els.mfTags?.addEventListener("click", (event) => {
            const button = event.target.closest("[data-remove-draft]");
            if (!button || !state.sheetDraft) return;
            const key = button.getAttribute("data-remove-draft");
            if (key === "sort") state.sheetDraft.sort = "date";
            else if (key === "minKg") state.sheetDraft.minKg = null;
            else if (key === "demandCapacity") state.sheetDraft.demandCapacity = null;
            else if (key === "verified" || key === "urgent") state.sheetDraft[key] = false;
            else state.sheetDraft[key] = "";
            state.sheetDirty = true;
            syncSheetFromDraft();
            setSheetDraftUi();
        });
    }

    // ─────────────────────────────────────────────────────────────
    // Modale de demande de trajet — UNE SEULE implementation
    // Le balisage, les etapes, le choix kilo/quantite, la validation et l'envoi
    // vivent dans demand-modal.js (module partage avec le dashboard).
    // Ici : uniquement les boutons qui l'ouvrent. Ne pas re-implementer.
    // ─────────────────────────────────────────────────────────────
    function demandModalOptions() {
        return {
            onSaved: () => {
                state.demandsLoaded = false;
                if (state.section === "demand") loadDemands();
            }
        };
    }

    function openDemandModal() {
        if (!window.CCDemandModal) {
            console.error("Modale de demande indisponible : demand-modal.js n'est pas charge.");
            return;
        }
        window.CCDemandModal.openCreate(demandModalOptions());
    }

    function openDemandeEditor(demandId) {
        const demand = (state.demands || []).find((item) => String(item.id) === String(demandId));
        if (!demand) return;
        if (!window.CCDemandModal) {
            console.error("Modale de demande indisponible : demand-modal.js n'est pas charge.");
            return;
        }
        window.CCDemandModal.openEdit(demand, demandModalOptions());
    }

    function bindDemandModal() {
        [els.demandCreate, els.demandCreateMobile].forEach((button) => {
            button?.addEventListener("click", openDemandModal);
        });

        els.confirmCancel?.addEventListener("click", () => settleConfirm(false));
        els.confirmOk?.addEventListener("click", () => settleConfirm(true));
        els.confirm?.querySelectorAll("[data-confirm-cancel]").forEach((element) => {
            element.addEventListener("click", () => settleConfirm(false));
        });
        els.confirm?.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                settleConfirm(false);
                return;
            }
            if (event.key === "Tab") trapFocus(event, els.confirm.querySelector(".cc-confirm-card"));
        });
    }

    // ─────────────────────────────────────────────────────────────
    // Thème, réseau, préremplissage URL
    // ─────────────────────────────────────────────────────────────
    function bindCalmMode() {
        // Le bouton est injecté par shared-header.js : on l'attache ici pour que le
        // Mode Calme reste fonctionnel et mémorisé (CA-75).
        let toggle = null;
        const attach = () => {
            toggle = document.getElementById("calm-mode-toggle");
            if (!toggle || toggle.__ccBound) return;
            toggle.__ccBound = true;
            toggle.addEventListener("click", () => {
                const calm = document.body.classList.toggle("is-calm");
                try { localStorage.setItem("calm-mode", calm ? "true" : "false"); } catch (e) { /* stockage indisponible */ }
                toggle.setAttribute("aria-pressed", calm ? "true" : "false");
            });
        };
        attach();
        window.addEventListener("load", attach);
        try {
            if (localStorage.getItem("calm-mode") === "true") document.body.classList.add("is-calm");
        } catch (e) { /* stockage indisponible */ }
    }

    function bindTheme() {
        if (!els.themeToggle) return;
        const updateIcon = () => {
            const light = document.body.classList.contains("light");
            if (!els.themeIcon) return;
            els.themeIcon.innerHTML = light
                ? '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path>'
                : '<path d="M20 14.5A8 8 0 0 1 9.5 4 8.4 8.4 0 1 0 20 14.5z"></path>';
            els.themeToggle.setAttribute("aria-label", light ? "Passer au thème sombre" : "Passer au thème clair");
        };
        updateIcon();
        els.themeToggle.addEventListener("click", () => {
            const light = document.body.classList.toggle("light");
            try { localStorage.setItem("cc-theme", light ? "light" : "dark"); } catch (e) { /* stockage indisponible */ }
            document.documentElement.classList.toggle("cc-theme-light", light);
            updateIcon();
        });
    }

    function bindNetwork() {
        const update = () => {
            if (els.offlineBanner) els.offlineBanner.hidden = navigator.onLine !== false;
            if (els.list) els.list.querySelectorAll(".cc-card").forEach((card) => card.classList.toggle("is-offline", navigator.onLine === false));
            // Une erreur affichée pendant la coupure nomme la cause « hors ligne ».
            if (navigator.onLine === false) {
                if (state.section === "demand" && state.error.demands) renderDemandsError();
                else if (state.section !== "demand" && state.error.offers) renderOffersError();
            }
            renderActiveChips();
            if (!els.counter) return;
            const text = els.counter.textContent || "";
            if (navigator.onLine === false && !text.includes("hors ligne")) {
                els.counter.innerHTML = `${esc(text)} <span class="cc-offline-badge">hors ligne</span>`;
            } else if (navigator.onLine !== false) {
                els.counter.innerHTML = esc(text.replace(/\s*hors ligne\s*$/, ""));
            }
        };
        window.addEventListener("online", update);
        window.addEventListener("offline", update);
        update();
    }

    function applyUrlPrefill() {
        const params = new URLSearchParams(window.location.search);
        const origin = params.get("origin") || "";
        const destination = params.get("destination") || params.get("dest") || "";
        const date = params.get("date") || "";
        const weight = params.get("weight") || params.get("minKg") || "";
        if (origin) state.filters.origin = origin;
        if (destination) state.filters.destination = destination;
        if (date) state.filters.date = date;
        if (weight) {
            const kg = Number(weight);
            if (Number.isFinite(kg) && kg > 0) state.filters.minKg = kg;
        }
        const section = params.get("section");
        if (section === "demand") state.section = "demand";
        if (section === "cargo") { state.section = "cargo"; state.subSection = "cargo"; }
        if (section === "traveler") { state.section = "traveler"; state.subSection = "traveler"; }
        syncSearchFields();
    }

    // ─────────────────────────────────────────────────────────────
    // Démarrage
    // ─────────────────────────────────────────────────────────────
    async function boot() {
        bindSectionControls();
        bindSearchControls();
        bindSheet();
        bindRisqueFilter();
        bindDemandModal();
        bindRisqueModal();
        bindCurrency();
        bindTheme();
        bindCalmMode();
        bindNetwork();

        if (els.floating) els.floating.hidden = true;

        try {
            await CC.init("results");
        } catch (error) {
            console.error("Initialisation impossible :", error);
            showToast("Initialisation impossible. Rechargez la page.", "error");
            return;
        }
        if (!CC.requireAuth()) return;

        state.currency = CC.getUserCurrency?.() || "EUR";
        if (els.currencyValue) els.currencyValue.textContent = currencyAcronym(state.currency);

        const countryOptions = CC.COUNTRY_OPTIONS || [];
        const datalist = $("demand-country-list");
        if (datalist && countryOptions.length) {
            datalist.innerHTML = countryOptions.map((country) => `<option value="${esc(country)}">`).join("");
        }
        // 19/12/2026 — indicatif pays a cote du numero (formulaire personne a risque).
        const selectIndicatif = $("risque-indicatif");
        if (selectIndicatif && selectIndicatif.querySelectorAll("option").length <= 1) {
            const codes = CC.COUNTRY_CALLING_CODES || {};
            const options = ['<option value="">Indicatif</option>'];
            countryOptions.forEach((country) => {
                const code = codes[country];
                if (code) options.push(`<option value="${esc(code)}">${esc(country)} (${esc(code)})</option>`);
            });
            selectIndicatif.innerHTML = options.join("");
        }
        if (CC.setupCountryInput) {
            ["search-origin", "search-dest", "mf-origin", "mf-dest", "demand-origin", "demand-destination",
             "risque-filter-pays", "risque-mf-pays",
             "risque-nationalite", "risque-trajet-depart", "risque-trajet-arrivee"]
                .forEach((id) => {
                    const input = $(id);
                    if (input) CC.setupCountryInput(input);
                });
        }
        if (CC.setupCityAutocomplete) {
            const cityOrigin = $("demand-city-origin");
            const cityDestination = $("demand-city-destination");
            if (cityOrigin && els.demandOrigin) CC.setupCityAutocomplete(cityOrigin, els.demandOrigin);
            if (cityDestination && els.demandDestination) CC.setupCityAutocomplete(cityDestination, els.demandDestination);
        }

        applyUrlPrefill();
        syncSectionUi();

        try { await CC.loadExchangeRates?.(); } catch (error) { /* taux indisponibles : montants d'origine */ }

        if (els.shell) els.shell.hidden = false;
        if (els.floating) els.floating.hidden = false;
        renderActiveChips();
        if (mq.addEventListener) {
            mq.addEventListener("change", () => {
                if (!els.shell || els.shell.hidden) return;
                syncSectionUi();
                if (state.section === "demand") {
                    if (state.demandsLoaded) renderDemands();
                } else if (state.section === "risque") {
                    renderRisque();
                } else if (state.offersLoaded) {
                    renderOffers();
                }
            });
        }

        if (state.section === "demand") await loadDemands();
        else await loadOffers();

        // 19/12/2026 — modification d'une publication depuis le chat support
        const modRisque = new URLSearchParams(window.location.search).get("modifierRisque");
        if (modRisque && /^\d+$/.test(modRisque)) {
            // 19/12/2026 — la modale s'ouvre SUR la section Personnes a risque (plus la section normale).
            setSection("risque");
            window.setTimeout(() => ouvrirRisqueModification(modRisque), 250);
        }
    }

    boot().catch((error) => {
        console.error("results.js : démarrage impossible", error);
        showToast(error?.message || "Initialisation impossible.", "error");
    });
})();
