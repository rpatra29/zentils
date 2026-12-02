// ==UserScript==
// @name           Google Account Aliases
// @description    Open Gmail and Drive from Zen's address bar using shared account aliases.
// @include        main
// ==/UserScript==

(async () => {
  await window.delayedStartupPromise;

  const preference = "zentils.google-account-aliases";
  const destinations = new Map([
    ["gmail", "https://mail.google.com/mail/"],
    ["drive", "https://drive.google.com/drive/my-drive"],
  ]);
  const aliasPattern = /^[a-z][a-z0-9-]{0,31}$/;
  const emailPattern = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
  const promptTitle = "Zentils · Google Account Aliases";

  function readAliases() {
    try {
      return new Map(Object.entries(JSON.parse(Services.prefs.getStringPref(preference, "{}"))));
    } catch {
      return new Map();
    }
  }

  function writeAliases(aliases) {
    Services.prefs.setStringPref(preference, JSON.stringify(Object.fromEntries(aliases)));
  }

  function gmailAccount() {
    const browser = window.gBrowser.selectedBrowser;
    const address = URL.parse(browser.currentURI.spec);
    if (address?.origin !== "https://mail.google.com" || !address.pathname.startsWith("/mail/")) {
      return "";
    }
    // Gmail commonly ends tab titles with " - email@example.com - Gmail".
    return browser.contentTitle.match(/ - ([^\s]+@[^\s]+) - Gmail$/i)?.[1] ?? "";
  }

  function saveAlias(requestedAlias) {
    const emailField = { value: gmailAccount() };
    if (!Services.prompt.prompt(window, promptTitle, "Confirm your Google account email.", emailField, null, {})) {
      return;
    }

    const email = emailField.value.trim();
    if (!emailPattern.test(email)) {
      Services.prompt.alert(window, promptTitle, "Enter a valid Google account email.");
      return;
    }

    const domain = email.split("@")[1].toLowerCase();
    const suggestion = domain.endsWith(".edu") ? "school" : domain === "gmail.com" ? "personal" : "work";
    const aliasField = { value: requestedAlias || suggestion };
    if (!Services.prompt.prompt(window, promptTitle, `Save ${email} under which alias?`, aliasField, null, {})) {
      return;
    }

    const alias = aliasField.value.trim().toLowerCase();
    if (!aliasPattern.test(alias) || alias === "save" || alias === "forget") {
      Services.prompt.alert(window, promptTitle, "Choose an alias starting with a letter and using up to 32 letters, numbers, or hyphens. Save and forget are reserved.");
      return;
    }

    const current = readAliases();
    const existing = current.get(alias);
    if (existing && existing !== email &&
        !Services.prompt.confirm(window, promptTitle, `Replace ${alias} (${existing}) with ${email}?`)) {
      return;
    }

    current.set(alias, email);
    writeAliases(current);
  }

  function openAccount(service, email) {
    const chooser = new URL("https://accounts.google.com/AccountChooser");
    chooser.searchParams.set("Email", email);
    chooser.searchParams.set("continue", destinations.get(service));
    window.openTrustedLinkIn(chooser.href, "tab", { inBackground: false });
  }

  function onAddressBarKey(event) {
    const urlbar = window.gURLBar;
    if (event.target !== urlbar?.inputField || event.key !== "Enter" || event.isComposing ||
        event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }

    const [service, command, argument, extra] = urlbar.inputField.value.trim().toLowerCase().split(/\s+/);
    if (!destinations.has(service) || !command || extra) return;

    const save = service === "gmail" && command === "save" && (!argument || aliasPattern.test(argument));
    const forget = service === "gmail" && command === "forget" && aliasPattern.test(argument ?? "");
    const email = !argument && aliasPattern.test(command) ? readAliases().get(command) : null;
    if (!save && !forget && !(typeof email === "string" && emailPattern.test(email))) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    urlbar.handleRevert();

    if (save) {
      saveAlias(argument);
    } else if (forget) {
      const aliases = readAliases();
      if (aliases.has(argument) &&
          Services.prompt.confirm(window, promptTitle, `Forget the alias ${argument}?`)) {
        const current = readAliases();
        current.delete(argument);
        writeAliases(current);
      }
    } else {
      openAccount(service, email);
    }
  }

  window.addEventListener("keydown", onAddressBarKey, true);
})();
