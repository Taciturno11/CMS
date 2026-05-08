import { useEffect, useRef, useState } from "react";

const FRAME_REFRESH_MS = 160;
const NGROK_SKIP_WARNING_HEADERS = { "ngrok-skip-browser-warning": "true" };

export default function MiniObsOutput() {
  const videoRef = useRef(null);
  const peerConnectionRef = useRef(null);
  const signalSourceRef = useRef(null);
  const viewerIdRef = useRef(`viewer-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const [frameSrc, setFrameSrc] = useState("");
  const [hasFrame, setHasFrame] = useState(false);
  const [lastFrameAt, setLastFrameAt] = useState(0);
  const [streamStatus, setStreamStatus] = useState("Conectando WebRTC");
  const [hasWebRtcStream, setHasWebRtcStream] = useState(false);

  useEffect(() => {
    const viewerId = viewerIdRef.current;
    const peerConnection = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });

    peerConnectionRef.current = peerConnection;

    peerConnection.ontrack = (event) => {
      const [stream] = event.streams;
      if (videoRef.current && stream) {
        setHasWebRtcStream(true);
        videoRef.current.srcObject = stream;
        videoRef.current.muted = false;
        void videoRef.current.play().catch(() => {
          setStreamStatus("Toca la pantalla para activar audio");
        });
      }
    };

    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        void postSignal({
          target: "broadcaster",
          viewerId,
          type: "ice-candidate",
          payload: event.candidate,
        });
      }
    };

    peerConnection.onconnectionstatechange = () => {
      const state = peerConnection.connectionState;
      if (state === "connected") {
        setStreamStatus("WebRTC conectado");
      } else if (state === "failed" || state === "disconnected") {
        setStreamStatus("WebRTC sin conexion, usando fallback");
      }
    };

    async function postSignal(message) {
      await fetch("/api/mini-obs/signal", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...NGROK_SKIP_WARNING_HEADERS },
        body: JSON.stringify(message),
      });
    }

    async function handleSignal(event) {
      const message = JSON.parse(event.data);

      if (message.type === "offer" && message.payload) {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(message.payload));
        const answer = await peerConnection.createAnswer();
        await peerConnection.setLocalDescription(answer);
        await postSignal({
          target: "broadcaster",
          viewerId,
          type: "answer",
          payload: answer,
        });
        return;
      }

      if (message.type === "ice-candidate" && message.payload) {
        await peerConnection.addIceCandidate(new RTCIceCandidate(message.payload));
      }
    }

    const signalSource = new EventSource(`/api/mini-obs/signal/viewer/${viewerId}`);
    signalSource.onmessage = (event) => {
      void handleSignal(event);
    };
    signalSource.onerror = () => {
      setStreamStatus("Esperando broadcaster");
    };
    signalSourceRef.current = signalSource;

    const announceViewer = () => {
      void postSignal({
        target: "broadcaster",
        viewerId,
        type: "viewer-ready",
        payload: null,
      });
    };
    announceViewer();
    const readyIntervalId = window.setInterval(() => {
      if (peerConnection.connectionState !== "connected") {
        announceViewer();
      }
    }, 3000);

    return () => {
      window.clearInterval(readyIntervalId);
      signalSource.close();
      peerConnection.close();
    };
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function refreshFrame() {
      try {
        const stateResponse = await fetch("/api/mini-obs/state", {
          cache: "no-store",
          headers: NGROK_SKIP_WARNING_HEADERS,
        });
        if (!stateResponse.ok) return;

        const state = await stateResponse.json();
        if (isCancelled) return;

        setHasFrame(Boolean(state.hasFrame));
        setLastFrameAt(state.updatedAt || 0);

        if (state.hasFrame) {
          const frameResponse = await fetch(`/api/mini-obs/frame.jpg?t=${state.updatedAt || Date.now()}`, {
            cache: "no-store",
            headers: NGROK_SKIP_WARNING_HEADERS,
          });

          if (!frameResponse.ok || isCancelled) return;

          const blob = await frameResponse.blob();
          if (isCancelled) return;

          setFrameSrc((currentSrc) => {
            if (currentSrc.startsWith("blob:")) {
              URL.revokeObjectURL(currentSrc);
            }
            return URL.createObjectURL(blob);
          });
        }
      } catch {
        if (!isCancelled) {
          setHasFrame(false);
        }
      }
    }

    void refreshFrame();
    const intervalId = window.setInterval(refreshFrame, FRAME_REFRESH_MS);

    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
      setFrameSrc((currentSrc) => {
        if (currentSrc.startsWith("blob:")) {
          URL.revokeObjectURL(currentSrc);
        }
        return "";
      });
    };
  }, []);

  const isStale = lastFrameAt > 0 && Date.now() - lastFrameAt > 3000;

  return (
    <main className="grid min-h-screen place-items-center bg-black text-white">
      <video
        ref={videoRef}
        className={hasWebRtcStream ? "h-screen w-screen bg-black object-contain" : "hidden"}
        autoPlay
        playsInline
        controls={false}
        onClick={() => {
          if (videoRef.current) {
            videoRef.current.muted = false;
            void videoRef.current.play();
          }
        }}
      />

      {!hasWebRtcStream && hasFrame && frameSrc ? (
        <>
          <img className="h-screen w-screen object-contain" src={frameSrc} alt="Salida Mini OBS" />
          {isStale ? (
            <div className="fixed right-4 top-4 rounded bg-amber-500 px-3 py-2 text-sm font-semibold text-black">
              Senal pausada
            </div>
          ) : null}
        </>
      ) : !hasWebRtcStream ? (
        <div className="absolute rounded-lg border border-white/10 bg-white/5 px-6 py-5 text-center">
          <h1 className="text-lg font-semibold">Mini OBS</h1>
          <p className="mt-2 text-sm text-slate-400">{streamStatus}</p>
        </div>
      ) : null}
    </main>
  );
}
