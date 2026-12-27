// Properties for the Saku web vault page (site/index.html).
//
// The page promises a vault that is either locked or open, never half of each;
// that nothing it opens is written to browser storage; that a wrong password
// leaves it closed; and that the page talks only to its own site.
import { always, extract } from "@antithesishq/bombadil";

export * from "@antithesishq/bombadil/browser/defaults";

const view = extract((state) => {
  const locked = state.document.getElementById("locked");
  const unlocked = state.document.getElementById("unlocked");
  const list = state.document.getElementById("list");
  const detail = state.document.getElementById("detail");
  return {
    lockedHidden: locked === null ? null : (locked as HTMLElement).hidden,
    unlockedHidden: unlocked === null ? null : (unlocked as HTMLElement).hidden,
    listItems: list === null ? -1 : list.children.length,
    detailHidden: detail === null ? null : (detail as HTMLElement).hidden,
    vaultName: state.document.getElementById("vname")?.textContent?.trim() ?? "",
    error: state.document.getElementById("err")?.textContent?.trim() ?? "",
  };
});

// "Nothing is saved in the browser": no local or session storage at all.
const browserStorageEntries = extract(
  (state) => state.window.localStorage.length + state.window.sessionStorage.length,
);

// "The page loads no outside scripts and can only contact its own site."
const foreignResources = extract((state) =>
  state.window.performance
    .getEntriesByType("resource")
    .map((entry) => entry.name)
    .filter((url) => !url.startsWith(state.window.location.origin)).length,
);

// The two sections are exclusive: one is open, the other is shut, always.
export const one_section_at_a_time = always(() => {
  const v = view.current;
  if (v.lockedHidden === null || v.unlockedHidden === null) return true;
  return v.lockedHidden !== v.unlockedHidden;
});

// A locked vault shows no entries: the list is empty whenever the lock screen is up.
export const no_entries_while_locked = always(() => {
  const v = view.current;
  return v.unlockedHidden !== true || v.listItems === 0;
});

// "Wrong password, or not a KeePass file.": an error on screen means the vault
// did not open.
export const an_error_keeps_the_vault_closed = always(() => {
  const v = view.current;
  return v.error === "" || v.unlockedHidden === true;
});

// The detail form belongs to an open vault and goes away with it.
export const the_detail_form_closes_with_the_vault = always(() => {
  const v = view.current;
  return v.detailHidden !== false || v.unlockedHidden === false;
});

// An open vault always names itself.
export const an_open_vault_shows_its_name = always(() => {
  const v = view.current;
  return v.unlockedHidden !== false || v.vaultName !== "";
});

export const nothing_is_written_to_browser_storage = always(
  () => browserStorageEntries.current === 0,
);

export const the_page_talks_only_to_its_own_site = always(
  () => foreignResources.current === 0,
);
