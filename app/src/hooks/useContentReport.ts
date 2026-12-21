// The "Report a problem" sheet of an exercise (components/ContentReportSheet.tsx): which words it
// shows, and "Correct the word", which closes it and opens the word in the dictionary.

import { router } from 'expo-router';
import { useState } from 'react';

import type { ContentItem } from '@/domain/contentReport';

export function useContentReport() {
  const [items, setItems] = useState<ContentItem[] | null>(null);
  return {
    items,
    open: (next: ContentItem[]) => setItems(next),
    close: () => setItems(null),
    edit: (item: ContentItem) => {
      setItems(null);
      if (item.wordId) router.push({ pathname: '/edit-word/[id]', params: { id: item.wordId } });
    },
  };
}

export type ContentReport = ReturnType<typeof useContentReport>;
