/** Ordinary EPUB files in the private storage of the app. */
import type { PublicationStorage } from '@mimir/core';
import { readFile, removeFile, writeFile } from './files.ts';

export const publications: PublicationStorage = {
  put: (hash, file) => writeFile('books', hash, file),
  get: (hash) => readFile('books', hash),
  has: async (hash) => (await readFile('books', hash)) !== null,
  remove: (hash) => removeFile('books', hash),
};
