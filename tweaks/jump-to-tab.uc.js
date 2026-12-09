// ==UserScript==
// @name           Jump to Tab
// @description    Type jump followed by a title or URL to focus an open tab.
// @include        main
// ==/UserScript==

(async () => {
  await window.delayedStartupPromise;

  function findTabs(query) {
    const terms = query.toLowerCase().split(/\s+/);
    const workspaces = window.gZenWorkspaces;
    const tabs = workspaces?.allStoredTabs ?? window.gBrowser.tabs;
    return Array.from(new Set(tabs)).filter(tab => {
      if (tab.closing || !tab.linkedBrowser ||
          tab.hasAttribute("zen-essential") || tab.hasAttribute("zen-empty-tab") ||
          tab.hasAttribute("zen-glance-tab")) return false;

      const address = URL.parse(tab.linkedBrowser.currentURI?.spec ?? "");
      if (!address || address.href === "about:blank") return false;
      const text = `${tab.label} ${address.host}${address.pathname}`.toLowerCase();
      return terms.every(term => text.includes(term));
    });
  }

  async function jump(query) {
    const candidates = findTabs(query);
    if (!candidates.length) {
      Services.prompt.alert(window, "Zentils · Jump to Tab", "No open tabs match.");
      return;
    }

    let target = candidates[0];
    if (candidates.length > 1) {
      const labels = candidates.map(tab => {
        const address = new URL(tab.linkedBrowser.currentURI.spec);
        return `${tab.label} · ${address.host}${address.pathname}`;
      });
      const selected = { value: 0 };
      if (!Services.prompt.select(window, "Zentils · Jump to Tab",
        "Choose an open tab.", labels, selected)) return;
      target = candidates[selected.value];
    }

    if (!target || target.closing || !target.linkedBrowser) return;
    if (window.gZenWorkspaces?.switchTabIfNeeded) {
      await window.gZenWorkspaces.switchTabIfNeeded(target);
    } else {
      window.gBrowser.selectedTab = target;
    }
  }

  window.addEventListener("keydown", event => {
    const urlbar = window.gURLBar;
    if (event.target !== urlbar?.inputField || event.key !== "Enter" || event.isComposing ||
        event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const command = /^jump\s+(.+)$/i.exec(urlbar.inputField.value.trim());
    if (!command) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    urlbar.handleRevert();
    urlbar._zenHandleUrlbarClose?.(true, true);
    urlbar.view.close({ elementPicked: true });
    urlbar.blur();
    void jump(command[1]);
  }, true);
})();
