// ==UserScript==
// @name           Sidebar Tab Shortcuts
// @description    Skip Zen Essentials when navigating tabs with the keyboard.
// @include        main
// ==/UserScript==

(async () => {
  await window.delayedStartupPromise;
  const { gBrowser, ctrlTab } = window;
  const strip = gBrowser.tabContainer;
  const isSidebarTab = tab =>
    !tab.hasAttribute("zen-essential") && !tab.hasAttribute("zen-glance-tab") &&
    !tab.hasAttribute("zen-empty-tab");
  const sidebarTabs = () => gBrowser.visibleTabs.filter(isSidebarTab);
  const hasEssentials = () => gBrowser.visibleTabs.some(tab => tab.hasAttribute("zen-essential"));

  function select(tab, source) {
    if (tab) {
      const metrics = gBrowser.TabMetrics;
      gBrowser.setSelectedTab(tab, metrics.userTriggeredContext(metrics.METRIC_SOURCE[source]));
    }
  }

  // Intercept Zen's commands so remapped shortcuts work as well.
  window.addEventListener("command", event => {
    const match = /^key_select(Tab[1-8]|LastTab)$/.exec(event.target.id);
    if (!match) return;
    const tabs = sidebarTabs();
    const index = match[1] === "LastTab" ? -1 : Number(match[1].at(-1)) - 1;
    select(tabs.at(Math.min(index, tabs.length - 1)), "KEYBOARD");
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  // Zen routes sequential Ctrl+Tab and the next/previous commands here.
  const advance = strip.advanceSelectedTab;
  strip.advanceSelectedTab = function (direction, wrap, event) {
    if (!hasEssentials() || (event && /wheel|scroll/i.test(event.type))) {
      return advance.call(this, direction, wrap, event);
    }
    if (window.gZenGlanceManager?._animating) return;
    const skipPending = Services.prefs.getBoolPref("zen.tabs.ctrl-tab.ignore-pending-tabs", false);
    const eligible = tab => tab.visible && isSidebarTab(tab) &&
      !tab.disabled && !(skipPending && tab.hasAttribute("pending"));
    const start = this.ariaFocusedItem ?? gBrowser.selectedTab;
    const next = this.allTabs.includes(start) && !start.hidden
      ? this.findNextTab(start, { direction, wrap, filter: eligible })
      : (direction > 0 ? this.allTabs.find(eligible) : this.allTabs.findLast(eligible));
    if (next) this._selectNewTab(next, direction, wrap);
  };

  // The focused tab strip also uses _selectNewTab for arrows and Home/End.
  // Mouse selection has no fallback direction.
  const selectNewTab = strip._selectNewTab;
  strip._selectNewTab = function (tab, direction, wrap) {
    if (direction && tab?.hasAttribute("zen-essential")) {
      tab = this.findNextTab(tab, {
        direction, wrap, filter: item => item.visible && !item.disabled && isSidebarTab(item),
      });
      if (!tab) return;
    }
    return selectNewTab.call(this, tab, direction, wrap);
  };

  // The recent-tab switcher maintains its own ordered list. Keep its previews
  // and pending-tab preference, and restrict the candidates to this workspace.
  const tabList = Object.getOwnPropertyDescriptor(ctrlTab, "tabList");
  Object.defineProperty(ctrlTab, "tabList", {
    ...tabList,
    get() {
      const visible = new Set(sidebarTabs());
      return tabList.get.call(this).filter(tab => visible.has(tab));
    },
  });

  const onKeyDown = ctrlTab.onKeyDown;
  ctrlTab.onKeyDown = function (event) {
    if (!this.isOpen && !event.shiftKey && !event.defaultPrevented &&
        ShortcutUtils.getSystemActionForEvent(event) === ShortcutUtils.CYCLE_TABS &&
        !this.KeyboardLockUtils.mustWaitForKeyboardLockRequestedReply(event)) {
      const recent = this.tabList;
      // Zen's two-tab fast path reads unfiltered visibleTabs. Its preview
      // also assumes the selected tab is the first entry, even on an Essential.
      if (recent.length <= 2 || !recent.includes(gBrowser.selectedTab)) {
        event.preventDefault();
        event.stopPropagation();
        select(recent.find(tab => tab !== gBrowser.selectedTab), "CTRL_TAB");
        return;
      }
    }
    return onKeyDown.call(this, event);
  };
})();
