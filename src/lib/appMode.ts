export type AppMode = "panel" | "player";

export function getCurrentMode(): AppMode {
  const params = new URLSearchParams(window.location.search);
  const mode = params.get("mode");
  return mode === "player" ? mode : "panel";
}
