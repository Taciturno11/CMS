import { useEffect, useRef, useState } from "react";
import { fetchServerConfig, pushStateToServer, subscribeToServerConfig } from "../lib/configApi";
import { cloneState, mergeState, PLAYER_POLL_INTERVAL_MS, STORAGE_KEY } from "../lib/defaultState";

/**
 * Manages synchronization between the local panel state and the remote server.
 *
 * Returns:
 * - liveState: the last state confirmed on the server
 * - saveStatus: human-readable sync status string
 * - saveTone: "success" | "warning" | "neutral"
 * - publishLive(state): push local state to server
 * - applyServerUpdate(callback): receive server updates (for player or live preview)
 */
export default function useServerSync({ isPlayerMode, state, setState }) {
  const [liveState, setLiveState] = useState(() => cloneState(state));
  const [saveStatus, setSaveStatus] = useState("Borrador local");
  const isBootstrappedRef = useRef(false);
  const skipNextSyncRef = useRef(false);
  const lastSyncedHashRef = useRef(0);
  const pollTimerRef = useRef(null);

  // ── Bootstrap: fetch initial config from server ──
  useEffect(() => {
    let isCancelled = false;

    async function bootstrap() {
      const serverState = await fetchServerConfig();
      if (isCancelled) return;

      if (serverState && Object.keys(serverState).length > 0) {
        const mergedState = mergeState(serverState);
        const hash = mergedState.meta?.liveUpdatedAt || 0;
        skipNextSyncRef.current = true;
        lastSyncedHashRef.current = hash;
        setState(mergedState);
        setLiveState(mergedState);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(mergedState));
        setSaveStatus("Live cargado");
      }

      isBootstrappedRef.current = true;
    }

    void bootstrap();
    return () => { isCancelled = true; };
  }, [setState]);

  // ── Persist local draft to localStorage ──
  useEffect(() => {
    if (!isBootstrappedRef.current || isPlayerMode) return;

    const serialized = JSON.stringify(state);
    window.localStorage.setItem(STORAGE_KEY, serialized);

    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }

    const currentHash = state.meta?.liveUpdatedAt || 0;
    setSaveStatus(currentHash === lastSyncedHashRef.current ? "Live sincronizado" : "Borrador local");
  }, [isPlayerMode, state]);

  // ── SSE + polling for live updates ──
  useEffect(() => {
    function handleServerUpdate(serverState) {
      if (!serverState || Object.keys(serverState).length === 0) return;

      const mergedState = mergeState(serverState);
      const applier = isPlayerMode ? setState : setLiveState;

      applier((currentState) => {
        const currentHash = currentState.meta?.liveUpdatedAt || 0;
        const incomingHash = mergedState.meta?.liveUpdatedAt || 0;

        if (currentHash === incomingHash) return currentState;
        return mergedState;
      });
    }

    const unsubscribe = subscribeToServerConfig(handleServerUpdate);

    pollTimerRef.current = window.setInterval(async () => {
      const serverState = await fetchServerConfig();
      handleServerUpdate(serverState);
    }, PLAYER_POLL_INTERVAL_MS);

    return () => {
      unsubscribe();
      window.clearInterval(pollTimerRef.current);
    };
  }, [isPlayerMode, setState]);

  // ── Publish live ──
  async function publishLive() {
    const nextLiveState = cloneState(state);
    nextLiveState.meta = {
      ...(nextLiveState.meta || {}),
      liveUpdatedAt: Date.now(),
    };

    setSaveStatus("Publicando live...");
    const didSave = await pushStateToServer(nextLiveState);

    if (!didSave) {
      setSaveStatus("Error publicando live");
      return;
    }

    const mergedState = mergeState(nextLiveState);
    lastSyncedHashRef.current = mergedState.meta?.liveUpdatedAt || 0;
    skipNextSyncRef.current = true;
    setState(mergedState);
    setLiveState(mergedState);
    setSaveStatus("Live sincronizado");
  }

  const saveTone = saveStatus.includes("sincronizado")
    ? "success"
    : saveStatus.includes("Publicando")
      ? "warning"
      : "neutral";

  return { liveState, saveStatus, saveTone, publishLive };
}
