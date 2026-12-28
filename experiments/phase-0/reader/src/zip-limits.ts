/** EPUB import limits (SECURITY 2.3), enforced from the central directory before anything is opened. */
export interface ZipEntry {
  name: string;
  compressedSize: number;
  uncompressedSize: number;
  isSymlink?: boolean;
  encrypted?: boolean;
}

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

export function checkArchive(archiveBytes: number, entries: readonly ZipEntry[], limits = DEFAULT_LIMITS): string[] {
  const problems: string[] = [];
  if (archiveBytes > limits.archiveBytes) problems.push('archive too large');
  if (entries.length > limits.entries) problems.push('too many entries');
  let total = 0;
  const names = new Set<string>();
  for (const entry of entries) {
    total += entry.uncompressedSize;
    if (entry.name.startsWith('/') || /^[a-z]:/i.test(entry.name) || entry.name.split(/[\\/]/).includes('..')) {
      problems.push(`unsafe path: ${entry.name}`);
    }
    if (names.has(entry.name)) problems.push(`duplicate name: ${entry.name}`);
    names.add(entry.name);
    if (entry.isSymlink) problems.push(`symbolic link: ${entry.name}`);
    if (entry.encrypted) problems.push(`encrypted entry: ${entry.name}`);
    if (
      entry.uncompressedSize > limits.ratioFloorBytes &&
      entry.uncompressedSize / Math.max(1, entry.compressedSize) > limits.ratio
    ) {
      problems.push(`compression ratio: ${entry.name}`);
    }
    if (/\.x?html?$/i.test(entry.name) && entry.uncompressedSize > limits.xhtmlBytes) {
      problems.push(`document too large: ${entry.name}`);
    }
  }
  if (total > limits.totalBytes) problems.push('uncompressed total too large');
  return problems;
}
