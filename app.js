// OpenAlt — Dynamic Application Controller (Vanilla ES6+, Zero Dependencies)

(() => {
  "use strict";

  const STORAGE_KEYS = {
    theme: "openalt_theme_v1",
    saved: "openalt_saved_v1",
    customTools: "openalt_custom_tools_v1",
    calcChecked: "openalt_calc_checked_v1"
  };

  const DATA = window.OPENALT_DATA;
  const CATEGORIES = DATA.categories;
  const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

  // Application State
  const state = {
    query: "",
    category: "all",
    webOnly: false,
    selfHostOnly: false,
    featuredOnly: false,
    savedOnly: false,
    licenseFilter: "all",
    platformFilter: "all",
    sortBy: "featured",
    viewMode: "grid",
    savedIds: new Set(loadJSON(STORAGE_KEYS.saved, [])),
    customTools: loadJSON(STORAGE_KEYS.customTools, []),
    calcSelected: new Map(loadJSON(STORAGE_KEYS.calcChecked, []))
  };

  // DOM References
  const $ = (sel) => document.querySelector(sel);
  const el = {
    searchInput: $("#search-input"),
    clearSearchBtn: $("#clear-search-btn"),
    quickChips: $("#quick-search-chips"),
    heroLiveStats: $("#hero-live-stats"),
    kpiTotal: $("#kpi-total"),
    kpiFoss: $("#kpi-foss"),
    kpiWeb: $("#kpi-web"),
    kpiSelfhost: $("#kpi-selfhost"),
    categoryNav: $("#category-nav"),
    sidebar: $("#category-sidebar"),
    sidebarBackdrop: $("#sidebar-backdrop"),
    mobileCatToggle: $("#mobile-cat-toggle"),
    closeSidebarBtn: $("#close-sidebar-btn"),
    toggleWeb: $("#toggle-web"),
    toggleSelfhost: $("#toggle-selfhost"),
    toggleFeatured: $("#toggle-featured"),
    toggleSaved: $("#toggle-saved"),
    filterLicense: $("#filter-license"),
    filterPlatform: $("#filter-platform"),
    sortSelect: $("#sort-select"),
    viewGridBtn: $("#view-grid-btn"),
    viewTableBtn: $("#view-table-btn"),
    activeHeading: $("#active-heading"),
    resultsCount: $("#results-count"),
    resultsContainer: $("#results-container"),
    emptyState: $("#empty-state"),
    resetFiltersBtn: $("#reset-filters-btn"),
    emptyResetBtn: $("#empty-reset-btn"),
    emptyAddBtn: $("#empty-add-btn"),
    shareViewBtn: $("#share-view-btn"),
    savedCountBadge: $("#saved-count-badge"),
    themeToggleBtn: $("#theme-toggle-btn"),
    themeIcon: $("#theme-icon"),
    brandReset: $("#brand-reset"),
    // Dialogs
    detailDialog: $("#detail-dialog"),
    detailCatBadge: $("#detail-cat-badge"),
    detailTitle: $("#detail-title"),
    detailBody: $("#detail-body"),
    calcDialog: $("#calc-dialog"),
    calcPresetsList: $("#calc-presets-list"),
    calcMonthlyTotal: $("#calc-monthly-total"),
    calcYearlyTotal: $("#calc-yearly-total"),
    calcRecCount: $("#calc-rec-count"),
    calcRecommendations: $("#calc-recommendations"),
    calcSaveAllBtn: $("#calc-save-all-btn"),
    stackDialog: $("#stack-dialog"),
    savedStackList: $("#saved-stack-list"),
    addDialog: $("#add-dialog"),
    addForm: $("#add-tool-form"),
    fCategory: $("#f-category"),
    toast: $("#toast")
  };

  // Utilities
  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url) {
    if (!url) return "";
    try {
      const parsed = new URL(url);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") return parsed.href;
    } catch {
      // Invalid URL
    }
    return "";
  }

  let toastTimer;
  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove("show"), 2600);
  }

  function getAllTools() {
    return [...state.customTools, ...DATA.tools];
  }

  // Theme Handling
  function initTheme() {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    const prefersLight = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches;
    const initial = saved || (prefersLight ? "light" : "dark");
    applyTheme(initial, false);
  }

  function applyTheme(theme, persist = true) {
    document.documentElement.setAttribute("data-theme", theme);
    el.themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
    if (persist) localStorage.setItem(STORAGE_KEYS.theme, theme);
  }

  // URL Query Sync (Shareable Dynamic Views)
  function hydrateFromUrl() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("q")) {
      state.query = params.get("q");
      el.searchInput.value = state.query;
    }
    const cat = params.get("cat");
    if (cat && (cat === "all" || CATEGORY_MAP[cat])) state.category = cat;
    if (params.get("web") === "1") state.webOnly = true;
    if (params.get("selfhost") === "1") state.selfHostOnly = true;
    if (params.get("featured") === "1") state.featuredOnly = true;
    if (params.get("license")) state.licenseFilter = params.get("license");
    if (params.get("platform")) state.platformFilter = params.get("platform");
    if (params.get("view") === "table") state.viewMode = "table";
  }

  function syncUrlState() {
    if (window.location.protocol === "file:") return;
    const params = new URLSearchParams();
    if (state.query.trim()) params.set("q", state.query.trim());
    if (state.category !== "all") params.set("cat", state.category);
    if (state.webOnly) params.set("web", "1");
    if (state.selfHostOnly) params.set("selfhost", "1");
    if (state.featuredOnly) params.set("featured", "1");
    if (state.licenseFilter !== "all") params.set("license", state.licenseFilter);
    if (state.platformFilter !== "all") params.set("platform", state.platformFilter);
    if (state.viewMode === "table") params.set("view", "table");
    const qs = params.toString();
    const target = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    try {
      window.history.replaceState(null, "", target);
    } catch {
      // Ignore in restricted contexts
    }
  }

  // Filtering Engine
  function matchesBaseFilters(tool, ignoreCategory = false) {
    if (!ignoreCategory && state.category !== "all" && tool.category !== state.category) {
      return false;
    }
    if (state.webOnly && !tool.webBased) return false;
    if (state.selfHostOnly && !tool.selfHostable) return false;
    if (state.featuredOnly && !tool.featured) return false;
    if (state.savedOnly && !state.savedIds.has(tool.id)) return false;

    if (state.licenseFilter === "Open Source" && tool.licenseType !== "Open Source") return false;
    if (state.licenseFilter === "Free" && tool.licenseType === "Open Source") return false;

    if (state.platformFilter !== "all" && !(tool.platforms || []).includes(state.platformFilter)) {
      return false;
    }

    const q = state.query.trim().toLowerCase();
    if (q) {
      const tokens = q.split(/\s+/).filter(Boolean);
      const catName = CATEGORY_MAP[tool.category]?.name || "";
      const haystack = [
        tool.name,
        ...(tool.replaces || []),
        tool.summary,
        tool.license,
        tool.licenseType,
        catName,
        ...(tool.platforms || []),
        ...(tool.tags || [])
      ].join(" ").toLowerCase();

      return tokens.every((tok) => haystack.includes(tok));
    }

    return true;
  }

  function sortTools(list) {
    const arr = [...list];
    switch (state.sortBy) {
      case "az":
        arr.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case "za":
        arr.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case "category":
        arr.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
        break;
      case "platforms":
        arr.sort((a, b) => (b.platforms?.length || 0) - (a.platforms?.length || 0) || a.name.localeCompare(b.name));
        break;
      case "featured":
      default:
        arr.sort((a, b) => {
          const custDiff = (b.isCustom ? 1 : 0) - (a.isCustom ? 1 : 0);
          if (custDiff !== 0) return custDiff;
          const featDiff = (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
          if (featDiff !== 0) return featDiff;
          return a.name.localeCompare(b.name);
        });
        break;
    }
    return arr;
  }

  // Rendering: KPIs & Quick Search Chips
  function renderStats() {
    const all = getAllTools();
    const fossCount = all.filter((t) => t.licenseType === "Open Source").length;
    const webCount = all.filter((t) => t.webBased).length;
    const selfCount = all.filter((t) => t.selfHostable).length;

    el.kpiTotal.textContent = all.length;
    el.kpiFoss.textContent = fossCount;
    el.kpiWeb.textContent = webCount;
    el.kpiSelfhost.textContent = selfCount;
    el.heroLiveStats.textContent = `${all.length} Verified Alternatives · ${CATEGORIES.length} Categories · ${webCount} Instant Web Apps`;
    el.savedCountBadge.textContent = state.savedIds.size;
  }

  function renderQuickChips() {
    const qLower = state.query.trim().toLowerCase();
    el.quickChips.innerHTML = DATA.quickSearches
      .map((term) => {
        const active = qLower === term.toLowerCase();
        return `<button class="quick-chip${active ? " active" : ""}" type="button" data-quick="${escapeHtml(term)}">${escapeHtml(term)}</button>`;
      })
      .join("");
  }

  // Rendering: Category Navigation with Dynamic Live Counts
  function renderCategories() {
    const all = getAllTools();
    const matchingIgnoringCat = all.filter((t) => matchesBaseFilters(t, true));
    const counts = {};
    for (const t of matchingIgnoringCat) {
      counts[t.category] = (counts[t.category] || 0) + 1;
    }

    const items = [
      { id: "all", icon: "🌐", name: "All Categories", count: matchingIgnoringCat.length },
      ...CATEGORIES.map((c) => ({ ...c, count: counts[c.id] || 0 }))
    ];

    el.categoryNav.innerHTML = items
      .map((item) => {
        const active = state.category === item.id;
        return `
          <button class="cat-btn${active ? " active" : ""}" type="button" data-cat="${escapeHtml(item.id)}" aria-current="${active ? "page" : "false"}">
            <span class="cat-btn-left">
              <span aria-hidden="true">${item.icon}</span>
              <span class="cat-btn-name">${escapeHtml(item.name)}</span>
            </span>
            <span class="cat-count">${item.count}</span>
          </button>`;
      })
      .join("");
  }

  // Rendering: Cards or Comparison Table
  function renderResults() {
    const all = getAllTools();
    const filtered = sortTools(all.filter((t) => matchesBaseFilters(t, false)));

    // Sync controls UI
    el.toggleWeb.setAttribute("aria-pressed", String(state.webOnly));
    el.toggleSelfhost.setAttribute("aria-pressed", String(state.selfHostOnly));
    el.toggleFeatured.setAttribute("aria-pressed", String(state.featuredOnly));
    el.toggleSaved.setAttribute("aria-pressed", String(state.savedOnly));
    el.filterLicense.value = state.licenseFilter;
    el.filterPlatform.value = state.platformFilter;
    el.sortSelect.value = state.sortBy;
    el.clearSearchBtn.classList.toggle("hidden", !state.query);
    el.viewGridBtn.classList.toggle("active", state.viewMode === "grid");
    el.viewGridBtn.setAttribute("aria-pressed", String(state.viewMode === "grid"));
    el.viewTableBtn.classList.toggle("active", state.viewMode === "table");
    el.viewTableBtn.setAttribute("aria-pressed", String(state.viewMode === "table"));

    const hasActiveFilter = Boolean(
      state.query.trim() ||
      state.category !== "all" ||
      state.webOnly ||
      state.selfHostOnly ||
      state.featuredOnly ||
      state.savedOnly ||
      state.licenseFilter !== "all" ||
      state.platformFilter !== "all"
    );
    el.resetFiltersBtn.classList.toggle("hidden", !hasActiveFilter);

    const catObj = CATEGORY_MAP[state.category];
    el.activeHeading.textContent = catObj ? `${catObj.icon} ${catObj.name}` : "All Alternatives";
    el.resultsCount.textContent = `Showing ${filtered.length} of ${all.length} tools${state.query.trim() ? ` matching “${state.query.trim()}”` : ""}`;

    renderCategories();
    renderQuickChips();
    renderStats();
    syncUrlState();

    if (filtered.length === 0) {
      el.resultsContainer.innerHTML = "";
      el.resultsContainer.className = "";
      el.emptyState.classList.remove("hidden");
      return;
    }

    el.emptyState.classList.add("hidden");

    if (state.viewMode === "table") {
      el.resultsContainer.className = "table-wrap";
      el.resultsContainer.innerHTML = renderTableHTML(filtered);
    } else {
      el.resultsContainer.className = "cards-grid";
      el.resultsContainer.innerHTML = filtered.map(renderCardHTML).join("");
    }
  }

  function renderCardHTML(tool) {
    const cat = CATEGORY_MAP[tool.category] || { icon: "📦", name: tool.category };
    const isSaved = state.savedIds.has(tool.id);
    const url = safeUrl(tool.url);
    const repo = safeUrl(tool.repo);

    const replacesHTML = (tool.replaces || [])
      .map((p) => `<button class="paid-pill" type="button" data-quick="${escapeHtml(p)}" title="Find all alternatives to ${escapeHtml(p)}">${escapeHtml(p)}</button>`)
      .join("");

    return `
      <article class="tool-card${tool.featured ? " is-featured" : ""}" data-id="${escapeHtml(tool.id)}">
        <div class="card-top">
          <div class="card-title-wrap">
            <div class="card-cat-row">
              <span class="badge badge-neutral">${cat.icon} ${escapeHtml(cat.name)}</span>
              ${tool.isCustom ? `<span class="badge badge-custom">Custom</span>` : ""}
            </div>
            <h3 class="card-title" data-open-detail="${escapeHtml(tool.id)}" tabindex="0" role="button">${escapeHtml(tool.name)}</h3>
          </div>
          <button class="bookmark-btn${isSaved ? " saved" : ""}" type="button" data-toggle-save="${escapeHtml(tool.id)}" aria-label="${isSaved ? "Remove from saved stack" : "Save to my stack"}" title="${isSaved ? "Saved in My Stack" : "Save to My Stack"}">
            ${isSaved ? "★" : "☆"}
          </button>
        </div>

        <div class="replaces-box">
          <span class="replaces-label">Replaces:</span>
          ${replacesHTML}
        </div>

        <p class="card-summary">${escapeHtml(tool.summary)}</p>

        <div class="badges-row">
          ${tool.licenseType === "Open Source"
            ? `<span class="badge badge-foss">Open Source · ${escapeHtml(tool.license || "FOSS")}</span>`
            : `<span class="badge badge-free">${escapeHtml(tool.license || tool.licenseType)}</span>`}
          ${tool.webBased ? `<span class="badge badge-web">⚡ Web App</span>` : ""}
          ${tool.selfHostable ? `<span class="badge badge-selfhost">🐳 Self-Hostable</span>` : ""}
        </div>

        <div class="card-footer">
          <span class="platforms-mini" title="${escapeHtml((tool.platforms || []).join(", "))}">${escapeHtml((tool.platforms || []).join(" · "))}</span>
          <div class="card-links">
            ${repo ? `<a class="link-btn" href="${escapeHtml(repo)}" target="_blank" rel="noopener noreferrer">Source ↗</a>` : ""}
            ${url ? `<a class="link-btn primary" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Visit ↗</a>` : ""}
          </div>
        </div>
      </article>
    `;
  }

  function renderTableHTML(tools) {
    const rows = tools.map((tool) => {
      const cat = CATEGORY_MAP[tool.category] || { icon: "📦", name: tool.category };
      const isSaved = state.savedIds.has(tool.id);
      const url = safeUrl(tool.url);
      const repo = safeUrl(tool.repo);
      return `
        <tr>
          <td>
            <div class="table-tool-name" data-open-detail="${escapeHtml(tool.id)}">${escapeHtml(tool.name)}</div>
            <div class="table-sub">${escapeHtml(tool.summary)}</div>
          </td>
          <td>
            <div style="display:flex;flex-wrap:wrap;gap:4px;">
              ${(tool.replaces || []).map((p) => `<button class="paid-pill" type="button" data-quick="${escapeHtml(p)}">${escapeHtml(p)}</button>`).join("")}
            </div>
          </td>
          <td><span class="badge badge-neutral">${cat.icon} ${escapeHtml(cat.name)}</span></td>
          <td>
            <div style="display:flex;flex-wrap:wrap;gap:4px;">
              ${tool.licenseType === "Open Source"
                ? `<span class="badge badge-foss">FOSS</span>`
                : `<span class="badge badge-free">${escapeHtml(tool.licenseType)}</span>`}
              ${tool.webBased ? `<span class="badge badge-web">Web</span>` : ""}
              ${tool.selfHostable ? `<span class="badge badge-selfhost">Self-Host</span>` : ""}
            </div>
          </td>
          <td style="font-family:var(--font-mono);font-size:0.75rem;color:var(--text-secondary);">${escapeHtml((tool.platforms || []).join(", "))}</td>
          <td>
            <div class="card-links">
              <button class="bookmark-btn${isSaved ? " saved" : ""}" type="button" data-toggle-save="${escapeHtml(tool.id)}" aria-label="Toggle save">${isSaved ? "★" : "☆"}</button>
              ${url ? `<a class="link-btn primary" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Visit ↗</a>` : ""}
              ${repo ? `<a class="link-btn" href="${escapeHtml(repo)}" target="_blank" rel="noopener noreferrer">Code</a>` : ""}
            </div>
          </td>
        </tr>
      `;
    }).join("");

    return `
      <table class="compare-table">
        <thead>
          <tr>
            <th>Free Alternative</th>
            <th>Replaces Paid Software</th>
            <th>Category</th>
            <th>Model &amp; Type</th>
            <th>Platforms</th>
            <th>Links</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }

  // Detail Modal
  function openDetailModal(toolId) {
    const all = getAllTools();
    const tool = all.find((t) => t.id === toolId);
    if (!tool) return;

    const cat = CATEGORY_MAP[tool.category] || { icon: "📦", name: tool.category };
    const isSaved = state.savedIds.has(tool.id);
    const url = safeUrl(tool.url);
    const repo = safeUrl(tool.repo);
    const similar = all
      .filter((t) => t.category === tool.category && t.id !== tool.id)
      .slice(0, 6);

    el.detailCatBadge.textContent = `${cat.icon} ${cat.name}`;
    el.detailTitle.textContent = tool.name;

    el.detailBody.innerHTML = `
      <p style="margin-top:0;font-size:0.96rem;color:var(--text-secondary);">${escapeHtml(tool.summary)}</p>

      <div class="detail-cta-row">
        ${url ? `<a class="btn btn-primary" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Open Official Website ↗</a>` : ""}
        ${repo ? `<a class="btn btn-ghost" href="${escapeHtml(repo)}" target="_blank" rel="noopener noreferrer">View Source Code ↗</a>` : ""}
        <button class="btn btn-accent-subtle" type="button" data-toggle-save="${escapeHtml(tool.id)}" id="detail-save-btn">
          ${isSaved ? "★ Saved in My Stack" : "☆ Save to My Stack"}
        </button>
        ${tool.isCustom ? `<button class="btn btn-danger-ghost" type="button" data-delete-custom="${escapeHtml(tool.id)}">🗑 Delete Custom Tool</button>` : ""}
      </div>

      <div class="detail-section">
        <h4>Paid Software Replaced</h4>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${(tool.replaces || []).map((p) => `<button class="paid-pill" type="button" data-quick="${escapeHtml(p)}" data-close-after>${escapeHtml(p)}</button>`).join("")}
        </div>
      </div>

      <div class="detail-section">
        <h4>License, Hosting &amp; Platforms</h4>
        <div class="badges-row">
          <span class="badge ${tool.licenseType === "Open Source" ? "badge-foss" : "badge-free"}">${escapeHtml(tool.licenseType)} (${escapeHtml(tool.license || "Free")})</span>
          ${tool.webBased ? `<span class="badge badge-web">⚡ Runs in Web Browser</span>` : ""}
          ${tool.selfHostable ? `<span class="badge badge-selfhost">🐳 Self-Hostable</span>` : ""}
          ${(tool.platforms || []).map((pl) => `<span class="badge badge-neutral">${escapeHtml(pl)}</span>`).join("")}
        </div>
      </div>

      ${similar.length ? `
        <div class="detail-section">
          <h4>More in ${escapeHtml(cat.name)}</h4>
          <div class="similar-grid">
            ${similar.map((s) => `
              <button class="similar-item" type="button" data-open-detail="${escapeHtml(s.id)}">
                <strong>${escapeHtml(s.name)}</strong>
                <span>Replaces ${(s.replaces || []).slice(0, 2).map(escapeHtml).join(", ")}</span>
              </button>
            `).join("")}
          </div>
        </div>
      ` : ""}
    `;

    if (!el.detailDialog.open) el.detailDialog.showModal();
  }

  // Bookmarking ("My Stack")
  function toggleSave(toolId) {
    if (state.savedIds.has(toolId)) {
      state.savedIds.delete(toolId);
      showToast("Removed from My Stack");
    } else {
      state.savedIds.add(toolId);
      showToast("Saved to My Stack ★");
    }
    saveJSON(STORAGE_KEYS.saved, [...state.savedIds]);
    renderResults();
    if (el.detailDialog.open) openDetailModal(toolId);
    if (el.stackDialog.open) renderSavedStack();
  }

  function renderSavedStack() {
    const all = getAllTools();
    const savedTools = all.filter((t) => state.savedIds.has(t.id));

    if (savedTools.length === 0) {
      el.savedStackList.innerHTML = `<p class="muted-note">You haven't saved any tools yet. Click the ☆ star on any card or use the Savings Calculator to build your free stack.</p>`;
      return;
    }

    el.savedStackList.innerHTML = savedTools.map((t) => {
      const cat = CATEGORY_MAP[t.category] || { icon: "📦", name: t.category };
      const url = safeUrl(t.url);
      return `
        <div class="stack-row">
          <div>
            <strong>${escapeHtml(t.name)}</strong>
            <div style="font-size:0.76rem;color:var(--text-secondary);">
              ${cat.icon} ${escapeHtml(cat.name)} · Replaces ${escapeHtml((t.replaces || []).slice(0, 3).join(", "))}
            </div>
          </div>
          <div class="card-links">
            ${url ? `<a class="link-btn primary" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Visit ↗</a>` : ""}
            <button class="btn btn-sm btn-ghost" type="button" data-toggle-save="${escapeHtml(t.id)}">Remove</button>
          </div>
        </div>
      `;
    }).join("");
  }

  // Subscription Savings Calculator
  function getRecommendedForCalc() {
    const all = getAllTools();
    const matched = new Map();
    for (const preset of DATA.paidPresets) {
      if (!state.calcSelected.has(preset.id)) continue;
      for (const tool of all) {
        const repText = (tool.replaces || []).join(" ").toLowerCase();
        const hit = preset.matchKeywords.some((kw) => repText.includes(kw.toLowerCase()));
        if (hit && !matched.has(tool.id)) {
          matched.set(tool.id, tool);
        }
      }
    }
    return sortTools([...matched.values()]);
  }

  function renderCalculator() {
    el.calcPresetsList.innerHTML = DATA.paidPresets.map((p) => {
      const checked = state.calcSelected.has(p.id);
      const cost = checked ? state.calcSelected.get(p.id) : p.monthlyCost;
      return `
        <div class="preset-row${checked ? " checked" : ""}">
          <label class="preset-left">
            <input type="checkbox" data-preset-toggle="${escapeHtml(p.id)}" ${checked ? "checked" : ""} />
            <span>${escapeHtml(p.name)}</span>
          </label>
          <span class="preset-cost-wrap">
            $<input class="preset-cost-input" type="number" min="0" max="9999" step="1" value="${escapeHtml(cost)}" data-preset-cost="${escapeHtml(p.id)}" aria-label="Monthly cost for ${escapeHtml(p.name)}" />/mo
          </span>
        </div>
      `;
    }).join("");

    updateCalculatorSummary();
  }

  function updateCalculatorSummary() {
    let monthly = 0;
    for (const val of state.calcSelected.values()) {
      monthly += Number(val) || 0;
    }
    el.calcMonthlyTotal.textContent = `$${monthly.toLocaleString()}`;
    el.calcYearlyTotal.textContent = `$${(monthly * 12).toLocaleString()}`;

    const recs = getRecommendedForCalc();
    el.calcRecCount.textContent = recs.length;
    el.calcSaveAllBtn.disabled = recs.length === 0;

    if (recs.length === 0) {
      el.calcRecommendations.innerHTML = `<p class="muted-note">Select one or more paid subscriptions on the left to build your personalized free replacement stack.</p>`;
      return;
    }

    el.calcRecommendations.innerHTML = recs.map((t) => {
      const url = safeUrl(t.url);
      return `
        <div class="rec-row">
          <div>
            <strong>${escapeHtml(t.name)} ${t.webBased ? "⚡" : ""}</strong>
            <small>Replaces ${escapeHtml((t.replaces || []).slice(0, 3).join(", "))}</small>
          </div>
          <div class="card-links">
            ${url ? `<a class="link-btn primary" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Open ↗</a>` : ""}
          </div>
        </div>
      `;
    }).join("");
  }

  // Add Custom Tool
  function populateAddCategorySelect() {
    el.fCategory.innerHTML = CATEGORIES
      .map((c) => `<option value="${escapeHtml(c.id)}">${c.icon} ${escapeHtml(c.name)}</option>`)
      .join("");
  }

  function handleAddToolSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const platforms = [...form.querySelectorAll("#f-platforms input:checked")].map((i) => i.value);
    if (platforms.length === 0) {
      showToast("Please select at least one platform.");
      return;
    }

    const name = $("#f-name").value.trim();
    const url = safeUrl($("#f-url").value.trim());
    const repo = safeUrl($("#f-repo").value.trim()) || null;
    if (!url) {
      showToast("Please enter a valid https:// website URL.");
      return;
    }

    const newTool = {
      id: `custom-${Date.now().toString(36)}`,
      name,
      category: $("#f-category").value,
      replaces: $("#f-replaces").value.split(",").map((s) => s.trim()).filter(Boolean),
      summary: $("#f-summary").value.trim(),
      url,
      repo,
      licenseType: $("#f-license-type").value,
      license: $("#f-license").value.trim() || $("#f-license-type").value,
      webBased: platforms.includes("Web"),
      selfHostable: $("#f-selfhost").checked,
      platforms,
      tags: $("#f-tags").value.split(",").map((s) => s.trim()).filter(Boolean),
      featured: $("#f-featured").checked,
      isCustom: true
    };

    state.customTools.unshift(newTool);
    saveJSON(STORAGE_KEYS.customTools, state.customTools);
    form.reset();
    el.addDialog.close();
    state.category = newTool.category;
    renderResults();
    showToast(`Added “${newTool.name}” to directory!`);
  }

  function deleteCustomTool(id) {
    state.customTools = state.customTools.filter((t) => t.id !== id);
    state.savedIds.delete(id);
    saveJSON(STORAGE_KEYS.customTools, state.customTools);
    saveJSON(STORAGE_KEYS.saved, [...state.savedIds]);
    el.detailDialog.close();
    renderResults();
    showToast("Deleted custom tool");
  }

  // Export / Import helpers
  function downloadFile(filename, content, mime = "application/json") {
    const blob = new Blob([content], { type: mime });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function resetAllFilters() {
    state.query = "";
    state.category = "all";
    state.webOnly = false;
    state.selfHostOnly = false;
    state.featuredOnly = false;
    state.savedOnly = false;
    state.licenseFilter = "all";
    state.platformFilter = "all";
    el.searchInput.value = "";
    renderResults();
  }

  function closeMobileSidebar() {
    el.sidebar.classList.remove("open");
    el.sidebarBackdrop.classList.add("hidden");
    el.mobileCatToggle.setAttribute("aria-expanded", "false");
  }

  // Event Wiring
  function bindEvents() {
    // Search
    let searchDebounce;
    el.searchInput.addEventListener("input", () => {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        state.query = el.searchInput.value;
        renderResults();
      }, 90);
    });

    el.clearSearchBtn.addEventListener("click", () => {
      state.query = "";
      el.searchInput.value = "";
      el.searchInput.focus();
      renderResults();
    });

    // Quick search chips & delegated clicks
    document.addEventListener("click", (e) => {
      const quickBtn = e.target.closest("[data-quick]");
      if (quickBtn) {
        const term = quickBtn.getAttribute("data-quick");
        state.query = state.query.toLowerCase() === term.toLowerCase() ? "" : term;
        state.category = "all";
        el.searchInput.value = state.query;
        if (quickBtn.hasAttribute("data-close-after") && el.detailDialog.open) {
          el.detailDialog.close();
        }
        renderResults();
        return;
      }

      const catBtn = e.target.closest("[data-cat]");
      if (catBtn) {
        state.category = catBtn.getAttribute("data-cat");
        closeMobileSidebar();
        renderResults();
        return;
      }

      const saveBtn = e.target.closest("[data-toggle-save]");
      if (saveBtn) {
        toggleSave(saveBtn.getAttribute("data-toggle-save"));
        return;
      }

      const detailBtn = e.target.closest("[data-open-detail]");
      if (detailBtn) {
        openDetailModal(detailBtn.getAttribute("data-open-detail"));
        return;
      }

      const delBtn = e.target.closest("[data-delete-custom]");
      if (delBtn) {
        deleteCustomTool(delBtn.getAttribute("data-delete-custom"));
        return;
      }

      const closeBtn = e.target.closest("[data-close-dialog]");
      if (closeBtn) {
        const dlg = closeBtn.closest("dialog");
        if (dlg) dlg.close();
      }
    });

    // Keyboard activation for card titles
    document.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.target.matches("[data-open-detail]")) {
        openDetailModal(e.target.getAttribute("data-open-detail"));
      }
      // Global shortcuts when not typing in an input
      const tag = document.activeElement?.tagName;
      const inField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if ((e.key === "/" && !inField) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        el.searchInput.focus();
        el.searchInput.select();
      } else if (e.key.toLowerCase() === "t" && !inField && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const cur = document.documentElement.getAttribute("data-theme");
        applyTheme(cur === "dark" ? "light" : "dark");
      }
    });

    // Backdrop light-dismiss on all native dialogs
    document.querySelectorAll("dialog.modal").forEach((dlg) => {
      dlg.addEventListener("click", (e) => {
        if (e.target === dlg) dlg.close();
      });
    });

    // Filter toggles
    el.toggleWeb.addEventListener("click", () => { state.webOnly = !state.webOnly; renderResults(); });
    el.toggleSelfhost.addEventListener("click", () => { state.selfHostOnly = !state.selfHostOnly; renderResults(); });
    el.toggleFeatured.addEventListener("click", () => { state.featuredOnly = !state.featuredOnly; renderResults(); });
    el.toggleSaved.addEventListener("click", () => { state.savedOnly = !state.savedOnly; renderResults(); });

    el.filterLicense.addEventListener("change", () => { state.licenseFilter = el.filterLicense.value; renderResults(); });
    el.filterPlatform.addEventListener("change", () => { state.platformFilter = el.filterPlatform.value; renderResults(); });
    el.sortSelect.addEventListener("change", () => { state.sortBy = el.sortSelect.value; renderResults(); });

    el.viewGridBtn.addEventListener("click", () => { state.viewMode = "grid"; renderResults(); });
    el.viewTableBtn.addEventListener("click", () => { state.viewMode = "table"; renderResults(); });

    el.resetFiltersBtn.addEventListener("click", resetAllFilters);
    el.emptyResetBtn.addEventListener("click", resetAllFilters);
    el.brandReset.addEventListener("click", (e) => { e.preventDefault(); resetAllFilters(); window.scrollTo({ top: 0, behavior: "smooth" }); });

    el.shareViewBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(window.location.href);
        showToast("Copied shareable view URL!");
      } catch {
        showToast("Copy URL from your browser address bar");
      }
    });

    // Theme
    el.themeToggleBtn.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme");
      applyTheme(cur === "dark" ? "light" : "dark");
    });

    // Mobile sidebar
    el.mobileCatToggle.addEventListener("click", () => {
      const open = el.sidebar.classList.toggle("open");
      el.sidebarBackdrop.classList.toggle("hidden", !open);
      el.mobileCatToggle.setAttribute("aria-expanded", String(open));
    });
    el.closeSidebarBtn.addEventListener("click", closeMobileSidebar);
    el.sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    // Calculator Modal
    const openCalc = () => { renderCalculator(); el.calcDialog.showModal(); };
    $("#open-calculator-btn").addEventListener("click", openCalc);
    $("#sidebar-calc-btn").addEventListener("click", openCalc);

    el.calcPresetsList.addEventListener("change", (e) => {
      const chk = e.target.closest("[data-preset-toggle]");
      if (chk) {
        const id = chk.getAttribute("data-preset-toggle");
        const preset = DATA.paidPresets.find((p) => p.id === id);
        if (chk.checked) {
          const input = el.calcPresetsList.querySelector(`[data-preset-cost="${id}"]`);
          state.calcSelected.set(id, Number(input?.value) || preset.monthlyCost);
        } else {
          state.calcSelected.delete(id);
        }
        saveJSON(STORAGE_KEYS.calcChecked, [...state.calcSelected.entries()]);
        renderCalculator();
      }
    });

    el.calcPresetsList.addEventListener("input", (e) => {
      const inp = e.target.closest("[data-preset-cost]");
      if (inp) {
        const id = inp.getAttribute("data-preset-cost");
        if (state.calcSelected.has(id)) {
          state.calcSelected.set(id, Math.max(0, Number(inp.value) || 0));
          saveJSON(STORAGE_KEYS.calcChecked, [...state.calcSelected.entries()]);
          updateCalculatorSummary();
        }
      }
    });

    $("#calc-select-popular").addEventListener("click", () => {
      ["adobe-cc", "ms365", "notion", "figma", "chatgpt", "dropbox", "1password", "zoom"].forEach((id) => {
        const p = DATA.paidPresets.find((x) => x.id === id);
        if (p) state.calcSelected.set(id, p.monthlyCost);
      });
      saveJSON(STORAGE_KEYS.calcChecked, [...state.calcSelected.entries()]);
      renderCalculator();
    });

    $("#calc-clear-all").addEventListener("click", () => {
      state.calcSelected.clear();
      saveJSON(STORAGE_KEYS.calcChecked, []);
      renderCalculator();
    });

    el.calcSaveAllBtn.addEventListener("click", () => {
      const recs = getRecommendedForCalc();
      recs.forEach((t) => state.savedIds.add(t.id));
      saveJSON(STORAGE_KEYS.saved, [...state.savedIds]);
      renderResults();
      showToast(`Saved ${recs.length} free alternatives to My Stack!`);
    });

    // Saved Stack Modal
    $("#open-stack-btn").addEventListener("click", () => {
      renderSavedStack();
      el.stackDialog.showModal();
    });

    $("#copy-stack-md-btn").addEventListener("click", async () => {
      const savedTools = getAllTools().filter((t) => state.savedIds.has(t.id));
      if (!savedTools.length) return showToast("Your stack is empty");
      const md = [
        "# My Free & Open-Source Software Stack\n",
        ...savedTools.map((t) => `- **[${t.name}](${t.url})** — Replaces *${(t.replaces || []).join(", ")}* (${t.license || t.licenseType})${t.repo ? ` · [Source](${t.repo})` : ""}`)
      ].join("\n");
      try {
        await navigator.clipboard.writeText(md);
        showToast("Copied stack as Markdown!");
      } catch {
        downloadFile("my-free-stack.md", md, "text/markdown");
        showToast("Downloaded my-free-stack.md!");
      }
    });

    $("#export-stack-json-btn").addEventListener("click", () => {
      const savedTools = getAllTools().filter((t) => state.savedIds.has(t.id));
      if (!savedTools.length) return showToast("Your stack is empty");
      downloadFile("my-free-stack.json", JSON.stringify(savedTools, null, 2));
      showToast("Exported stack JSON");
    });

    $("#clear-stack-btn").addEventListener("click", () => {
      state.savedIds.clear();
      saveJSON(STORAGE_KEYS.saved, []);
      renderSavedStack();
      renderResults();
      showToast("Cleared saved stack");
    });

    // Add Tool Modal
    const openAdd = () => el.addDialog.showModal();
    $("#open-add-btn").addEventListener("click", openAdd);
    el.emptyAddBtn.addEventListener("click", openAdd);
    el.addForm.addEventListener("submit", handleAddToolSubmit);

    // Full Catalog Export & Custom Import
    $("#export-all-json-btn").addEventListener("click", () => {
      downloadFile("openalt-directory.json", JSON.stringify(getAllTools(), null, 2));
      showToast("Exported full catalog JSON!");
    });

    $("#import-json-input").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!Array.isArray(parsed)) throw new Error("Expected JSON array");
        const existingIds = new Set(getAllTools().map((t) => t.id));
        let added = 0;
        for (const item of parsed) {
          if (item && item.name && safeUrl(item.url) && !existingIds.has(item.id)) {
            state.customTools.unshift({
              id: item.id || `custom-${Date.now().toString(36)}-${added}`,
              name: String(item.name),
              category: CATEGORY_MAP[item.category] ? item.category : "utilities",
              replaces: Array.isArray(item.replaces) ? item.replaces.map(String) : ["Paid Software"],
              summary: String(item.summary || ""),
              url: safeUrl(item.url),
              repo: safeUrl(item.repo) || null,
              licenseType: item.licenseType || "Open Source",
              license: String(item.license || "Free"),
              webBased: Boolean(item.webBased || (item.platforms || []).includes("Web")),
              selfHostable: Boolean(item.selfHostable),
              platforms: Array.isArray(item.platforms) && item.platforms.length ? item.platforms : ["Web"],
              tags: Array.isArray(item.tags) ? item.tags : [],
              featured: Boolean(item.featured),
              isCustom: true
            });
            added++;
          }
        }
        saveJSON(STORAGE_KEYS.customTools, state.customTools);
        renderResults();
        showToast(`Imported ${added} custom tool${added === 1 ? "" : "s"}!`);
      } catch {
        showToast("Invalid JSON file format");
      } finally {
        e.target.value = "";
      }
    });
  }

  // Boot
  initTheme();
  populateAddCategorySelect();
  hydrateFromUrl();
  bindEvents();
  renderResults();
})();
