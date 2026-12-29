import { t } from '../i18n.ts';
import { saveText } from '../platform/save.ts';

/** Writes an export and returns what to tell the user; empty when they gave up. */
export async function exportFile(name: string, mime: string, content: () => Promise<string> | string): Promise<string> {
  try {
    return (await saveText(name, mime, await content())) ? t.saved : '';
  } catch (error) {
    console.error('Export failed', error);
    return t.exportFailed;
  }
}
