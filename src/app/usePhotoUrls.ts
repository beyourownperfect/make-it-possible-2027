import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BingoTile } from '../domain/board';
import { loadMediaEntries } from '../services/boardStore';

/** Object URLs for every photo on the board, including ones that return through undo or restore. */
export function usePhotoUrls(tiles: BingoTile[]): {
  mediaUrls: Record<string, string>;
  addPhoto: (mediaId: string, blob: Blob) => void;
} {
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const urlsRef = useRef<Record<string, string>>({});

  const addPhotos = useCallback((entries: Array<{ id: string; blob: Blob }>) => {
    const added = entries.filter((e) => !urlsRef.current[e.id]);
    if (added.length === 0) return;
    urlsRef.current = {
      ...urlsRef.current,
      ...Object.fromEntries(added.map((e) => [e.id, URL.createObjectURL(e.blob)])),
    };
    setMediaUrls(urlsRef.current);
  }, []);

  const neededIds = useMemo(
    () => [...new Set(tiles.flatMap((t) => (t.mediaId ? [t.mediaId] : [])))].sort().join('\n'),
    [tiles],
  );

  useEffect(() => {
    let active = true;
    const missing = neededIds.split('\n').filter((id) => id && !urlsRef.current[id]);
    if (missing.length > 0) {
      void loadMediaEntries(missing).then((entries) => {
        if (active) addPhotos(entries);
      });
    }
    return () => {
      active = false;
    };
  }, [neededIds, addPhotos]);

  useEffect(
    () => () => {
      Object.values(urlsRef.current).forEach((url) => URL.revokeObjectURL(url));
      urlsRef.current = {};
    },
    [],
  );

  const addPhoto = useCallback(
    (mediaId: string, blob: Blob) => addPhotos([{ id: mediaId, blob }]),
    [addPhotos],
  );
  return { mediaUrls, addPhoto };
}
