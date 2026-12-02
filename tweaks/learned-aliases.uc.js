// ==UserScript==
// @name           Learned Aliases
// @description    Learn shortcuts from repeated navigation on a site you choose.
// @include        main
// ==/UserScript==

(async () => {
  await window.delayedStartupPromise;

  const { PrivateBrowsingUtils } = ChromeUtils.importESModule(
    "resource://gre/modules/PrivateBrowsingUtils.sys.mjs"
  );
  if (PrivateBrowsingUtils.isWindowPrivate(window)) return;

  const pref = "zentils.learned-aliases";
  const title = "Zentils · Learned Aliases";
  const dwellMs = 4000;
  const maxGapMs = 120000;
  const maxPages = 4;
  const maxRoutes = 100;
  const minRuns = 2;
  const aliasPattern = /^[a-z][a-z0-9-]{2,31}$/;
  const browser = window.gBrowser;
  let trail = [];
  let trailRevision;
  let timer;

  function read() {
    try {
      return JSON.parse(Services.prefs.getStringPref(pref, "{}")) ?? {};
    } catch {
      return {};
    }
  }

  function write(state) {
    Services.prefs.setStringPref(pref, JSON.stringify(state));
  }

  function resetTrail() {
    clearTimeout(timer);
    trail = [];
    trailRevision = undefined;
  }

  function pageAddress(spec, origin) {
    const url = URL.parse(spec);
    if (!url || url.origin !== origin) return null;

    // Keep stable paths. Discard query strings and fragments, which can
    // contain search terms, temporary credentials, or document state.
    return url.origin + url.pathname;
  }

  function updateTitle(selectedBrowser) {
    const page = trail.at(-1);
    if (!page || page.url !== pageAddress(selectedBrowser.currentURI.spec, read().origin)) return;
    const label = selectedBrowser.contentTitle?.trim();
    if (label && label !== page.previousTitle) page.title = label.slice(0, 120);
  }

  function recordRoute(selectedBrowser) {
    const state = read();
    const last = trail.at(-1);
    if (trail.length < 2 || state.revision !== trailRevision ||
        selectedBrowser !== browser.selectedBrowser ||
        last.url !== pageAddress(selectedBrowser.currentURI.spec, state.origin)) return;

    updateTitle(selectedBrowser);
    const pages = trail.map(({ url, title }) => ({ url, title }));
    const routeId = JSON.stringify(pages.map(page => page.url));
    const routes = state.routes ?? [];
    const index = routes.findIndex(route => route.id === routeId);
    const count = index === -1 ? 1 : routes.splice(index, 1)[0].count + 1;
    routes.push({ id: routeId, pages, count });
    state.routes = routes.slice(-maxRoutes);
    write(state);
  }

  function visit(selectedBrowser, spec, starting = false) {
    const state = read();
    const url = pageAddress(spec, state.origin);
    if (!url) {
      resetTrail();
      return;
    }

    const now = Date.now();
    const previous = trail.at(-1);
    if (state.revision !== trailRevision || now - previous?.time > maxGapMs) resetTrail();
    if (trail.at(-1)?.url === url) return;
    if (trail.some(page => page.url === url)) resetTrail();

    clearTimeout(timer);
    trailRevision = state.revision;
    const pageTitle = selectedBrowser.contentTitle?.trim() ?? "";
    trail.push({
      url,
      title: starting ? pageTitle.slice(0, 120) : "",
      previousTitle: previous?.title,
      time: now,
    });
    if (trail.length > maxPages) trail.shift();
    timer = setTimeout(() => recordRoute(selectedBrowser), dwellMs);
  }

  function selectTab() {
    resetTrail();
    const selected = browser.selectedBrowser;
    visit(selected, selected.currentURI.spec, true);
  }

  function formatTree(routes) {
    const root = new Map();
    for (const route of routes) {
      let level = root;
      for (const page of route.pages) {
        if (!level.has(page.url)) {
          level.set(page.url, { title: page.title, children: new Map(), ends: 0 });
        }
        const node = level.get(page.url);
        if (page.title) node.title = page.title;
        level = node.children;
        if (page === route.pages.at(-1)) node.ends += route.count;
      }
    }

    const lines = [];
    function append(level, indent) {
      const entries = [...level];
      entries.forEach(([url, node], index) => {
        const last = index === entries.length - 1;
        const path = new URL(url).pathname;
        const label = node.title ? `${node.title} · ${path}` : path;
        lines.push(indent + (last ? "└─ " : "├─ ") + label +
          (node.ends ? ` [${node.ends} endings]` : ""));
        append(node.children, indent + (last ? "   " : "│  "));
      });
    }
    append(root, "");
    return lines;
  }

  function suggestedRoutes(state) {
    const repeated = (state.routes ?? []).filter(route => route.count >= minRuns);
    const approved = new Set(Object.values(state.aliases ?? {}));
    const choices = new Map();
    for (const route of repeated) {
      // A route ending at a course landing page is a prefix of the longer
      // route to its assignments, even after the longer route is approved.
      const hasDeeperRoute = repeated.some(other => other.pages.length > route.pages.length &&
        route.pages.every((page, index) => page.url === other.pages[index].url));
      const destination = route.pages.at(-1).url;
      if (hasDeeperRoute || approved.has(destination)) continue;

      const previous = choices.get(destination);
      if (!previous || route.count > previous.count) choices.set(destination, route);
    }
    return [...choices.values()].sort((a, b) => b.count - a.count);
  }

  function openPage(url) {
    resetTrail();
    window.openTrustedLinkIn(url, "tab", { inBackground: false });
  }

  function approveSuggestion(state) {
    const choices = suggestedRoutes(state);
    if (!choices.length) {
      Services.prompt.alert(window, title, "No new suggestions. Repeat a route to teach Zentils another destination.");
      return;
    }

    const labels = choices.map(({ pages, count }) =>
      pages.map(page => page.title || new URL(page.url).pathname).join(" → ") +
      ` · ${new URL(pages.at(-1).url).pathname} (${count} runs)`
    );
    const selected = { value: 0 };
    if (!Services.prompt.select(window, title, "Choose a route to approve.", labels, selected)) return;

    const destination = choices[selected.value].pages.at(-1);
    const field = { value: "" };
    if (!Services.prompt.prompt(window, title,
      `Type an alias for ${destination.title || new URL(destination.url).pathname}.`, field, null, {})) return;

    const alias = field.value.trim().toLowerCase();
    if (!aliasPattern.test(alias)) {
      Services.prompt.alert(window, title, "Use 3–32 letters, numbers, or hyphens, starting with a letter.");
      return;
    }

    const current = read();
    if (current.revision !== state.revision) return;

    const aliases = current.aliases ?? {};
    if (Object.hasOwn(aliases, alias)) {
      Services.prompt.alert(window, title, `“${alias}” is already in use.`);
      return;
    }
    if (Object.values(aliases).includes(destination.url)) return;
    current.aliases = { ...aliases, [alias]: destination.url };
    write(current);
  }

  const commandLabels = {
    site: "Start learning on this site",
    suggested: "Review suggested aliases",
    debug: "Show navigation tree",
    clear: "Clear learned routes and aliases",
  };

  function findAction(input) {
    const term = input.trim().toLowerCase();
    const command = /^learn (site|suggested|debug|clear)$/.exec(term)?.[1];
    const state = read();
    if (command) return { command, state, label: commandLabels[command] };
    if (!aliasPattern.test(term) || !state.aliases || !Object.hasOwn(state.aliases, term)) return null;
    const url = state.aliases[term];
    return pageAddress(url, state.origin) === url ? { url, label: `Open ${term}` } : null;
  }

  function executeAction({ command, state, url }) {
    const urlbar = window.gURLBar;
    urlbar.handleRevert();
    // Mark the floating new-tab session as completed so Zen drops its
    // remembered search text before the next Cmd/Ctrl+T.
    urlbar._zenHandleUrlbarClose?.(true, true);
    urlbar.view.close({ elementPicked: true });
    urlbar.blur();

    if (command === "site") {
      const url = URL.parse(browser.currentURI.spec);
      if (url?.protocol !== "https:") {
        Services.prompt.alert(window, title, "Open your Canvas site first, then type learn site.");
      } else if (url.origin === state.origin) {
        Services.prompt.alert(window, title, `Already learning on ${url.origin}.`);
      } else if (Services.prompt.confirm(window, title,
        `Learn navigation on ${url.origin}?${state.origin ? " This replaces the previous site's learned routes and aliases." : ""}`)) {
        write({ origin: url.origin, revision: crypto.randomUUID(), routes: [], aliases: {} });
        selectTab();
      }
    } else if (command === "suggested") {
      approveSuggestion(state);
    } else if (command === "debug") {
      const lines = formatTree(state.routes ?? []);
      const header = state.origin ? `Learned paths for ${state.origin}` : "Open Canvas and type learn site to start.";
      if (lines.length) console.info("[Zentils] " + [header, ...lines].join("\n"));
      const preview = lines.slice(0, 28);
      if (lines.length > preview.length) preview.push("… Full tree in the Browser Console.");
      Services.prompt.alert(window, title, [header, ...preview].join("\n") +
        (state.origin && !lines.length ? "\nNo routes recorded yet." : ""));
    } else if (command === "clear") {
      if (Services.prompt.confirm(window, title, "Clear all learned routes and aliases and turn learning off?")) {
        Services.prefs.clearUserPref(pref);
        resetTrail();
      }
    } else {
      openPage(url);
    }
  }

  function onKey(event) {
    const urlbar = window.gURLBar;
    if (event.target !== urlbar?.inputField || event.key !== "Enter" || event.isComposing ||
        event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const action = findAction(urlbar.inputField.value);
    if (!action) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    executeAction(action);
  }

  function registerActionResults() {
    const { UrlbarProvider } = ChromeUtils.importESModule(
      "moz-src:///browser/components/urlbar/UrlbarUtils.sys.mjs"
    );
    const { ProvidersManager } = ChromeUtils.importESModule(
      "moz-src:///browser/components/urlbar/UrlbarProvidersManager.sys.mjs"
    );
    const { UrlbarShared } = ChromeUtils.importESModule(
      "chrome://browser/content/urlbar/UrlbarShared.mjs"
    );
    const { UrlbarResult } = ChromeUtils.importESModule(
      "chrome://browser/content/urlbar/UrlbarResult.mjs"
    );
    const name = `ZentilsLearnedAliases-${crypto.randomUUID()}`;
    const provider = new class extends UrlbarProvider {
      get name() { return name; }
      get type() { return UrlbarShared.PROVIDER_TYPE.HEURISTIC; }

      async isActive(query, controller) {
        return controller?.browserWindow === window && !query.isPrivate &&
          !query.searchMode && !!findAction(query.searchString);
      }

      getPriority() { return 10; }

      async startQuery(query, add) {
        const action = findAction(query.searchString);
        if (!action) return;
        add(this, new UrlbarResult({
          type: UrlbarShared.RESULT_TYPE.OMNIBOX,
          source: UrlbarShared.RESULT_SOURCE.ADDON,
          heuristic: true,
          payload: {
            title: `Zentils · ${action.label}`,
            content: "Run",
            keyword: query.searchString,
            icon: UrlbarShared.ICON.EXTENSION,
          },
        }));
      }
    }();

    const manager = ProvidersManager.getInstanceForSap("urlbar");
    manager.registerProvider(provider);
    const urlbar = window.gURLBar;
    const pickResult = urlbar.pickResult;
    urlbar.pickResult = function (options) {
      if (options.result.providerName !== name) return pickResult.call(this, options);
      const action = findAction(options.result.payload.keyword);
      if (action) executeAction(action);
    };
    window.addEventListener("unload", () => manager.unregisterProvider(provider), { once: true });
  }

  const progress = {
    onLocationChange(selectedBrowser, webProgress, request, location, flags) {
      if (webProgress.isTopLevel && selectedBrowser === browser.selectedBrowser &&
          !(flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_ERROR_PAGE)) {
        visit(selectedBrowser, location.spec);
      }
    },
  };

  browser.addTabsProgressListener(progress);
  browser.tabContainer.addEventListener("TabSelect", selectTab);
  browser.tabContainer.addEventListener("TabAttrModified", event => {
    if (event.target === browser.selectedTab && event.detail.changed.includes("label")) {
      updateTitle(browser.selectedBrowser);
    }
  });
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("unload", () => {
    resetTrail();
    browser.removeTabsProgressListener(progress);
  }, { once: true });
  selectTab();
  registerActionResults();
})();
