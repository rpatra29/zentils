// ==UserScript==
// @name           Site-first Shortcuts
// @description    Give selected websites first use of specific browser shortcuts.
// @include        main
// ==/UserScript==

(async () => {
  await window.delayedStartupPromise;

  const { AppConstants } = ChromeUtils.importESModule(
    "resource://gre/modules/AppConstants.sys.mjs"
  );
  const isMac = AppConstants.platform === "macosx";
  const rules = [
    {
      origin: "https://docs.google.com",
      path: /^\/document\/(?:u\/\d+\/)?d\//,
      key: "c",
      modifiers: ["accel", "shift"],
      browserKeys: [
        "zen-copy-url",
        "key_copyTabURL",
        isMac ? "key_inspectorMac" : "key_inspector",
      ],
    },
  ];

  const browser = window.gBrowser;
  const mainKeyset = document.getElementById("mainKeyset");
  const keyIds = new Set(rules.flatMap(rule => rule.browserKeys));
  const originalAttributes = new Map();

  function matchesBinding(element, rule) {
    const modifiers = (element.getAttribute("modifiers") ?? "").split(/[\s,]+/);
    const normalize = modifier => modifier === "accel" ? (isMac ? "meta" : "control") : modifier;
    return element.getAttribute("key")?.toLowerCase() === rule.key &&
      modifiers.length === rule.modifiers.length &&
      rule.modifiers.every(modifier => modifiers.map(normalize).includes(normalize(modifier)));
  }

  function updateShortcuts() {
    const address = URL.parse(browser.currentURI.spec);
    const active = rules.filter(rule =>
      address?.origin === rule.origin && rule.path.test(address.pathname)
    );

    for (const [element, attributes] of originalAttributes) {
      if (element.isConnected && active.some(rule =>
        rule.browserKeys.includes(element.id) && matchesBinding(element, rule)
      )) continue;

      for (const [name, value] of attributes) {
        if (value === null) element.removeAttribute(name);
        else element.setAttribute(name, value);
      }
      originalAttributes.delete(element);
    }

    for (const id of keyIds) {
      const element = document.getElementById(id);
      if (!element || originalAttributes.has(element)) continue;
      if (!active.some(rule => rule.browserKeys.includes(id) && matchesBinding(element, rule))) {
        continue;
      }

      originalAttributes.set(element, ["disabled", "reserved"].map(name =>
        [name, element.getAttribute(name)]
      ));
      element.setAttribute("reserved", "false");
      element.setAttribute("disabled", "true");
    }
  }

  const observer = new MutationObserver(() => {
    observeBindings();
    updateShortcuts();
  });

  function observeBindings() {
    observer.observe(mainKeyset.parentNode, { childList: true });
    for (const id of keyIds) {
      const element = document.getElementById(id);
      if (element) observer.observe(element, { attributeFilter: ["key", "modifiers"] });
    }
  }

  const progress = {
    onLocationChange(changedBrowser, webProgress) {
      if (webProgress.isTopLevel && changedBrowser === browser.selectedBrowser) {
        updateShortcuts();
      }
    },
  };

  observeBindings();
  browser.addTabsProgressListener(progress);
  browser.tabContainer.addEventListener("TabSelect", updateShortcuts);
  window.addEventListener("unload", () => {
    observer.disconnect();
    browser.removeTabsProgressListener(progress);
  }, { once: true });
  updateShortcuts();
})();
