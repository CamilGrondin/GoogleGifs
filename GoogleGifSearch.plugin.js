/**
 * @name Google GIFs
 * @author pink_momo_4
 * @version 1.0.0
 * @description Ajoute une page Google Images dans le sélecteur GIF de Discord.
 */

const STYLE_ID = "google-gifs-betterdiscord-style";
const PLUGIN_NAME = "Google GIFs";
const GOOGLE_GIFS_MOUNT_CLASS = "google-gifs-mount";
const GOOGLE_GIFS_PANEL_CLASS = "google-gifs-panel";
const GOOGLE_GIFS_TAB_CLASS = "google-gifs-tab";
const GOOGLE_GIFS_TAB_ID = "google-gifs-tab";
const GOOGLE_GIFS_PANEL_ID = "google-gifs-panel";

module.exports = class GoogleGifSearch {
    constructor() {
        this.storageKeys = ["GoogleGifSearch", "Google GIFs"];
        this.observer = null;
        this.scanTimeout = null;
        this.styleElement = null;
        this.mounted = new Map();
        this.moduleCache = new Map();
        this.settings = {enabled: true};
        // Optional SerpApi key (set as a global in Discord's context or saved in settings).
        this.cseKey = (typeof window !== 'undefined' && (window.SERPAPI_API_KEY || window.GOOGLE_CSE_API_KEY)) || "";
        this.loadSettings();
    }

    start() {
        console.log("GoogleGifSearch.start");
        this.addStyles();
        this.observePickers();
        this.scanForPickers();
    }

    stop() {
        if (this.observer) {
            this.observer.disconnect();
            this.observer = null;
        }

        if (this.scanTimeout) {
            clearTimeout(this.scanTimeout);
            this.scanTimeout = null;
        }

        document.querySelectorAll(".ggp-launch-button, .ggp-overlay").forEach((node) => node.remove());

        for (const mount of Array.from(this.mounted.values())) {
            this.unmountPicker(mount);
        }
        this.mounted.clear();

        this.removeStyles();
    }

    addStyles() {
        const css = `
.google-gifs-tab {
    align-items: center !important;
    align-self: center !important;
    background: transparent !important;
    border: 0 !important;
    border-radius: 4px;
    box-sizing: border-box;
    color: var(--interactive-normal, #b5bac1) !important;
    cursor: pointer;
    display: inline-flex !important;
    flex: 0 0 auto !important;
    font: inherit !important;
    font-weight: 600;
    gap: 6px;
    height: 32px !important;
    justify-content: center !important;
    line-height: 16px !important;
    margin: 0 1px;
    max-height: none !important;
    min-height: 32px !important;
    min-width: 0 !important;
    overflow: visible !important;
    padding: 0 10px !important;
    position: relative;
    text-indent: 0 !important;
    transform: none !important;
    white-space: nowrap;
    z-index: 80;
}
.google-gifs-mount [role="tablist"],
.google-gifs-mount [class*="nav_"] {
    position: relative;
    z-index: 90;
}
.google-gifs-mount {
    position: relative !important;
    isolation: isolate;
}
.google-gifs-tab[role="tab"] { outline: none; }
.google-gifs-tab-label { display: block !important; flex: 0 0 auto !important; font: inherit !important; line-height: 16px !important; margin: 0 !important; }
.google-gifs-tab:hover, .google-gifs-tab.google-gifs-active { background: var(--background-modifier-hover, rgba(255,255,255,.08)) !important; color: var(--interactive-active, #fff) !important; }
.google-gifs-tab-host { align-items: center; border-bottom: 1px solid var(--background-modifier-accent, rgba(255,255,255,.08)); display: flex; gap: 8px; min-height: 44px; padding: 6px 12px; }
.google-gifs-mount,
.google-gifs-mount { position: relative !important; }
.google-gifs-hidden { display: none !important; }
.google-gifs-mount.google-gifs-open > [role="tabpanel"]:not(#google-gifs-panel) { display: none !important; }
.google-gifs-panel,
.google-gifs-panel { background: var(--background-base-lowest, var(--background-secondary-alt)); bottom: 0; box-sizing: border-box; color: var(--text-normal, #dbdee1); display: none; flex-direction: column; gap: 0; left: 0; min-height: 320px; overflow: hidden; padding: 0; position: absolute; right: 0; top: var(--google-gifs-panel-top, 56px); z-index: 9999; pointer-events: auto; }
.google-gifs-mount.google-gifs-open .google-gifs-panel,
.google-gifs-mount.google-gifs-open .google-gifs-panel { display: flex; }
.google-gifs-grid[hidden],
.google-gifs-state[hidden],
.google-gifs-clear[hidden] { display: none !important; }
.google-gifs-toolbar { align-items: center; box-sizing: border-box; display: flex; gap: 10px; padding: 10px 12px 12px; }
.google-gifs-content { display: block; flex: 1; min-height: 0; overflow: hidden; position: relative; }
.google-gifs-search-shell { align-items: center; background: var(--input-background, var(--background-base-low, #1e1f22)); border: 1px solid var(--border-subtle, var(--background-modifier-accent, rgba(255,255,255,.12))); border-radius: 4px; box-sizing: border-box; color: var(--text-muted, #949ba4); display: flex; flex: 1; gap: 8px; height: 38px; min-width: 0; padding: 0 10px; }
.google-gifs-search-shell:focus-within { border-color: var(--brand-500, #5865f2); }
.google-gifs-search-icon { color: var(--icon-muted, var(--text-muted, #949ba4)); flex: 0 0 auto; height: 16px; width: 16px; }
.google-gifs-search { background: var(--input-background, var(--background-base-low, #1e1f22)); border: 0; box-sizing: border-box; color: var(--text-normal, #dbdee1); flex: 1; font: inherit; height: 34px; min-width: 0; outline: none; padding: 0; }
.google-gifs-search::placeholder { color: var(--text-muted, #949ba4); }
.google-gifs-clear { align-items: center; background: transparent; border: 0; color: var(--interactive-normal, #b5bac1); cursor: pointer; display: inline-flex; flex: 0 0 auto; height: 24px; justify-content: center; padding: 0; width: 24px; }
.google-gifs-clear:hover { color: var(--interactive-active, #fff); }
.google-gifs-button { background: var(--button-secondary-background, var(--background-modifier-selected, #4e5058)); border: 0; border-radius: 4px; color: var(--button-secondary-text, #fff); cursor: pointer; font: inherit; font-weight: 600; height: 38px; padding: 0 14px; }
.google-gifs-button:hover { background: var(--button-secondary-background-hover, #5c5f66); }
.google-gifs-grid { display: grid; gap: 8px; grid-template-columns: repeat(2, minmax(0, 1fr)); height: 100%; overflow-y: auto; padding: 0 12px 12px; scrollbar-color: var(--scrollbar-thin-thumb, rgba(255,255,255,.25)) transparent; }
.google-gifs-card { background: var(--background-base-low, var(--background-primary, #1e1f22)); border: 0; border-radius: 6px; cursor: pointer; height: 112px; overflow: hidden; padding: 0; position: relative; }
.google-gifs-card:hover { outline: 2px solid var(--brand-500, #5865f2); }
.google-gifs-card img { display: block; height: 100%; object-fit: cover; width: 100%; }
.google-gifs-badge { background: rgba(0,0,0,.64); border-radius: 3px; bottom: 5px; color: #fff; font-size: 11px; font-weight: 700; left: 5px; line-height: 1; padding: 4px 5px; position: absolute; }
.google-gifs-state { align-items: center; color: var(--text-muted, #949ba4); display: flex; height: 100%; justify-content: center; min-height: 160px; padding: 12px; text-align: center; }
.google-gifs-footer { align-items: center; color: var(--text-muted, #949ba4); display: flex; font-size: 12px; justify-content: space-between; min-height: 20px; padding: 0 12px 10px; }
        `;

        if (BdApi?.DOM?.addStyle) {
            BdApi.DOM.addStyle(STYLE_ID, css);
            return;
        }

        this.styleElement = document.createElement("style");
        this.styleElement.id = STYLE_ID;
        this.styleElement.textContent = css;
        document.head.appendChild(this.styleElement);
    }

    removeStyles() {
        if (BdApi?.DOM?.removeStyle) {
            BdApi.DOM.removeStyle(STYLE_ID);
        }

        if (this.styleElement) {
            this.styleElement.remove();
            this.styleElement = null;
        }
    }

    observePickers() {
        if (!document.body) {
            return;
        }

        this.observer = new MutationObserver(() => this.scheduleScan());
        this.observer.observe(document.body, {childList: true, subtree: true});
    }

    scheduleScan() {
        if (this.scanTimeout) {
            clearTimeout(this.scanTimeout);
        }

        this.scanTimeout = setTimeout(() => {
            this.scanTimeout = null;
            this.scanForPickers();
        }, 75);
    }

    scanForPickers() {
        console.log("GoogleGifSearch.scanForPickers");
        this.syncMountedPickers();

        for (const candidate of this.findGifPickerCandidates()) {
            if (this.mounted.has(candidate) || candidate.querySelector(`.${GOOGLE_GIFS_PANEL_CLASS}`)) continue;
            if (candidate.closest(`.${GOOGLE_GIFS_MOUNT_CLASS}`)) continue;
            this.mountPicker(candidate);
        }
    }

    syncMountedPickers() {
        for (const [container, mount] of Array.from(this.mounted.entries())) {
            if (!container.isConnected) {
                this.unmountPicker(mount);
                this.mounted.delete(container);
                continue;
            }

            if (!container.classList.contains("google-gifs-open") || !mount.tabList) continue;

            const nativeSelected = Array.from(mount.tabList.querySelectorAll("[role='tab']"))
                .some((tab) => tab !== mount.tab && (tab.getAttribute("aria-selected") === "true" || tab.getAttribute("aria-current") === "page"));

            if (nativeSelected) this.closeGspPanel(mount, {restoreNative: false});
        }
    }

    findGifPickerCandidates() {
        const candidates = new Set();

        for (const panel of document.querySelectorAll("#gif-picker-tab-panel")) {
            if (!(panel instanceof HTMLElement)) continue;

            const container = panel.closest("[class*='contentWrapper_']");
            if (!(container instanceof HTMLElement)) continue;
            if (!this.isVisible(container)) continue;
            if (!container.querySelector("[role='tablist']")) continue;
            if (container.closest(".google-gifs-panel") || container.closest(".bd-modal-root")) continue;

            candidates.add(container);
        }

        return Array.from(candidates).slice(0, 2);
    }

    isVisible(node) {
        if (!(node instanceof HTMLElement)) return false;
        const rect = node.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    }

    mountPicker(container) {
        container.classList.add("google-gifs-mount", GOOGLE_GIFS_MOUNT_CLASS);

        const gifPanel = container.querySelector("#gif-picker-tab-panel");
        const tab = this.createGoogleGifTab(container);
        const panel = this.createGoogleGifPanel(gifPanel);
        container.appendChild(panel.root);

        const mount = {
            container,
            tab,
            tabHost: tab.parentElement && tab.parentElement.classList.contains("google-gifs-tab-host") ? tab.parentElement : null,
            tabList: container.querySelector("[role='tablist']"),
            gifPanel,
            panel,
            debounceTimer: null,
            lastQuery: "",
            lastResults: [],
            nativeTabSnapshots: null
        };

        tab.addEventListener("click", () => this.openGspPanel(mount));
        tab.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                this.openGspPanel(mount);
            }
        });

        if (mount.tabList) {
            const closeFromNativeTab = (event) => {
                if (event.target === tab || tab.contains(event.target)) return;
                const clickedTab = event.target instanceof Element ? event.target.closest("[role='tab']") : null;
                if (clickedTab && mount.tabList.contains(clickedTab)) this.closeGspPanel(mount, {restoreNative: false});
            };

            mount.onTabListPointerDown = closeFromNativeTab;
            mount.onTabListClick = closeFromNativeTab;
            mount.onTabListKeyDown = (event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                closeFromNativeTab(event);
            };

            mount.tabList.addEventListener("pointerdown", mount.onTabListPointerDown, true);
            mount.tabList.addEventListener("click", mount.onTabListClick, true);
            mount.tabList.addEventListener("keydown", mount.onTabListKeyDown, true);
        }

        panel.retry.addEventListener("click", () => this.runSearch(mount, mount.lastQuery));
        panel.search.addEventListener("input", () => {
            panel.clear.hidden = !panel.search.value;
            if (mount.debounceTimer) clearTimeout(mount.debounceTimer);
            mount.debounceTimer = setTimeout(() => this.runSearch(mount, panel.search.value.trim()), 350);
        });
        panel.clear.addEventListener("click", () => {
            panel.search.value = "";
            panel.clear.hidden = true;
            this.runSearch(mount, "");
            panel.search.focus();
        });
        panel.search.addEventListener("keydown", (event) => {
            if (event.key === "Escape") this.closeGspPanel(mount, {restoreNative: true});
        });

        this.mounted.set(container, mount);
    }

    unmountPicker(mount) {
        if (mount.debounceTimer) clearTimeout(mount.debounceTimer);
        if (mount.tabList && mount.onTabListPointerDown) mount.tabList.removeEventListener("pointerdown", mount.onTabListPointerDown, true);
        if (mount.tabList && mount.onTabListClick) mount.tabList.removeEventListener("click", mount.onTabListClick, true);
        if (mount.tabList && mount.onTabListKeyDown) mount.tabList.removeEventListener("keydown", mount.onTabListKeyDown, true);
        if (mount.gifPanel) mount.gifPanel.classList.remove("google-gifs-hidden");
        mount.container.classList.remove("google-gifs-mount", "google-gifs-open", GOOGLE_GIFS_MOUNT_CLASS);
        this.restoreNativeTabs(mount);
        if (mount.tab) mount.tab.remove();
        if (mount.tabHost && !mount.tabHost.childElementCount) mount.tabHost.remove();
        if (mount.panel?.root) mount.panel.root.remove();
    }

    createGoogleGifTab(container) {
        const tabList = container.querySelector("[role='tablist']");
        const inactiveTab = tabList && Array.from(tabList.querySelectorAll("[role='tab']")).find((item) => item.getAttribute("aria-selected") === "false");
        const activeTab = tabList && tabList.querySelector("[role='tab'][aria-selected='true']");
        const tab = document.createElement(tabList ? "div" : "button");
        if (!tabList) tab.type = "button";
        tab.className = `${this.inactiveTabClassName(inactiveTab || activeTab)} google-gifs-tab ${GOOGLE_GIFS_TAB_CLASS}`.trim();
        tab.setAttribute("role", "tab");
        tab.setAttribute("aria-selected", "false");
        tab.setAttribute("tabindex", "0");
        tab.id = GOOGLE_GIFS_TAB_ID;
        tab.setAttribute("aria-controls", GOOGLE_GIFS_PANEL_ID);
        tab.setAttribute("aria-label", "Google GIFs");

        const label = document.createElement("span");
        label.className = "google-gifs-tab-label";
        label.textContent = "Google GIFs";
        tab.appendChild(label);

        if (tabList) {
            tabList.appendChild(tab);
            return tab;
        }

        const host = document.createElement("div");
        host.className = "google-gifs-tab-host";
        host.appendChild(tab);
        container.prepend(host);
        return tab;
    }

    createGoogleGifPanel(sourcePanel) {
        const root = document.createElement("section");
        root.id = GOOGLE_GIFS_PANEL_ID;
        root.className = `${sourcePanel instanceof HTMLElement ? sourcePanel.className : ""} google-gifs-panel ${GOOGLE_GIFS_PANEL_CLASS}`.trim();
        root.setAttribute("role", "tabpanel");
        root.setAttribute("aria-labelledby", GOOGLE_GIFS_TAB_ID);
        root.setAttribute("aria-label", "Google GIF picker");

        const toolbar = document.createElement("div");
        const sourceHeader = sourcePanel instanceof HTMLElement ? sourcePanel.querySelector("[class*='header_']") : null;
        toolbar.className = `${sourceHeader instanceof HTMLElement ? sourceHeader.className : ""} google-gifs-toolbar`.trim();

        const searchShell = document.createElement("div");
        searchShell.className = "google-gifs-search-shell";

        const searchIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        searchIcon.classList.add("google-gifs-search-icon");
        searchIcon.setAttribute("aria-hidden", "true");
        searchIcon.setAttribute("viewBox", "0 0 24 24");
        const searchPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
        searchPath.setAttribute("fill", "currentColor");
        searchPath.setAttribute("d", "M15.62 17.03a9 9 0 1 1 1.41-1.41l4.68 4.67a1 1 0 0 1-1.42 1.42l-4.67-4.68ZM17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z");
        searchIcon.appendChild(searchPath);

        const search = document.createElement("input");
        search.className = "google-gifs-search";
        search.type = "search";
        search.placeholder = "Search Google GIFs";
        search.autocomplete = "off";

        const clear = document.createElement("button");
        clear.type = "button";
        clear.className = "google-gifs-clear";
        clear.setAttribute("aria-label", "Clear Google GIF search");
        clear.textContent = "×";
        clear.hidden = true;

        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "google-gifs-button";
        retry.textContent = "Retry";

        searchShell.append(searchIcon, search, clear);
        toolbar.append(searchShell, retry);

        const content = document.createElement("div");
        const sourceContent = sourcePanel instanceof HTMLElement ? sourcePanel.querySelector("[class*='content_']") : null;
        content.className = `${sourceContent instanceof HTMLElement ? sourceContent.className : ""} google-gifs-content`.trim();

        const state = document.createElement("div");
        state.className = "google-gifs-state";
        state.textContent = "Open the tab and search Google Images for GIFs.";
        state.hidden = false;

        const grid = document.createElement("div");
        grid.className = "google-gifs-grid";
        grid.hidden = true;

        content.append(state, grid);

        const footer = document.createElement("div");
        footer.className = "google-gifs-footer";
        const attribution = document.createElement("span");
        attribution.textContent = "Powered by SerpApi";
        const count = document.createElement("span");
        count.textContent = "";
        footer.append(attribution, count);

        root.append(toolbar, content, footer);

        return {root, search, clear, retry, state, grid, count};
    }

    openGspPanel(mount) {
        if (!this.settings.enabled) return;
        this.deactivateNativeTabs(mount);
        mount.container.classList.add("google-gifs-open");
        mount.tab.classList.add("google-gifs-active");
        mount.tab.setAttribute("aria-selected", "true");
        mount.tab.setAttribute("aria-current", "page");
        this.syncPanelTop(mount);
        if (mount.gifPanel) mount.gifPanel.classList.add("google-gifs-hidden");
        mount.panel.search.focus();

        if (!mount.lastResults.length && !mount.panel.search.value.trim()) {
            this.runSearch(mount, "");
        }
    }

    closeGspPanel(mount, options = {}) {
        const {restoreNative = false} = options;
        mount.container.classList.remove("google-gifs-open");
        mount.tab.classList.remove("google-gifs-active");
        mount.tab.setAttribute("aria-selected", "false");
        mount.tab.removeAttribute("aria-current");
        if (mount.gifPanel) mount.gifPanel.classList.remove("google-gifs-hidden");
        if (restoreNative) this.restoreNativeTabs(mount);
        else mount.nativeTabSnapshots = null;
    }

    syncPanelTop(mount) {
        const nav = mount.container.querySelector("[class*='nav_'], nav");
        const height = nav instanceof HTMLElement ? Math.round(nav.getBoundingClientRect().height) : 44;
        mount.container.style.setProperty("--google-gifs-panel-top", `${Math.max(56, height + 12)}px`);
    }

    deactivateNativeTabs(mount) {
        if (!mount.tabList) return;
        const tabs = Array.from(mount.tabList.querySelectorAll("[role='tab']")).filter((item) => item !== mount.tab);

        mount.nativeTabSnapshots = tabs.map((tab) => ({
            tab,
            className: tab.className,
            ariaSelected: tab.getAttribute("aria-selected"),
            ariaCurrent: tab.getAttribute("aria-current"),
            tabIndex: tab.getAttribute("tabindex")
        }));

        for (const tab of tabs) {
            tab.setAttribute("aria-selected", "false");
            tab.removeAttribute("aria-current");
            for (const className of Array.from(tab.classList)) {
                if (/(active|selected|current)/i.test(className)) tab.classList.remove(className);
            }
        }
    }

    restoreNativeTabs(mount) {
        if (!mount.nativeTabSnapshots) return;

        for (const snapshot of mount.nativeTabSnapshots) {
            if (!snapshot.tab || !snapshot.tab.isConnected) continue;
            snapshot.tab.className = snapshot.className;
            this.restoreAttribute(snapshot.tab, "aria-selected", snapshot.ariaSelected);
            this.restoreAttribute(snapshot.tab, "aria-current", snapshot.ariaCurrent);
            this.restoreAttribute(snapshot.tab, "tabindex", snapshot.tabIndex);
        }

        mount.nativeTabSnapshots = null;
    }

    restoreAttribute(node, name, value) {
        if (value === null || value === undefined) node.removeAttribute(name);
        else node.setAttribute(name, value);
    }

    async runSearch(mount, query) {
        mount.lastQuery = query;

        if (!this.cseKey) {
            this.renderState(mount, "Add a SerpApi key in Google GIFs settings before searching.", false);
            return;
        }

        this.renderState(mount, query ? "Searching Google Images..." : "Loading Google Images...", true);

        try {
            const results = await this.fetchGoogleGifs(query);
            mount.lastResults = results;
            this.renderResults(mount, results);
            if (!results.length) {
                this.renderState(mount, "No GIFs found for this search.", false);
            }
        } catch (error) {
            this.renderState(mount, this.formatSerpApiError(error?.status ?? 500, error instanceof Error ? error.message : String(error)), false);
        }
    }

    renderState(mount, message, hasResults) {
        mount.panel.state.textContent = message;
        mount.panel.state.hidden = false;
        mount.panel.grid.hidden = !hasResults;
        if (!hasResults) {
            mount.panel.grid.replaceChildren();
        }
        mount.panel.count.textContent = hasResults ? "" : "Powered by SerpApi";
    }

    renderMessage(status, grid, message) {
        status.textContent = message;
        grid.replaceChildren();

        const empty = document.createElement("div");
        empty.className = "google-gifs-state";
        empty.textContent = message;
        grid.appendChild(empty);
    }

    renderResults(mount, results) {
        const grid = mount.panel.grid;
        const status = mount.panel.state;
        console.log("GoogleGifSearch.renderResults", {count: results.length, grid});
        // Log first few result URLs for debugging
        try {
            console.log("GoogleGifSearch.results.preview", results.slice(0, 5).map(r => ({url: r.url, thumbnail: r.thumbnail})));
        } catch (e) {
            console.log("GoogleGifSearch.renderResults: preview failed", e);
        }
        const fragment = document.createDocumentFragment();

        results.forEach((result, index) => {
            const card = document.createElement("button");
            card.type = "button";
            card.className = "google-gifs-card";
            card.title = "Cliquer pour copier le lien du GIF";

            const image = document.createElement("img");
            image.alt = `GIF ${index + 1}`;
            image.loading = "lazy";
            image.decoding = "async";
            image.referrerPolicy = "no-referrer";
            image.src = result.thumbnail || result.url;

            // Log image load errors
            image.addEventListener('error', (ev) => {
                console.log('GoogleGifSearch.imageError', {src: image.src, index, ev});
            });

            // In case thumbnail is a data: or broken, try fallback to url
            image.addEventListener('load', () => {
                // no-op, but useful to see successful loads in console
                console.log('GoogleGifSearch.imageLoaded', {src: image.src, index});
            });

            if (result.thumbnail && result.thumbnail !== result.url) {
                image.addEventListener(
                    "error",
                    () => {
                        image.src = result.url;
                    },
                    {once: true}
                );
            }

            const badge = document.createElement("div");
            badge.className = "google-gifs-badge";
            badge.textContent = "Envoyer";

            card.addEventListener("click", async () => {
                const sent = await this.sendGifToCurrentChannel(result.url);
                if (sent) {
                    this.closeGspPanel(mount, {restoreNative: true});
                    this.notify("GIF envoyé.", "success");
                    return;
                }

                status.textContent = "Impossible d’envoyer le GIF automatiquement.";
                this.notify("Impossible d’envoyer le GIF automatiquement.", "error");
            });

            // Make card visible even if image fails
            image.style.background = 'rgba(255,255,255,0.03)';
            image.style.minHeight = '56px';
            card.appendChild(image);
            card.appendChild(badge);
            fragment.appendChild(card);
        });

        grid.replaceChildren(fragment);

        // Ensure the grid is visible (sometimes kept hidden by parent logic)
        try {
            grid.hidden = false;
            status.hidden = Boolean(results.length);
            grid.style.display = grid.style.display || "grid";
            mount.panel.count.textContent = results.length ? `${results.length} GIFs` : "";
            // Log computed styles for diagnosis
            try {
                const cs = window.getComputedStyle(grid);
                console.log('GoogleGifSearch.gridComputedStyle', {display: cs.display, visibility: cs.visibility, height: cs.height});
            } catch (e) {
                console.log('GoogleGifSearch.getComputedStyle failed', e);
            }
        } catch (e) {
            console.log("GoogleGifSearch.renderResults: failed to unhide grid", e);
        }
    }

    inactiveTabClassName(tab) {
        if (!(tab instanceof HTMLElement)) return "";

        return Array.from(tab.classList)
            .filter((name) => !/(active|selected|current)/i.test(name))
            .join(" ");
    }

    async copyText(value) {
        if (navigator.clipboard?.writeText) {
            try {
                await navigator.clipboard.writeText(value);
                return true;
            } catch {
                // Fallback handled below.
            }
        }

        const helper = document.createElement("textarea");
        helper.value = value;
        helper.readOnly = true;
        helper.style.position = "fixed";
        helper.style.left = "-9999px";
        helper.style.top = "0";
        document.body.appendChild(helper);
        helper.select();

        let copied = false;
        try {
            copied = document.execCommand("copy");
        } catch {
            copied = false;
        } finally {
            helper.remove();
        }

        return copied;
    }

    async sendGifToCurrentChannel(url) {
        try {
            const channelId = this.getCurrentChannelId();
            const messageActions = this.getMessageActions();
            if (!channelId || !messageActions || typeof messageActions.sendMessage !== "function") {
                return false;
            }

            await this.invokeSendMessage(messageActions, channelId, this.createMessagePayload(url));
            return true;
        } catch (error) {
            console.error("[Google GIFs] Failed to send GIF.", error);
            return false;
        }
    }

    async invokeSendMessage(messageActions, channelId, message) {
        const nonceOptions = {nonce: message.nonce};
        const attempts = [
            () => messageActions.sendMessage(channelId, message, nonceOptions),
            () => messageActions.sendMessage(channelId, message, undefined, nonceOptions),
            () => messageActions.sendMessage(channelId, message, {}, nonceOptions)
        ];
        let lastError = null;

        for (const attempt of attempts) {
            try {
                const result = attempt();
                if (result && typeof result.then === "function") {
                    await result;
                }
                return;
            } catch (error) {
                lastError = error;
                if (!this.isNonceSendError(error)) {
                    throw error;
                }
            }
        }

        throw lastError;
    }

    isNonceSendError(error) {
        return /nonce/i.test(error?.message || "");
    }

    createMessagePayload(content) {
        return {
            content,
            nonce: this.createNonce(),
            tts: false,
            invalidEmojis: [],
            validNonShortcutEmojis: []
        };
    }

    createNonce() {
        return `${Date.now()}${Math.floor(Math.random() * 10000).toString().padStart(4, "0")}`;
    }

    getCurrentChannelId() {
        const selectedChannelStore = this.getSelectedChannelStore();
        return selectedChannelStore?.getChannelId?.()
            || selectedChannelStore?.getCurrentlySelectedChannelId?.()
            || selectedChannelStore?.getLastSelectedChannelId?.()
            || this.getChannelIdFromLocation();
    }

    getSelectedChannelStore() {
        return this.getCachedModule("SelectedChannelStore", () => {
            if (!BdApi.Webpack) return null;
            if (typeof BdApi.Webpack.getByKeys === "function") {
                const store = BdApi.Webpack.getByKeys("getChannelId", "getVoiceChannelId");
                if (store) return store;
            }
            if (typeof BdApi.Webpack.getModule === "function") {
                return BdApi.Webpack.getModule((module) => module?.getChannelId && module?.getVoiceChannelId);
            }
            return null;
        }, (store) => typeof store?.getChannelId === "function" || typeof store?.getCurrentlySelectedChannelId === "function");
    }

    getMessageActions() {
        return this.getCachedModule("MessageActions", () => {
            if (!BdApi.Webpack) return null;
            if (typeof BdApi.Webpack.getByKeys === "function") {
                return BdApi.Webpack.getByKeys("sendMessage", "editMessage") || BdApi.Webpack.getByKeys("sendMessage");
            }
            if (typeof BdApi.Webpack.getModule === "function") {
                return BdApi.Webpack.getModule((module) => module?.sendMessage && module?.editMessage)
                    || BdApi.Webpack.getModule((module) => module?.sendMessage);
            }
            return null;
        }, (module) => typeof module?.sendMessage === "function");
    }

    getCachedModule(key, resolver, validator = Boolean) {
        const cached = this.moduleCache.get(key);
        if (cached !== undefined) {
            return cached;
        }

        const resolved = resolver();
        if (validator(resolved)) {
            this.moduleCache.set(key, resolved);
            return resolved;
        }

        return null;
    }

    getChannelIdFromLocation() {
        const match = window.location?.pathname?.match(/channels\/(?:@me|\d+)\/(\d+)/);
        return match ? match[1] : null;
    }

    async fetchGoogleGifs(query) {
        console.log("GoogleGifSearch.fetchGoogleGifs:buildUrl", {query});
        if (this.cseKey) {
            try {
                const serpApiResults = await this.fetchSerpApiImages(query);
                console.log("GoogleGifSearch.fetchGoogleGifs:serpApiResults", {count: serpApiResults.length});
                if (serpApiResults.length) {
                    return serpApiResults;
                }
            } catch (serpApiErr) {
                console.log("GoogleGifSearch.fetchGoogleGifs:serpApiError", serpApiErr);
            }
        }

        const url = new URL("https://www.google.com/search");
        const language = (navigator.language || "fr-FR").replace("_", "-").split("-");
        const hl = (language[0] || "fr").toLowerCase();
        const gl = (language[1] || "FR").toUpperCase();

        url.searchParams.set("tbm", "isch");
        url.searchParams.set("tbs", "itp:animated");
        url.searchParams.set("safe", "off");
        url.searchParams.set("hl", hl);
        url.searchParams.set("gl", gl);
        url.searchParams.set("ie", "UTF-8");
        url.searchParams.set("oe", "UTF-8");
        url.searchParams.set("q", query);

        const defaultUA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

        // Perform fetch with manual redirect handling to avoid automatic redirect loops in the environment.
        const requestOptions = {
            headers: {
                "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
                "accept-language": navigator.language || "fr-FR",
                "cache-control": "no-cache",
                "pragma": "no-cache",
                "sec-fetch-dest": "document",
                "sec-fetch-mode": "navigate",
                "sec-fetch-site": "none",
                "sec-fetch-user": "?1",
                "upgrade-insecure-requests": "1",
                "referer": "https://www.google.com/",
                "user-agent": defaultUA,
            },
            redirect: 'manual',
        };

        let response = null;
        let currentUrl = url.toString();
        try {
            const maxManualRedirects = 3;
            for (let i = 0; i <= maxManualRedirects; i++) {
                response = await this.fetchWithTimeout(currentUrl, requestOptions, 12000);
                console.log("GoogleGifSearch.fetchGoogleGifs:response", {ok: response.ok, status: response.status, url: currentUrl});
                if (response.status >= 300 && response.status < 400) {
                    const location = response.headers && typeof response.headers.get === 'function' ? response.headers.get('location') : null;
                    if (location) {
                        currentUrl = new URL(location, currentUrl).toString();
                        console.log("GoogleGifSearch.fetchGoogleGifs:manualRedirect", {to: currentUrl, attempt: i + 1});
                        continue; // follow the redirect manually
                    }
                }
                break;
            }
        } catch (err) {
            console.log("GoogleGifSearch.fetchGoogleGifs:fetchError", err);
            throw err;
        }

        if (!response) {
            throw new Error("Aucune réponse de Google.");
        }

        if (!response.ok && !(response.status >= 200 && response.status < 300)) {
            // If SerpApi is unavailable, fallback to the older HTML scrape path.
            console.log("GoogleGifSearch.fetchGoogleGifs:non2xxResponse", {status: response.status});
            // Try to read body to detect meta-refresh if present
            let maybeHtml = "";
            try { maybeHtml = await response.text(); } catch (e) { /* ignore */ }
            if (maybeHtml) {
                const refreshUrl = this.extractMetaRefreshUrl(maybeHtml, currentUrl);
                if (refreshUrl) {
                    console.log("GoogleGifSearch.fetchGoogleGifs:refresh", {refreshUrl});
                    try {
                        const redirectedResponse = await this.fetchWithTimeout(refreshUrl, requestOptions, 12000);
                        console.log("GoogleGifSearch.fetchGoogleGifs:refreshResponse", {ok: redirectedResponse.ok, status: redirectedResponse.status});
                        if (redirectedResponse && redirectedResponse.ok) {
                            const redirectedHtml = await redirectedResponse.text();
                            console.log("GoogleGifSearch.fetchGoogleGifs:refreshHtml", {length: redirectedHtml.length});
                            const redirectedResults = this.extractGoogleResults(redirectedHtml);
                            console.log("GoogleGifSearch.fetchGoogleGifs:refreshParsed", {count: redirectedResults.length});
                            if (redirectedResults.length) {
                                return redirectedResults;
                            }
                        }
                    } catch (e) {
                        console.log("GoogleGifSearch.fetchGoogleGifs:refreshFetchError", e);
                    }
                }
            }

            // Give up on Google — do not fallback to external scrapers.
            console.log("GoogleGifSearch.fetchGoogleGifs:givingUpOnGoogle", {status: response.status});
            return [];
        }

        const html = await response.text();
        console.log("GoogleGifSearch.fetchGoogleGifs:html", {length: html.length});
        try {
            const lower = html.toLowerCase();
            const probes = ["gif", "imgurl", "mediaurl", "thumb_url", "ou", "iurl"].map((needle) => {
                const index = lower.indexOf(needle);
                return index === -1 ? null : html.slice(Math.max(0, index - 160), Math.min(html.length, index + 320));
            }).filter(Boolean).slice(0, 6);
            console.log("GoogleGifSearch.fetchGoogleGifs:probes", probes);
        } catch (probeError) {
            console.log("GoogleGifSearch.fetchGoogleGifs:probes:error", probeError);
        }
        if (/consent\.google\.com|before you continue|unusual traffic/i.test(html)) {
            throw new Error("Google demande une validation de consentement.");
        }

        const refreshUrl = this.extractMetaRefreshUrl(html, url.toString());
        if (refreshUrl) {
            console.log("GoogleGifSearch.fetchGoogleGifs:refresh", {refreshUrl});
            const redirectedResponse = await this.fetchWithTimeout(refreshUrl, {
                headers: {
                    "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
                    "accept-language": navigator.language || "fr-FR",
                    "cache-control": "no-cache",
                    "pragma": "no-cache",
                    "sec-fetch-dest": "document",
                    "sec-fetch-mode": "navigate",
                    "sec-fetch-site": "none",
                    "sec-fetch-user": "?1",
                    "upgrade-insecure-requests": "1",
                },
            }, 12000);
            console.log("GoogleGifSearch.fetchGoogleGifs:refreshResponse", {ok: redirectedResponse.ok, status: redirectedResponse.status});
            if (redirectedResponse.ok) {
                const redirectedHtml = await redirectedResponse.text();
                console.log("GoogleGifSearch.fetchGoogleGifs:refreshHtml", {length: redirectedHtml.length});
                const redirectedResults = this.extractGoogleResults(redirectedHtml);
                console.log("GoogleGifSearch.fetchGoogleGifs:refreshParsed", {count: redirectedResults.length});
                if (redirectedResults.length) {
                    return redirectedResults;
                }
            }
        }

        const googleResults = this.extractGoogleResults(html);
        console.log("GoogleGifSearch.fetchGoogleGifs:parsed", {count: googleResults.length});
        if (googleResults.length) {
            return googleResults;
        }

        return [];
    }

    async fetchSerpApiImages(query) {
        if (!this.cseKey) {
            return [];
        }

        const apiUrl = new URL("https://serpapi.com/search.json");
        const language = (navigator.language || "fr-FR").replace("_", "-").split("-");
        const hl = (language[0] || "fr").toLowerCase();
        const gl = (language[1] || "FR").toLowerCase();

        apiUrl.searchParams.set("engine", "google_images");
        apiUrl.searchParams.set("api_key", this.cseKey);
        apiUrl.searchParams.set("q", query);
        apiUrl.searchParams.set("google_domain", "google.com");
        apiUrl.searchParams.set("hl", hl);
        apiUrl.searchParams.set("gl", gl);
        apiUrl.searchParams.set("image_type", "animated");
        apiUrl.searchParams.set("safe", "off");
        apiUrl.searchParams.set("num", "8");

        const resp = await this.fetchWithTimeout(apiUrl.toString(), {headers: {accept: "application/json"}}, 10000);
        if (!resp) {
            return [];
        }

        let json = null;
        try {
            json = await resp.json();
        } catch (parseErr) {
            throw new Error(`SerpApi returned invalid JSON. ${parseErr instanceof Error ? parseErr.message : String(parseErr)}`);
        }

        if (!resp.ok) {
            const apiMessage = json?.error?.message || json?.error || json?.search_metadata?.status || "";
            throw new Error(this.formatSerpApiError(resp.status, apiMessage));
        }

        if (json?.error) {
            throw new Error(this.formatSerpApiError(resp.status, json.error?.message || json.error));
        }

        const images = Array.isArray(json?.images_results) ? json.images_results : [];
        if (!images.length) {
            return [];
        }

        const results = [];
        const seen = new Set();

        for (const item of images) {
            const original = this.normalizeSerpImageUrl(item?.original || item?.link || item?.thumbnail || "");
            const thumbnail = this.normalizeSerpImageUrl(item?.thumbnail || item?.original || original);
            const url = original || thumbnail;
            if (!url || seen.has(url)) {
                continue;
            }

            seen.add(url);
            results.push({url, thumbnail: thumbnail || url});

            if (results.length >= 48) {
                break;
            }
        }

        return results;
    }

    async fetchCustomSearch(query) {
        return this.fetchSerpApiImages(query);
    }

    extractMetaRefreshUrl(html, baseUrl) {
        const refreshTag = html.match(/<meta[^>]+http-equiv=["']refresh["'][^>]*>/i)?.[0] ?? "";
        if (!refreshTag) {
            return "";
        }

        console.log("GoogleGifSearch.extractMetaRefreshUrl:tag", refreshTag);

        const content = refreshTag.match(/content=["']([^"']+)["']/i)?.[1] ?? "";
        if (!content) {
            console.log("GoogleGifSearch.extractMetaRefreshUrl:content-missing");
            return "";
        }

        console.log("GoogleGifSearch.extractMetaRefreshUrl:content", content);

        const urlPart = content.match(/url\s*=\s*(.+)$/i)?.[1]?.trim() ?? "";
        if (!urlPart) {
            console.log("GoogleGifSearch.extractMetaRefreshUrl:url-missing");
            return "";
        }

        const rawUrl = urlPart.replace(/^['"]|['"]$/g, "").replace(/&amp;/g, "&");
        try {
            return new URL(rawUrl, baseUrl).toString();
        } catch {
            return "";
        }
    }

    async fetchWithTimeout(url, options, timeoutMs) {
        const request = BdApi.Net.fetch(url, options);
        let timeoutId;
        const timeout = new Promise((_, reject) => {
            timeoutId = setTimeout(() => reject(new Error(`Requête expirée après ${timeoutMs}ms.`)), timeoutMs);
        });

        try {
            return await Promise.race([request, timeout]);
        } finally {
            if (timeoutId) {
                clearTimeout(timeoutId);
            }
        }
    }

    extractGoogleResults(html) {
        const strictResults = this.extractGoogleResultsWithMode(html, true);
        if (strictResults.length) {
            return strictResults;
        }

        return this.extractGoogleResultsWithMode(html, false);
    }

    extractGoogleResultsWithMode(html, strict) {
        const results = [];
        const seen = new Set();
        const pushResult = (rawUrl, rawThumbnail = "") => {
            const normalizedUrl = this.normalizeGoogleImageUrl(rawUrl);
            if (!normalizedUrl || seen.has(normalizedUrl) || !this.isGifCandidate(normalizedUrl, strict)) {
                return;
            }

            const normalizedThumbnail = this.normalizeGoogleImageUrl(rawThumbnail) || normalizedUrl;
            results.push({url: normalizedUrl, thumbnail: normalizedThumbnail});
            seen.add(normalizedUrl);
        };

        // Primary JSON fields used by Google Images cards.
        const imagePattern = /"(?:ou|iurl|imgurl|mediaurl)":"((?:\\.|[^"\\])+)"/g;
        let match;

        while ((match = imagePattern.exec(html))) {
            const nearby = html.slice(match.index, match.index + 2400);
            const thumbMatch =
                nearby.match(/"(?:tu|th|thumb|thumb_url|turl)":"((?:\\.|[^"\\])+)"/) ||
                nearby.match(/"(?:tu|th|thumb|thumb_url|turl)":\["((?:\\.|[^"\\])+)"/);

            pushResult(this.decodeGoogleString(match[1]), thumbMatch ? this.decodeGoogleString(thumbMatch[1]) : "");
            if (results.length >= 48) {
                return results;
            }
        }

        // Wide net for any direct GIF URL or CDN URL that appears anywhere in the page.
        const broadPatterns = [
            new RegExp("https?:\\\\/\\\\/[^\"'\\s<>]+?\\.gif(?:\\?[^\"'\\s<>]+)?", "gi"),
            new RegExp("https?:\/\/[^\"'\\s<>]+?\\.gif(?:\\?[^\"'\\s<>]+)?", "gi"),
            new RegExp("\\/\\/[^\"'\\s<>]+?\\.gif(?:\\?[^\"'\\s<>]+)?", "gi"),
        ];

        for (const pattern of broadPatterns) {
            let broadMatch;
            while ((broadMatch = pattern.exec(html))) {
                const candidate = this.decodeGoogleString(broadMatch[0]).replace(/^\/\//, "https://");
                pushResult(candidate);
                if (results.length >= 48) {
                    return results;
                }
            }
        }

        // Catch obvious GIF URLs that appear in inline JSON/script blobs.
        const gifUrlPattern = /https?:\/?\/?[^"'\s<>]+?\.gif(?:\?[^"'\s<>]+)?/gi;
        let gifMatch;
        while ((gifMatch = gifUrlPattern.exec(html))) {
            pushResult(this.decodeHtmlEntities(gifMatch[0]));
            if (results.length >= 48) {
                return results;
            }
        }

        // Escaped URLs are common in script blobs (https:\/\/...)
        const escapedUrlPattern = /https?:\\\/\\\/[^"'\s<>]+/g;
        let escapedMatch;
        while ((escapedMatch = escapedUrlPattern.exec(html))) {
            pushResult(this.decodeGoogleString(escapedMatch[0]));
            if (results.length >= 48) {
                return results;
            }
        }

        // Last-resort plain URL scan.
        const loosePattern = /https?:\/\/[^"'`\s>]+/g;
        let looseMatch;
        while ((looseMatch = loosePattern.exec(html))) {
            pushResult(this.decodeHtmlEntities(looseMatch[0]));
            if (results.length >= 48) {
                return results;
            }
        }

        if (!results.length) {
            const source = this.extractImageCandidatesFromHtml(html);
            for (const candidate of source) {
                pushResult(candidate.url, candidate.thumbnail);
                if (results.length >= 48) {
                    return results;
                }
            }
        }

        return results;
    }

    extractImageCandidatesFromHtml(html) {
        const candidates = [];
        const seen = new Set();
        const patterns = [
            /"(?:ou|iurl|imgurl|mediaurl|src|url)":"((?:\\.|[^"\\])+)"/g,
            /"(?:ou|iurl|imgurl|mediaurl|src|url)":\["((?:\\.|[^"\\])+)"/g,
        ];

        for (const pattern of patterns) {
            let match;
            while ((match = pattern.exec(html))) {
                const value = this.decodeGoogleString(match[1]);
                const normalized = this.normalizeGoogleImageUrl(value);
                if (!normalized || seen.has(normalized)) {
                    continue;
                }

                if (/\.(gif|png|jpe?g|webp|avif)(?:$|[?#])/i.test(normalized) || normalized.includes("giphy.com") || normalized.includes("tenor.com")) {
                    candidates.push({url: normalized, thumbnail: normalized});
                    seen.add(normalized);
                }

                if (candidates.length >= 48) {
                    return candidates;
                }
            }
        }

        return candidates;
    }

    normalizeGoogleImageUrl(url) {
        const decoded = this.decodeGoogleString(String(url ?? "")).trim();
        if (!decoded) {
            return "";
        }

        const cleaned = decoded.replace(/\\u0026/g, "&").replace(/\\\//g, "/");
        if (!/^https?:\/\//i.test(cleaned) && !cleaned.startsWith("data:image/gif")) {
            return "";
        }

        try {
            const parsed = new URL(cleaned);
            const host = parsed.hostname.toLowerCase();
            const isGoogleHost = host.endsWith("google.com") || host.endsWith("googleadservices.com");

            if (isGoogleHost) {
                const imageParam = parsed.searchParams.get("imgurl") || parsed.searchParams.get("mediaurl") || parsed.searchParams.get("q");
                if (imageParam && /^https?:\/\//i.test(imageParam)) {
                    return this.decodeHtmlEntities(imageParam);
                }
            }
        } catch {
            // Keep original cleaned URL for non-standard but valid strings.
        }

        return this.decodeHtmlEntities(cleaned);
    }

    normalizeSerpImageUrl(url) {
        const value = this.decodeHtmlEntities(String(url ?? "")).trim();
        if (!value) {
            return "";
        }

        try {
            return new URL(value).toString();
        } catch {
            return value;
        }
    }

    isGifCandidate(url, strict = true) {
        const lower = url.toLowerCase();
        let host = "";

        try {
            host = new URL(lower).hostname.toLowerCase();
        } catch {
            host = "";
        }

        if (lower.startsWith("data:image/gif")) {
            return true;
        }

        if (/\.gif(?:$|[?#])/i.test(lower)) {
            return true;
        }

        if (lower.includes("giphy.com") || lower.includes("tenor.com") || lower.includes("gfycat.com")) {
            return true;
        }

        if (!strict) {
            if (
                host.includes("support.") ||
                host.includes("help.") ||
                host.includes("docs.") ||
                host.includes("apple.com") ||
                host.includes("microsoft.com") ||
                host.includes("mozilla.org") ||
                host.includes("opera.com")
            ) {
                return false;
            }

            return (
                /^https?:\/\//i.test(lower) &&
                !/\.(png|jpe?g|webp|avif|svg|ico|bmp|tiff?)(?:$|[?#])/i.test(lower) &&
                !host.includes("google.com") &&
                !host.includes("googleusercontent.com") &&
                !host.includes("gstatic.com") &&
                !host.includes("googleapis.com") &&
                !host.includes("support.google.com") &&
                !host.includes("accounts.google.com") &&
                !host.includes("consent.google.com") &&
                !host.includes("httpservice") &&
                (lower.includes("gif") || lower.includes("/img") || lower.includes("/media") || lower.includes("/image") || lower.includes("cdn") || lower.includes("media"))
            );
        }

        return false;
    }

    decodeGoogleString(value) {
        if (!value) {
            return "";
        }

        try {
            return this.decodeHtmlEntities(JSON.parse(`"${value}"`));
        } catch {
            return this.decodeHtmlEntities(value.replace(/\\u003d/g, "=").replace(/\\u0026/g, "&").replace(/\\\//g, "/"));
        }
    }

    decodeHtmlEntities(value) {
        const textarea = document.createElement("textarea");
        textarea.innerHTML = value;
        return textarea.value;
    }

    // Persisted settings helpers
    loadSettings() {
        try {
            // Prefer BdApi.Data (modern BetterDiscord storage API) like GifSourcePlus
            if (BdApi?.Data && typeof BdApi.Data.load === 'function') {
                const saved = BdApi.Data.load(PLUGIN_NAME, "settings");
                if (saved && typeof saved === 'object') {
                    if (typeof saved.apiKey === 'string') this.cseKey = saved.apiKey.trim();
                    if (typeof saved.cseKey === 'string' && !this.cseKey) this.cseKey = saved.cseKey.trim();
                    this.syncGlobals();
                    return;
                }
            }

            // Backwards-compatible fallback: try older per-key storage or localStorage
            const storedKey = this.readStoredSetting("apiKey") || this.readStoredSetting("cseKey");
            this.cseKey = (storedKey !== undefined && storedKey !== null) ? storedKey : this.cseKey || "";
            this.syncGlobals();
        } catch (e) {
            console.warn("GoogleGifSearch.loadSettings:error", e);
        }
    }

    saveSettings() {
        try {
            this.syncGlobals();
            // Prefer BdApi.Data.save for structured settings (same pattern as GifSourcePlus)
            try {
                if (BdApi?.Data && typeof BdApi.Data.save === 'function') {
                    BdApi.Data.save(PLUGIN_NAME, "settings", {apiKey: this.cseKey || "", cseKey: this.cseKey || ""});
                } else if (BdApi?.setData) {
                    // older API: write per-key to known storage names for compatibility
                    for (const storageKey of this.storageKeys) {
                        BdApi.setData(storageKey, "apiKey", this.cseKey || "");
                        BdApi.setData(storageKey, "cseKey", this.cseKey || "");
                    }
                }
            } catch (e) {
                console.warn("GoogleGifSearch.saveSettings:dataSaveFailed", e);
            }

            // Also persist to localStorage as an additional fallback across BD variants
            try {
                if (typeof localStorage !== 'undefined') {
                    localStorage.setItem('GoogleGifSearch.apiKey', this.cseKey || '');
                    localStorage.setItem('GoogleGifSearch.cseKey', this.cseKey || '');
                }
            } catch (e) {
                // ignore localStorage failures
            }
        } catch (e) {
            console.warn("GoogleGifSearch.saveSettings:error", e);
        }
    }

    readStoredSetting(key) {
        try {
            // First try BdApi.Data.load (structured settings)
            if (BdApi?.Data && typeof BdApi.Data.load === 'function') {
                const saved = BdApi.Data.load(PLUGIN_NAME, "settings");
                if (saved && typeof saved === 'object' && saved[key] !== undefined) {
                    return saved[key];
                }

                if (key === 'apiKey' && saved && typeof saved === 'object' && saved.cseKey !== undefined) {
                    return saved.cseKey;
                }
            }

            // Fallback to per-key BdApi.getData (older API)
            if (BdApi?.getData) {
                for (const storageKey of this.storageKeys) {
                    const value = BdApi.getData(storageKey, key);
                    if (value !== undefined && value !== null && value !== "") {
                        return value;
                    }
                }
            }

            // Finally fallback to localStorage
            if (typeof localStorage !== 'undefined') {
                const v = localStorage.getItem(`GoogleGifSearch.${key}`) || (key === 'apiKey' ? localStorage.getItem('GoogleGifSearch.cseKey') : null);
                return v !== null ? v : "";
            }
        } catch (e) {
            // ignore and return empty
        }

        return "";
    }

    syncGlobals() {
        if (typeof window === "undefined") {
            return;
        }

        window.SERPAPI_API_KEY = this.cseKey || "";
        window.GOOGLE_CSE_API_KEY = this.cseKey || "";
    }

    notify(message, type = "info") {
        try {
            if (BdApi?.UI?.showToast) {
                BdApi.UI.showToast(message, {type});
                return;
            }

            if (BdApi?.showToast) {
                BdApi.showToast(message, {type});
                return;
            }
        } catch (err) {
            console.warn("GoogleGifSearch.notify:error", err);
        }

        console.log(`GoogleGifSearch.notify[${type}]`, message);
    }

    formatSerpApiError(status, message = "") {
        const lower = String(message || "").toLowerCase();

        if (status === 403) {
            if (lower.includes("serpapi") && (lower.includes("invalid") || lower.includes("missing"))) {
                return `SerpApi key is invalid or missing. ${message}`.trim();
            }

            return `SerpApi returned 403. ${message || "Check your SerpApi key and plan quota."}`;
        }

        if (status === 400) {
            return `SerpApi returned 400. ${message || "Check the API key and request parameters."}`;
        }

        if (status === 401) {
            return `SerpApi returned 401. API key is invalid or expired. ${message}`.trim();
        }

        if (message) {
            return `SerpApi returned ${status}. ${message}`;
        }

        return `SerpApi returned ${status}.`;
    }

    formatCustomSearchError(status, message = "") {
        return this.formatSerpApiError(status, message);
    }

    // BetterDiscord settings panel
    getSettingsPanel() {
        const container = document.createElement("div");
        container.style.padding = "12px";

        const title = document.createElement("div");
        title.style.fontWeight = "700";
        title.style.marginBottom = "8px";
        title.textContent = "SerpApi Google Images (optional)";

        const desc = document.createElement("div");
        desc.style.marginBottom = "12px";
        desc.style.color = "var(--text-muted, #949ba4)";
        desc.textContent = "Enter your SerpApi API key to use Google Images results instead of scraping.";

        const keyLabel = document.createElement("label");
        keyLabel.textContent = "SerpApi API Key";
        keyLabel.style.display = "block";
        keyLabel.style.marginTop = "8px";

        const keyInput = document.createElement("input");
        keyInput.type = "text";
        keyInput.style.width = "100%";
        keyInput.style.boxSizing = "border-box";
        keyInput.value = this.cseKey || "";
        keyInput.addEventListener("input", () => {
            this.cseKey = keyInput.value.trim();
            this.saveSettings();
        });

        const btnRow = document.createElement("div");
        btnRow.style.marginTop = "12px";
        btnRow.style.display = "flex";
        btnRow.style.gap = "8px";

        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.textContent = "Save";
        saveBtn.className = "google-gifs-button";
        saveBtn.addEventListener("click", () => {
            this.cseKey = keyInput.value.trim();
            this.saveSettings();
            feedback.textContent = "SerpApi settings saved.";
            feedback.style.color = "var(--text-success, #23a55a)";
            this.notify("SerpApi settings saved.");
        });

        const clearBtn = document.createElement("button");
        clearBtn.type = "button";
        clearBtn.textContent = "Clear";
        clearBtn.className = "google-gifs-clear";
        clearBtn.addEventListener("click", () => {
            keyInput.value = "";
            this.cseKey = "";
            this.saveSettings();
            feedback.textContent = "SerpApi settings cleared.";
            feedback.style.color = "var(--text-warning, #f0b232)";
            this.notify("SerpApi settings cleared.");
        });

        const testBtn = document.createElement("button");
        testBtn.type = "button";
        testBtn.textContent = "Test";
        testBtn.className = "google-gifs-test";
        testBtn.addEventListener("click", async () => {
            console.log('GoogleGifSearch.testBtn:clicked');
            const key = keyInput.value.trim();
            console.log('GoogleGifSearch.testBtn:values', {key});
            if (!key) {
                feedback.textContent = "Provide a SerpApi API key to test.";
                feedback.style.color = "var(--text-danger, #ed4245)";
                this.notify("Provide a SerpApi API key to test.", "error");
                return;
            }
            // Persist entered credentials (so test uses the same storage the plugin uses).
            this.cseKey = key;
            try {
                this.saveSettings();
            } catch (e) {
                console.warn('GoogleGifSearch.cseTest:saveFailed', e);
            }

            testBtn.disabled = true;
            feedback.textContent = "Testing SerpApi...";
            feedback.style.color = "var(--text-muted, #949ba4)";
            this.notify("Testing SerpApi...");
            try {
                const results = await this.fetchSerpApiImages("test");
                const count = Array.isArray(results) ? results.length : 0;
                if (count > 0) {
                    feedback.textContent = `SerpApi test returned ${count} results.`;
                    feedback.style.color = "var(--text-success, #23a55a)";
                    this.notify(`SerpApi test returned ${count} results.`);
                } else {
                    // Try to surface HTTP / API error details for clearer feedback
                    try {
                        const apiUrl = new URL('https://serpapi.com/search.json');
                        apiUrl.searchParams.set('engine', 'google_images');
                        apiUrl.searchParams.set('api_key', key);
                        apiUrl.searchParams.set('q', 'test');
                        apiUrl.searchParams.set('google_domain', 'google.com');
                        const language = (navigator.language || 'fr-FR').replace('_', '-').split('-');
                        apiUrl.searchParams.set('hl', (language[0] || 'fr').toLowerCase());
                        apiUrl.searchParams.set('gl', (language[1] || 'FR').toLowerCase());
                        apiUrl.searchParams.set('image_type', 'animated');
                        apiUrl.searchParams.set('safe', 'off');
                        apiUrl.searchParams.set('num', '1');

                        const resp = await this.fetchWithTimeout(apiUrl.toString(), {headers: {accept: 'application/json'}}, 10000);
                        if (resp && resp.ok) {
                            const json = await resp.json();
                            const len = (json.images_results && json.images_results.length) || 0;
                            feedback.textContent = `SerpApi test returned ${len} results.`;
                            feedback.style.color = "var(--text-success, #23a55a)";
                            this.notify(`SerpApi test returned ${len} results.`);
                        } else {
                            let msg = `HTTP ${resp ? resp.status : 'no-response'}`;
                            let apiMessage = "";
                            try {
                                if (resp && typeof resp.clone === 'function') {
                                    const respClone = resp.clone();
                                    const errJson = await respClone.json();
                                    if (errJson && errJson.error) {
                                        apiMessage = errJson.error.message || (typeof errJson.error === 'string' ? errJson.error : '');
                                    }
                                } else if (resp) {
                                    const errJson = await resp.json();
                                    if (errJson && errJson.error) {
                                        apiMessage = errJson.error.message || (typeof errJson.error === 'string' ? errJson.error : '');
                                    }
                                }
                            } catch (parseErr) {
                                console.log('GoogleGifSearch.cseTest:parseError', parseErr);
                            }
                            if (resp) {
                                msg = this.formatSerpApiError(resp.status, apiMessage);
                            }
                            feedback.textContent = `SerpApi test failed: ${msg}`;
                            feedback.style.color = "var(--text-danger, #ed4245)";
                            this.notify(`SerpApi test failed: ${msg}`, "error");
                        }
                    } catch (innerErr) {
                        console.warn('GoogleGifSearch.serpApiTest:fetchDetailsError', innerErr);
                        feedback.textContent = 'SerpApi test returned 0 results. See console for details.';
                        feedback.style.color = "var(--text-warning, #f0b232)";
                        this.notify('SerpApi test returned 0 results. See console for details.', "warning");
                    }
                }
            } catch (err) {
                console.warn("GoogleGifSearch.serpApiTest:error", err);
                feedback.textContent = "SerpApi test failed. Check console.";
                feedback.style.color = "var(--text-danger, #ed4245)";
                this.notify("SerpApi test failed. Check console.", "error");
            } finally {
                testBtn.disabled = false;
            }
        });

        btnRow.append(saveBtn, clearBtn, testBtn);

        const guide = document.createElement("div");
        guide.style.marginTop = "10px";
        guide.style.color = "var(--text-muted, #949ba4)";
        guide.innerHTML = "<small>Get a SerpApi API key from your SerpApi dashboard. Do not share your key publicly.</small>";

        const feedback = document.createElement("div");
        feedback.style.marginTop = "8px";
        feedback.style.minHeight = "18px";
        feedback.style.fontSize = "12px";
        feedback.style.color = "var(--text-muted, #949ba4)";
        feedback.textContent = "";

        container.append(title, desc, keyLabel, keyInput, btnRow, feedback, guide);
        return container;
    }
};