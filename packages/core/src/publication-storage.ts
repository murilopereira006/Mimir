/**
 * Where the files of publications are kept, addressed by the hash of their content. Identity
 * (`@mimir/database`), this storage and the reading engine (`@mimir/reader`) change independently.
 * Today there is one implementation, private files of ordinary EPUBs; a protected one would be
 * another implementation, not a change in the reader.
 */
export interface PublicationStorage {
  put(contentHash: string, file: Blob): Promise<void>;
  /** The publication as the reading engine consumes it, or null when this device has no copy. */
  get(contentHash: string): Promise<Blob | null>;
  has(contentHash: string): Promise<boolean>;
  remove(contentHash: string): Promise<void>;
}
