import type { Annotation, Category, Named, Notebook } from '@mimir/database';
import { useCallback, useEffect, useState } from 'react';

export interface Notes {
  annotations: Annotation[];
  categories: Category[];
  people: Named[];
  projects: Named[];
}

/** Marks and what organises them, read again after every change. */
export function useNotes(notebook: Notebook, editionId?: string | null, revision = 0) {
  const [notes, setNotes] = useState<Notes | null>(null);
  const refresh = useCallback(async () => {
    // null: the edition is not known yet.
    if (editionId === null) return;
    const [annotations, categories, people, projects] = [
      await notebook.list({ editionId }),
      await notebook.categories(),
      await notebook.people(),
      await notebook.projects(),
    ];
    setNotes({ annotations, categories, people, projects });
  }, [notebook, editionId]);
  useEffect(() => {
    // `revision` changes when another device sent something.
    void revision;
    refresh().catch((error) => console.error('Notes could not be read', error));
  }, [refresh, revision]);
  return { notes, refresh };
}
