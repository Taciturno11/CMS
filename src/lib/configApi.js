const CONFIG_API_URL = "/api/config";
const CONFIG_STREAM_URL = "/api/config/stream";

export async function fetchServerConfig() {
  try {
    const response = await fetch(CONFIG_API_URL, { cache: "no-store" });
    if (!response.ok) {
      return null;
    }

    const payload = await response.json();
    if (!payload || typeof payload !== "object") {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export async function pushStateToServer(state) {
  try {
    const response = await fetch(CONFIG_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(state),
    });

    return response.ok;
  } catch {
    return false;
  }
}

export function subscribeToServerConfig(onConfig) {
  if (typeof window === "undefined" || typeof window.EventSource === "undefined") {
    return () => {};
  }

  const eventSource = new window.EventSource(CONFIG_STREAM_URL);

  eventSource.onmessage = (event) => {
    try {
      const payload = JSON.parse(event.data);
      if (!payload || typeof payload !== "object") {
        return;
      }

      onConfig(payload);
    } catch {
      // Ignore malformed stream payloads and keep the connection alive.
    }
  };

  return () => {
    eventSource.close();
  };
}
