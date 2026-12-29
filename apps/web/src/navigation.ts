/** The reader is a history entry, so the browser and Android back buttons leave it. */
let cameFromLibrary = false;

export function openReader(fileId: string): void {
  cameFromLibrary = true;
  location.hash = `#/read/${fileId}`;
}

export function closeReader(): void {
  if (cameFromLibrary) {
    cameFromLibrary = false;
    history.back();
  } else {
    // Opened directly on a book: there is no library entry to go back to.
    history.replaceState(null, '', location.pathname + location.search);
    dispatchEvent(new HashChangeEvent('hashchange'));
  }
}
