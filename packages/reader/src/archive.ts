/** EPUB import validation (SECURITY 2.3). Nothing is written to disk and nothing is rendered here. */
import { BlobReader, configure, type Entry, ZipReader } from '@zip.js/zip.js';

export interface Limits {
  archiveBytes: number;
  totalBytes: number;
  entries: number;
  ratio: number;
  ratioFloorBytes: number;
  xhtmlBytes: number;
}

export const DEFAULT_LIMITS: Limits = {
  archiveBytes: 200 * 2 ** 20,
  totalBytes: 2 ** 30,
  entries: 10_000,
  ratio: 200,
  ratioFloorBytes: 2 ** 20,
  xhtmlBytes: 20 * 2 ** 20,
};

export type ImportErrorCode = 'not-epub' | 'too-large' | 'unsafe' | 'drm' | 'corrupt';
export type ArchiveProblem = string;

export class ImportError extends Error {
  constructor(
    readonly code: ImportErrorCode,
    readonly detail: ArchiveProblem = code,
  ) {
    super(`${code}: ${detail}`);
    this.name = 'ImportError';
  }
}

// Embedded font obfuscation is part of the EPUB standard and is not DRM.
const FONT_OBFUSCATION = new Set(['http://www.idpf.org/2008/embedding', 'http://ns.adobe.com/pdf/enc#RC']);
const XML_NAME = /\.(x?html?|xml|opf|ncx|svg)$/i;
const DOCUMENT_NAME = /\.x?html?$/i;

export function checkEntry(entry: Entry, names: Set<string>, limits: Limits): void {
  const { filename: name, uncompressedSize: size, compressedSize } = entry;
  if (name.startsWith('/') || name.includes('\\') || /^[a-z]:/i.test(name) || name.split('/').includes('..')) {
    throw new ImportError('unsafe', `unsafe path: ${name}`);
  }
  if (names.has(name)) throw new ImportError('unsafe', `duplicate name: ${name}`);
  names.add(name);
  // Unix mode in the upper bits of the external attributes; 0o120000 is a symbolic link.
  if (((entry.externalFileAttributes >>> 16) & 0o170000) === 0o120000) {
    throw new ImportError('unsafe', `symbolic link: ${name}`);
  }
  if (entry.encrypted) throw new ImportError('drm', `encrypted entry: ${name}`);
  if (size > limits.ratioFloorBytes && size / Math.max(1, compressedSize) > limits.ratio) {
    throw new ImportError('unsafe', `compression ratio: ${name}`);
  }
  if (DOCUMENT_NAME.test(name) && size > limits.xhtmlBytes) throw new ImportError('too-large', `document: ${name}`);
}

/** Decompresses one entry, stopping as soon as it exceeds its declared size, which is not trusted. */
async function inflate(entry: Entry, keep: boolean): Promise<string> {
  if (entry.directory) return '';
  const decoder = new TextDecoder();
  let seen = 0;
  let text = '';
  const sink = new WritableStream<Uint8Array>({
    write(chunk) {
      seen += chunk.byteLength;
      if (seen > entry.uncompressedSize) throw new ImportError('unsafe', `size mismatch: ${entry.filename}`);
      if (keep) text += decoder.decode(chunk, { stream: true });
    },
  });
  try {
    await entry.getData(sink, { checkSignature: true });
  } catch (error) {
    if (error instanceof ImportError) throw error;
    throw new ImportError('corrupt', `${entry.filename}: ${String(error)}`);
  }
  return keep ? text + decoder.decode() : '';
}

export function hasDrm(encryptionXml: string): boolean {
  const algorithms = [...encryptionXml.matchAll(/EncryptionMethod[^>]*Algorithm\s*=\s*(["'])(.*?)\1/g)].map(
    (m) => m[2],
  );
  const encrypted = (encryptionXml.match(/<(\w+:)?EncryptedData[\s>]/g) ?? []).length;
  return encrypted > 0 && (algorithms.length < encrypted || algorithms.some((a) => !FONT_OBFUSCATION.has(a ?? '')));
}

/** Throws ImportError when the file must not be opened. */
export async function validateEpub(file: Blob, limits: Limits = DEFAULT_LIMITS): Promise<void> {
  if (file.size > limits.archiveBytes) throw new ImportError('too-large', 'archive');
  configure({ useWebWorkers: false });
  const reader = new ZipReader(new BlobReader(file));
  try {
    let entries: Entry[];
    try {
      entries = await reader.getEntries();
    } catch (error) {
      // zip.js itself refuses names that would escape the archive.
      const unsafe = String(error).includes('Unsafe filename');
      throw new ImportError(unsafe ? 'unsafe' : 'not-epub', String(error));
    }
    if (entries.length > limits.entries) throw new ImportError('too-large', 'too many entries');
    const names = new Set<string>();
    let total = 0;
    for (const entry of entries) {
      checkEntry(entry, names, limits);
      total += entry.uncompressedSize;
      if (total > limits.totalBytes) throw new ImportError('too-large', 'uncompressed total');
    }
    if (!names.has('META-INF/container.xml')) throw new ImportError('not-epub', 'no container.xml');
    if (names.has('META-INF/rights.xml')) throw new ImportError('drm', 'rights.xml');
    for (const entry of entries) {
      const xml = XML_NAME.test(entry.filename);
      const text = await inflate(entry, xml);
      if (xml && /<!ENTITY\s+(%\s+)?[\w.-]+\s+(SYSTEM|PUBLIC)\s/i.test(text)) {
        throw new ImportError('unsafe', `external entity: ${entry.filename}`);
      }
      if (entry.filename === 'META-INF/encryption.xml' && hasDrm(text)) throw new ImportError('drm', 'encryption.xml');
    }
  } finally {
    await reader.close();
  }
}
