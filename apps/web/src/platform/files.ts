/**
 * Private file storage in OPFS, the same in the browser and in the Android WebView. Names are the
 * SHA-256 of the book, so nothing from an imported file becomes a path.
 */
export type Folder = 'books' | 'covers' | 'maps';

const folder = async (name: Folder) =>
  (await navigator.storage.getDirectory()).getDirectoryHandle(name, { create: true });

export async function writeFile(dir: Folder, name: string, data: Blob | string): Promise<void> {
  const handle = await (await folder(dir)).getFileHandle(name, { create: true });
  // The file only changes when close() succeeds, so an interrupted write leaves the old content.
  const writable = await handle.createWritable();
  try {
    await writable.write(data);
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => {});
    throw error;
  }
}

export async function readFile(dir: Folder, name: string): Promise<File | null> {
  try {
    return await (await (await folder(dir)).getFileHandle(name)).getFile();
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotFoundError') return null;
    throw error;
  }
}

export async function removeFile(dir: Folder, name: string): Promise<void> {
  try {
    await (await folder(dir)).removeEntry(name);
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error;
  }
}
