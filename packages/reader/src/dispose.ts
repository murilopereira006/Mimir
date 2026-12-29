/**
 * Releases a foliate view before discarding it. Removing the element is not enough: its paginator keeps
 * observing the body of the removed iframe, and Chromium then raises "ResizeObserver loop completed with
 * undelivered notifications" on every frame.
 */
export function disposeView(view: { close(): void; remove(): void } | null | undefined): void {
  if (!view) return;
  try {
    view.close();
  } catch (error) {
    // A view whose book failed to open has nothing loaded to release; it must still be removed.
    console.warn('Could not close the previous book', error);
  } finally {
    view.remove();
  }
}
