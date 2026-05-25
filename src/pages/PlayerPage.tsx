import { useEffect, useState } from "react";
import PlayerView from "../components/PlayerView";
import useServerSync from "../hooks/useServerSync";
import { cloneState, defaultState, mergeState, STORAGE_KEY } from "../lib/defaultState";

function loadInitialState() {
  try {
    const rawState = window.localStorage.getItem(STORAGE_KEY);
    if (!rawState) {
      return cloneState(defaultState);
    }

    return mergeState(JSON.parse(rawState));
  } catch {
    return cloneState(defaultState);
  }
}

export default function PlayerPage() {
  const [state, setState] = useState(loadInitialState);

  useServerSync({ isPlayerMode: true, state, setState });

  useEffect(() => {
    document.body.classList.add("player-mode");
    return () => document.body.classList.remove("player-mode");
  }, []);

  return <PlayerView state={state} isPlayerMode syncWithClock liveStartAt={state.meta?.liveUpdatedAt || 0} />;
}
