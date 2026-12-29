/** Hands a generated file to the user: a download on the web, "save as" on Android. */
import { Capacitor, registerPlugin } from '@capacitor/core';

interface MimirFiles {
  save(options: { name: string; mime: string; text: string }): Promise<{ saved: boolean }>;
}

let plugin: MimirFiles | null = null;

/** False when the user gave up choosing where to save. */
export async function saveText(name: string, mime: string, text: string): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    plugin ??= registerPlugin<MimirFiles>('MimirFiles');
    return (await plugin.save({ name, mime, text })).saved;
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
