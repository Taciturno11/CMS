import { useCallback, useMemo, useRef, useState } from "react";
import { uploadMediaFile } from "../lib/configApi";
import { cloneState, normalizeMediaItems } from "../lib/defaultState";

/**
 * Manages the media library: uploading, removing, previewing.
 *
 * Returns:
 * - mediaItems: normalized list from current state
 * - liveMediaItems: normalized list from live state
 * - previewSceneIndex / livePreviewSceneIndex
 * - previewMode / setPreviewMode
 * - handlePlaylistUpload(event): upload handler for file inputs
 * - removeMediaItem(itemId): remove item from state
 * - imageUploadInputRef / videoUploadInputRef: refs for hidden file inputs
 */
export default function useMediaLibrary({ state, liveState, updateState }) {
  const [previewSceneIndex, setPreviewSceneIndex] = useState(0);
  const [livePreviewSceneIndex, setLivePreviewSceneIndex] = useState(0);
  const [previewMode, setPreviewMode] = useState("live");
  const [isUploading, setIsUploading] = useState(false);
  const imageUploadInputRef = useRef(null);
  const videoUploadInputRef = useRef(null);

  const mediaItems = useMemo(() => {
    return normalizeMediaItems(state.settings.mediaItems, { fallbackToDefaults: false });
  }, [state.settings.mediaItems]);

  const liveMediaItems = useMemo(() => {
    return normalizeMediaItems(liveState.settings.mediaItems, { fallbackToDefaults: false });
  }, [liveState.settings.mediaItems]);

  const previewState = previewMode === "live" ? liveState : state;
  const previewMediaItems = previewMode === "live" ? liveMediaItems : mediaItems;

  const handlePlaylistUpload = useCallback(async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);

    try {
      const result = await uploadMediaFile(file);
      if (!result) {
        setIsUploading(false);
        return;
      }

      updateState((nextState) => {
        const currentItems = normalizeMediaItems(nextState.settings.mediaItems, { fallbackToDefaults: false });
        const nextItem = {
          id: `media-${Date.now()}`,
          type: result.type,
          src: result.url,
          name: result.name,
        };
        nextState.settings.mediaItems = [...currentItems, nextItem];
        nextState.settings.showGallery = true;
        return nextState;
      });

      // Set preview to the newly added item
      setPreviewSceneIndex(mediaItems.length);
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  }, [mediaItems.length, updateState]);

  const removeMediaItem = useCallback((itemId) => {
    updateState((nextState) => {
      const nextMediaItems = normalizeMediaItems(nextState.settings.mediaItems, { fallbackToDefaults: false })
        .filter((item) => item.id !== itemId);
      nextState.settings.mediaItems = nextMediaItems;
      nextState.settings.showGallery = nextMediaItems.length > 0;
      return nextState;
    });
  }, [updateState]);

  return {
    mediaItems,
    liveMediaItems,
    previewSceneIndex,
    setPreviewSceneIndex,
    livePreviewSceneIndex,
    setLivePreviewSceneIndex,
    previewMode,
    setPreviewMode,
    previewState,
    previewMediaItems,
    handlePlaylistUpload,
    removeMediaItem,
    isUploading,
    imageUploadInputRef,
    videoUploadInputRef,
  };
}
