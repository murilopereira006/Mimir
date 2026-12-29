type LocalizedName = string | Record<string, string>;
export type Contributor = LocalizedName | { name?: LocalizedName };

export interface FoliateSection {
  id: string;
  linear?: string;
  createDocument(): Promise<Document>;
}

export interface FoliateTocItem {
  label?: string;
  href?: string;
  subitems?: FoliateTocItem[] | null;
}

export interface FoliateBook {
  sections: FoliateSection[];
  toc?: FoliateTocItem[] | null;
  landmarks?: { type?: string[]; href?: string }[] | null;
  metadata?: {
    title?: LocalizedName;
    author?: Contributor | Contributor[];
    publisher?: Contributor | Contributor[];
    language?: string | string[];
  };
  rendition?: { layout?: string };
  transformTarget?: EventTarget;
  resolveHref(href: string): { index: number } | null;
  getCover(): Promise<Blob | null>;
  destroy?(): void;
}
