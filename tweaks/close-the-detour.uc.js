// ==UserScript==
// @name           Close the Detour
// @description    Type ctd to review and close tabs opened from the current tab.
// @include        main
// ==/UserScript==

(async () => {
  await window.delayedStartupPromise;

  const browser = window.gBrowser;
  const title = "Zentils · Close the Detour";

  function descendantsOf(source) {
    const tabs = window.gZenWorkspaces?.allStoredTabs ?? browser.tabs;
    return [...new Set(tabs)].filter(tab => {
      if (tab === source || tab.closing || !tab.linkedBrowser || tab.pinned ||
          tab.hasAttribute("zen-essential") || tab.hasAttribute("zen-empty-tab") ||
          tab.hasAttribute("zen-glance-tab")) return false;

      const seen = new Set([tab]);
      for (let opener = tab.openerTab; opener && !seen.has(opener); opener = opener.openerTab) {
        if (opener === source) return true;
        // Stay within the current window, including when an opener moved away.
        if (opener.ownerDocument !== source.ownerDocument) return false;
        seen.add(opener);
      }
      return false;
    });
  }

  function closeDetour() {
    const source = browser.selectedTab;
    const urlbar = window.gURLBar;
    urlbar.handleRevert();
    urlbar._zenHandleUrlbarClose?.(true, true);
    urlbar.view.close({ elementPicked: true });
    urlbar.blur();

    const candidates = descendantsOf(source);
    if (!candidates.length) {
      Services.prompt.alert(window, title, "No detour tabs found. Run ctd from the tab where you started.");
      return;
    }

    const count = candidates.length;
    const names = candidates.slice(0, 8).map(tab =>
      "• " + (tab.label || "Untitled tab").replace(/\s+/g, " ").slice(0, 100)
    );
    if (count > names.length) names.push(`… and ${count - names.length} more`);
    const sourceName = (source.label || "this tab").replace(/\s+/g, " ").slice(0, 100);
    const prompt = Services.prompt;
    const flags = prompt.BUTTON_POS_0 * prompt.BUTTON_TITLE_IS_STRING +
      prompt.BUTTON_POS_1 * prompt.BUTTON_TITLE_CANCEL + prompt.BUTTON_POS_1_DEFAULT;
    const button = prompt.confirmEx(window, title,
      `Close ${count} ${count === 1 ? "tab" : "tabs"} opened from “${sourceName}”?\n\n${names.join("\n")}`,
      flags, count === 1 ? "Close Tab" : "Close Tabs", null, null, null, {});
    if (button !== 0 || browser.selectedTab !== source || source.closing) return;

    // The dialog can spin the event loop. Close only the reviewed tabs that
    // still qualify after confirmation.
    const eligible = new Set(descendantsOf(source));
    const confirmed = candidates.filter(tab => eligible.has(tab));
    if (confirmed.length) browser.removeTabs(confirmed, { closeWindowWithLastTab: false });
  }

  const isCommand = value => value.trim().toLowerCase() === "ctd";

  window.addEventListener("keydown", event => {
    const urlbar = window.gURLBar;
    if (event.target !== urlbar?.inputField || event.key !== "Enter" || event.isComposing ||
        event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        !isCommand(urlbar.inputField.value)) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    closeDetour();
  }, true);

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
  const name = `ZentilsCloseDetour-${crypto.randomUUID()}`;
  const provider = new class extends UrlbarProvider {
    get name() { return name; }
    get type() { return UrlbarShared.PROVIDER_TYPE.HEURISTIC; }

    async isActive(query, controller) {
      return controller?.browserWindow === window && !query.searchMode && isCommand(query.searchString);
    }

    getPriority() { return 10; }

    async startQuery(query, add) {
      add(this, new UrlbarResult({
        type: UrlbarShared.RESULT_TYPE.OMNIBOX,
        source: UrlbarShared.RESULT_SOURCE.ADDON,
        heuristic: true,
        payload: {
          title: "Zentils · Close the detour",
          content: "Review",
          keyword: "ctd",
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
    if (options.result?.providerName !== name) return pickResult.call(this, options);
    closeDetour();
  };
  window.addEventListener("unload", () => manager.unregisterProvider(provider), { once: true });
})();
