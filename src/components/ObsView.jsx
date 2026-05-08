import { useEffect, useMemo, useRef, useState } from "react";

const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;
const FRAME_INTERVAL_MS = 160;
const NGROK_SKIP_WARNING_HEADERS = { "ngrok-skip-browser-warning": "true" };

function MaterialIcon({ children, className = "" }) {
  return <span className={`material-symbols-outlined ${className}`}>{children}</span>;
}

function ControlButton({ children, tone = "secondary", ...props }) {
  const tones = {
    primary: "border-red-600 bg-red-600 text-white hover:bg-red-500",
    dark: "border-slate-700 bg-slate-900 text-white hover:border-slate-500",
    secondary: "border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-500",
  };

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${tones[tone]}`}
      type="button"
      {...props}
    >
      {children}
    </button>
  );
}

function drawCover(ctx, source, canvasWidth, canvasHeight) {
  const sourceWidth = source.videoWidth || source.width || canvasWidth;
  const sourceHeight = source.videoHeight || source.height || canvasHeight;
  const scale = Math.max(canvasWidth / sourceWidth, canvasHeight / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  const x = (canvasWidth - drawWidth) / 2;
  const y = (canvasHeight - drawHeight) / 2;
  ctx.drawImage(source, x, y, drawWidth, drawHeight);
}

export default function ObsView() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const overlayImageRef = useRef(null);
  const overlayObjectUrlRef = useRef("");
  const overlaySettingsRef = useRef(null);
  const previewWrapRef = useRef(null);
  const overlayDragRef = useRef(null);
  const animationRef = useRef(null);
  const frameTimerRef = useRef(null);
  const isSendingRef = useRef(false);
  const signalingSourceRef = useRef(null);
  const peerConnectionsRef = useRef(new Map());
  const composedStreamRef = useRef(null);
  const localOutputUrl = useMemo(() => {
    const url = new URL(window.location.href);
    url.protocol = "http:";
    url.hostname = "localhost";
    url.port = "5176";
    url.searchParams.set("mode", "mini-output");
    return url.toString();
  }, []);

  const [captureStatus, setCaptureStatus] = useState("Sin captura");
  const [broadcastStatus, setBroadcastStatus] = useState("Retransmision detenida");
  const [audioStatus, setAudioStatus] = useState("Audio no capturado");
  const [isLocalAudioMuted, setIsLocalAudioMuted] = useState(true);
  const [isLocalPreviewPaused, setIsLocalPreviewPaused] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [overlayName, setOverlayName] = useState("Sin overlay");
  const [overlaySrc, setOverlaySrc] = useState("");
  const [overlayEditMode, setOverlayEditMode] = useState("transform");
  const [outputLinks, setOutputLinks] = useState({
    local: localOutputUrl,
    public: "",
  });
  const [overlaySettings, setOverlaySettings] = useState({
    x: 820,
    y: 80,
    width: 300,
    height: 180,
    opacity: 100,
    crop: {
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
    },
  });

  useEffect(() => {
    overlaySettingsRef.current = overlaySettings;
  }, [overlaySettings]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isLocalAudioMuted;
    }
  }, [isLocalAudioMuted]);

  useEffect(() => {
    return () => {
      stopBroadcast();
      stopCapture();
      if (animationRef.current) {
        window.cancelAnimationFrame(animationRef.current);
      }
      if (overlayObjectUrlRef.current) {
        URL.revokeObjectURL(overlayObjectUrlRef.current);
      }
    };
  }, []);

  function drawFrame() {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    const ctx = canvas?.getContext("2d");

    if (!canvas || !video || !ctx) {
      animationRef.current = window.requestAnimationFrame(drawFrame);
      return;
    }

    ctx.fillStyle = "#020617";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    if (video.readyState >= 2) {
      drawCover(ctx, video, CANVAS_WIDTH, CANVAS_HEIGHT);
    }

    const overlayImage = overlayImageRef.current;
    const settings = overlaySettingsRef.current;
    if (overlayImage && settings) {
      const crop = settings.crop || { left: 0, top: 0, right: 0, bottom: 0 };
      const sourceX = Math.round((overlayImage.naturalWidth * crop.left) / 100);
      const sourceY = Math.round((overlayImage.naturalHeight * crop.top) / 100);
      const sourceWidth = Math.max(1, Math.round((overlayImage.naturalWidth * (100 - crop.left - crop.right)) / 100));
      const sourceHeight = Math.max(1, Math.round((overlayImage.naturalHeight * (100 - crop.top - crop.bottom)) / 100));

      ctx.save();
      ctx.globalAlpha = settings.opacity / 100;
      ctx.drawImage(
        overlayImage,
        sourceX,
        sourceY,
        sourceWidth,
        sourceHeight,
        settings.x,
        settings.y,
        settings.width,
        settings.height,
      );
      ctx.restore();
    }

    animationRef.current = window.requestAnimationFrame(drawFrame);
  }

  async function startCapture() {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: CANVAS_WIDTH },
          height: { ideal: CANVAS_HEIGHT },
          frameRate: { ideal: 30 },
        },
        audio: true,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.muted = isLocalAudioMuted;
        await videoRef.current.play();
      }

      stream.getVideoTracks()[0]?.addEventListener("ended", () => {
        stopBroadcast();
        stopCapture();
      });

      setIsCapturing(true);
      setCaptureStatus("Pantalla capturada");
      setAudioStatus(stream.getAudioTracks().length > 0 ? "Audio capturado" : "Sin audio en captura");

      if (!animationRef.current) {
        drawFrame();
      }
    } catch {
      setCaptureStatus("Captura cancelada o bloqueada");
    }
  }

  function stopCapture() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsCapturing(false);
    setCaptureStatus("Sin captura");
    setAudioStatus("Audio no capturado");
  }

  function handleOverlayUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const image = new Image();
    const objectUrl = URL.createObjectURL(file);
    image.onload = () => {
      if (overlayObjectUrlRef.current) {
        URL.revokeObjectURL(overlayObjectUrlRef.current);
      }

      overlayObjectUrlRef.current = objectUrl;
      overlayImageRef.current = image;
      setOverlayName(file.name);
      setOverlaySrc(objectUrl);
      const defaultWidth = Math.min(420, Math.round(CANVAS_WIDTH * 0.32));
      const defaultHeight = Math.round(defaultWidth * (image.naturalHeight / image.naturalWidth || 1));
      setOverlaySettings((current) => ({
        ...current,
        x: Math.round((CANVAS_WIDTH - defaultWidth) / 2),
        y: Math.round((CANVAS_HEIGHT - defaultHeight) / 2),
        width: defaultWidth,
        height: defaultHeight,
        crop: {
          left: 0,
          top: 0,
          right: 0,
          bottom: 0,
        },
      }));
      setOverlayEditMode("transform");
    };
    image.src = objectUrl;
    event.target.value = "";
  }

  function clearOverlay() {
    if (overlayObjectUrlRef.current) {
      URL.revokeObjectURL(overlayObjectUrlRef.current);
      overlayObjectUrlRef.current = "";
    }

    overlayImageRef.current = null;
    setOverlayName("Sin overlay");
    setOverlaySrc("");
    setOverlayEditMode("transform");
  }

  function getPreviewMetrics() {
    const wrapper = previewWrapRef.current;
    if (!wrapper) return null;

    const rect = wrapper.getBoundingClientRect();
    return {
      rect,
      scaleX: CANVAS_WIDTH / rect.width,
      scaleY: CANVAS_HEIGHT / rect.height,
      viewScaleX: rect.width / CANVAS_WIDTH,
      viewScaleY: rect.height / CANVAS_HEIGHT,
    };
  }

  function clampOverlay(nextOverlay) {
    const minSize = 32;
    const width = Math.min(CANVAS_WIDTH, Math.max(minSize, nextOverlay.width));
    const height = Math.min(CANVAS_HEIGHT, Math.max(minSize, nextOverlay.height));
    return {
      ...nextOverlay,
      width,
      height,
      x: Math.min(CANVAS_WIDTH - width, Math.max(0, nextOverlay.x)),
      y: Math.min(CANVAS_HEIGHT - height, Math.max(0, nextOverlay.y)),
    };
  }

  function clampCrop(crop) {
    const nextCrop = {
      left: Math.max(0, Math.min(90, crop.left)),
      top: Math.max(0, Math.min(90, crop.top)),
      right: Math.max(0, Math.min(90, crop.right)),
      bottom: Math.max(0, Math.min(90, crop.bottom)),
    };

    if (nextCrop.left + nextCrop.right > 90) {
      nextCrop.right = 90 - nextCrop.left;
    }

    if (nextCrop.top + nextCrop.bottom > 90) {
      nextCrop.bottom = 90 - nextCrop.top;
    }

    return nextCrop;
  }

  function startOverlayDrag(event, mode) {
    if (!overlayImageRef.current) return;

    event.preventDefault();
    event.stopPropagation();

    const metrics = getPreviewMetrics();
    if (!metrics) return;

    overlayDragRef.current = {
      mode,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startOverlay: { ...overlaySettingsRef.current },
      scaleX: metrics.scaleX,
      scaleY: metrics.scaleY,
    };

    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function moveOverlayDrag(event) {
    const drag = overlayDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaX = (event.clientX - drag.startClientX) * drag.scaleX;
    const deltaY = (event.clientY - drag.startClientY) * drag.scaleY;

    if (drag.mode === "move") {
      setOverlaySettings((current) =>
        clampOverlay({
          ...current,
          x: drag.startOverlay.x + deltaX,
          y: drag.startOverlay.y + deltaY,
        }),
      );
      return;
    }

    if (drag.mode.startsWith("resize-")) {
      const aspectRatio = drag.startOverlay.width / drag.startOverlay.height || 1;
      const corner = drag.mode.replace("resize-", "");
      const xSign = corner.includes("w") ? -1 : 1;
      const ySign = corner.includes("n") ? -1 : 1;
      const widthFromX = drag.startOverlay.width + xSign * deltaX;
      const widthFromY = (drag.startOverlay.height + ySign * deltaY) * aspectRatio;
      const nextWidth = Math.max(
        32,
        Math.abs(deltaX) > Math.abs(deltaY) * aspectRatio ? widthFromX : widthFromY,
      );
      const nextHeight = nextWidth / aspectRatio;
      const nextOverlay = {
        ...drag.startOverlay,
        width: nextWidth,
        height: nextHeight,
      };

      if (corner.includes("w")) {
        nextOverlay.x = drag.startOverlay.x + (drag.startOverlay.width - nextWidth);
      }

      if (corner.includes("n")) {
        nextOverlay.y = drag.startOverlay.y + (drag.startOverlay.height - nextHeight);
      }

      setOverlaySettings((current) =>
        clampOverlay({
          ...current,
          ...nextOverlay,
        }),
      );
      return;
    }

    if (drag.mode.startsWith("crop-")) {
      const cropSide = drag.mode.replace("crop-", "");
      const startCrop = drag.startOverlay.crop || { left: 0, top: 0, right: 0, bottom: 0 };
      const nextCrop = { ...startCrop };
      const percentX = (deltaX / drag.startOverlay.width) * 100;
      const percentY = (deltaY / drag.startOverlay.height) * 100;

      if (cropSide === "left") nextCrop.left = startCrop.left + percentX;
      if (cropSide === "right") nextCrop.right = startCrop.right - percentX;
      if (cropSide === "top") nextCrop.top = startCrop.top + percentY;
      if (cropSide === "bottom") nextCrop.bottom = startCrop.bottom - percentY;

      setOverlaySettings((current) => ({
        ...current,
        crop: clampCrop(nextCrop),
      }));
    }
  }

  function stopOverlayDrag(event) {
    if (overlayDragRef.current?.pointerId === event.pointerId) {
      overlayDragRef.current = null;
    }
  }

  async function sendFrame() {
    if (isSendingRef.current || !canvasRef.current) {
      return;
    }

    isSendingRef.current = true;
    try {
      const frame = canvasRef.current.toDataURL("image/jpeg", 0.72);
      const response = await fetch("/api/mini-obs/frame", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...NGROK_SKIP_WARNING_HEADERS },
        body: JSON.stringify({
          frame,
          width: CANVAS_WIDTH,
          height: CANVAS_HEIGHT,
        }),
      });

      setBroadcastStatus(response.ok ? "Retransmitiendo" : "Error enviando frame");
    } catch {
      setBroadcastStatus("Servidor no disponible");
    } finally {
      isSendingRef.current = false;
    }
  }

  function createComposedStream() {
    if (composedStreamRef.current) {
      return composedStreamRef.current;
    }

    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.captureStream !== "function") {
      return null;
    }

    const composedStream = canvas.captureStream(30);
    streamRef.current?.getAudioTracks().forEach((track) => {
      composedStream.addTrack(track);
    });

    composedStreamRef.current = composedStream;
    return composedStream;
  }

  async function postSignal(message) {
    await fetch("/api/mini-obs/signal", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...NGROK_SKIP_WARNING_HEADERS },
      body: JSON.stringify(message),
    });
  }

  async function createPeerForViewer(viewerId) {
    if (!viewerId || peerConnectionsRef.current.has(viewerId)) {
      return;
    }

    const stream = createComposedStream();
    if (!stream) {
      setBroadcastStatus("WebRTC no disponible en este navegador");
      return;
    }

    const peerConnection = new RTCPeerConnection({
      iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
    });

    peerConnectionsRef.current.set(viewerId, peerConnection);
    stream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, stream);
    });

    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        void postSignal({
          target: "viewer",
          viewerId,
          type: "ice-candidate",
          payload: event.candidate,
        });
      }
    };

    peerConnection.onconnectionstatechange = () => {
      if (["failed", "closed", "disconnected"].includes(peerConnection.connectionState)) {
        peerConnection.close();
        peerConnectionsRef.current.delete(viewerId);
      }
    };

    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    await postSignal({
      target: "viewer",
      viewerId,
      type: "offer",
      payload: offer,
    });
  }

  async function handleBroadcasterSignal(event) {
    const message = JSON.parse(event.data);
    const { type, viewerId, payload } = message;

    if (type === "viewer-ready") {
      await createPeerForViewer(viewerId);
      setBroadcastStatus("Retransmitiendo WebRTC");
      return;
    }

    if (type === "answer") {
      const peerConnection = peerConnectionsRef.current.get(viewerId);
      if (peerConnection && payload) {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(payload));
      }
      return;
    }

    if (type === "ice-candidate") {
      const peerConnection = peerConnectionsRef.current.get(viewerId);
      if (peerConnection && payload) {
        await peerConnection.addIceCandidate(new RTCIceCandidate(payload));
      }
      return;
    }

    if (type === "viewer-disconnect") {
      const peerConnection = peerConnectionsRef.current.get(viewerId);
      peerConnection?.close();
      peerConnectionsRef.current.delete(viewerId);
    }
  }

  function startWebRtcBroadcast() {
    if (signalingSourceRef.current) {
      return;
    }

    const eventSource = new EventSource("/api/mini-obs/signal/broadcaster");
    eventSource.onmessage = (event) => {
      void handleBroadcasterSignal(event);
    };
    eventSource.onerror = () => {
      setBroadcastStatus("Senal WebRTC reconectando");
    };
    signalingSourceRef.current = eventSource;
  }

  async function loadPublicOutputLink() {
    const currentUrl = new URL(window.location.href);
    if (currentUrl.hostname.endsWith("ngrok-free.app")) {
      currentUrl.searchParams.set("mode", "mini-output");
      setOutputLinks((current) => ({ ...current, public: currentUrl.toString() }));
    }

    try {
      const response = await fetch("/api/mini-obs/public-url", {
        cache: "no-store",
        headers: NGROK_SKIP_WARNING_HEADERS,
      });
      if (!response.ok) {
        return;
      }

      const payload = await response.json();

      if (payload?.publicUrl) {
        setOutputLinks((current) => ({ ...current, public: payload.publicUrl }));
        return;
      }

      setBroadcastStatus(payload?.error || "Ngrok no detectado");
    } catch {
      if (!currentUrl.hostname.endsWith("ngrok-free.app")) {
        setBroadcastStatus("No se pudo generar link publico");
      }
    }
  }

  function startBroadcast() {
    if (!isCapturing || frameTimerRef.current) {
      return;
    }

    setOutputLinks({ local: localOutputUrl, public: "" });
    createComposedStream();
    startWebRtcBroadcast();
    void sendFrame();
    void loadPublicOutputLink();
    frameTimerRef.current = window.setInterval(() => {
      void sendFrame();
    }, FRAME_INTERVAL_MS);
    setIsBroadcasting(true);
    setBroadcastStatus("Retransmitiendo");
  }

  function stopBroadcast() {
    if (frameTimerRef.current) {
      window.clearInterval(frameTimerRef.current);
      frameTimerRef.current = null;
    }

    signalingSourceRef.current?.close();
    signalingSourceRef.current = null;
    peerConnectionsRef.current.forEach((peerConnection) => peerConnection.close());
    peerConnectionsRef.current.clear();
    composedStreamRef.current?.getVideoTracks().forEach((track) => track.stop());
    composedStreamRef.current = null;

    setIsBroadcasting(false);
    setBroadcastStatus("Retransmision detenida");
  }

  function copyOutputUrl(value, label) {
    if (!value) return;
    void navigator.clipboard?.writeText(value);
    setBroadcastStatus(`${label} copiado`);
  }

  const crop = overlaySettings.crop || { left: 0, top: 0, right: 0, bottom: 0 };
  const cropVisibleWidth = Math.max(1, 100 - crop.left - crop.right);
  const cropVisibleHeight = Math.max(1, 100 - crop.top - crop.bottom);
  const croppedOverlayImageStyle = {
    left: `${(-crop.left / cropVisibleWidth) * 100}%`,
    top: `${(-crop.top / cropVisibleHeight) * 100}%`,
    width: `${(100 / cropVisibleWidth) * 100}%`,
    height: `${(100 / cropVisibleHeight) * 100}%`,
  };

  return (
    <main className="min-h-screen bg-[#0f1115] p-4 text-slate-100">
      <div className="mx-auto grid max-w-[1500px] gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="min-w-0">
          <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-slate-500">Salida compuesta</p>
              <h1 className="mt-1 text-xl font-semibold">Mini OBS</h1>
            </div>

            <div className="flex flex-wrap gap-2">
              <ControlButton tone="secondary" onClick={startCapture} disabled={isCapturing}>
                <MaterialIcon className="text-base">screen_share</MaterialIcon>
                Capturar pantalla
              </ControlButton>
              <ControlButton tone="primary" onClick={startBroadcast} disabled={!isCapturing || isBroadcasting}>
                <MaterialIcon className="text-base">settings_input_antenna</MaterialIcon>
                Retransmitir
              </ControlButton>
              <ControlButton tone="dark" onClick={stopBroadcast} disabled={!isBroadcasting}>
                Detener
              </ControlButton>
              <ControlButton
                tone="secondary"
                onClick={() => setIsLocalAudioMuted((current) => !current)}
                disabled={!isCapturing}
              >
                <MaterialIcon className="text-base">{isLocalAudioMuted ? "volume_off" : "volume_up"}</MaterialIcon>
                {isLocalAudioMuted ? "Escuchar aqui" : "Mutear aqui"}
              </ControlButton>
              <ControlButton
                tone="secondary"
                onClick={() => setIsLocalPreviewPaused((current) => !current)}
                disabled={!isCapturing}
              >
                <MaterialIcon className="text-base">{isLocalPreviewPaused ? "visibility" : "visibility_off"}</MaterialIcon>
                {isLocalPreviewPaused ? "Ver preview" : "Pausar preview"}
              </ControlButton>
            </div>
          </header>

          <div ref={previewWrapRef} className="relative overflow-hidden rounded-lg border border-slate-800 bg-black">
            <canvas
              ref={canvasRef}
              className={`aspect-video w-full bg-black ${isLocalPreviewPaused ? "opacity-0" : ""}`}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
            />
            {isLocalPreviewPaused ? (
              <div className="absolute inset-0 grid place-items-center bg-black">
                <div className="rounded-lg border border-white/10 bg-white/5 px-5 py-4 text-center">
                  <p className="text-base font-semibold text-white">Preview local pausada</p>
                  <p className="mt-2 text-sm text-slate-400">La salida publica sigue retransmitiendo.</p>
                </div>
              </div>
            ) : null}
            {overlaySrc && !isLocalPreviewPaused ? (
              <div
                className={`absolute touch-none border bg-white/0 shadow-[0_0_0_1px_rgba(0,0,0,0.35)] ${
                  overlayEditMode === "crop" ? "border-dashed border-white/60" : "cursor-move border-white/35"
                }`}
                style={{
                  left: `${(overlaySettings.x / CANVAS_WIDTH) * 100}%`,
                  top: `${(overlaySettings.y / CANVAS_HEIGHT) * 100}%`,
                  width: `${(overlaySettings.width / CANVAS_WIDTH) * 100}%`,
                  height: `${(overlaySettings.height / CANVAS_HEIGHT) * 100}%`,
                }}
                onPointerDown={(event) => startOverlayDrag(event, "move")}
                onPointerMove={moveOverlayDrag}
                onPointerUp={stopOverlayDrag}
                onPointerCancel={stopOverlayDrag}
              >
                <div className="absolute inset-0 overflow-hidden">
                  <img
                    className="absolute h-full w-full select-none object-fill"
                    src={overlaySrc}
                    alt=""
                    draggable="false"
                    style={{
                      ...croppedOverlayImageStyle,
                      opacity: overlaySettings.opacity / 100,
                    }}
                  />
                </div>

                <div className="absolute left-2 top-2 flex gap-1 rounded bg-black/55 p-1 text-xs font-medium text-white backdrop-blur">
                  <button
                    className={`rounded px-2 py-1 ${overlayEditMode === "transform" ? "bg-white/20" : ""}`}
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setOverlayEditMode("transform");
                    }}
                  >
                    Mover
                  </button>
                  <button
                    className={`rounded px-2 py-1 ${overlayEditMode === "crop" ? "bg-white/20" : ""}`}
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setOverlayEditMode("crop");
                    }}
                  >
                    Recortar
                  </button>
                </div>
                <button
                  className="absolute right-2 top-2 rounded bg-black/55 px-2 py-1 text-xs font-medium text-white backdrop-blur"
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    clearOverlay();
                  }}
                >
                  Borrar
                </button>

                {overlayEditMode === "transform" ? (
                  <>
                    {[
                      ["nw", "left-0 top-0 -translate-x-1/2 -translate-y-1/2 cursor-nwse-resize"],
                      ["ne", "right-0 top-0 translate-x-1/2 -translate-y-1/2 cursor-nesw-resize"],
                      ["sw", "bottom-0 left-0 -translate-x-1/2 translate-y-1/2 cursor-nesw-resize"],
                      ["se", "bottom-0 right-0 translate-x-1/2 translate-y-1/2 cursor-nwse-resize"],
                    ].map(([corner, className]) => (
                      <div
                        key={corner}
                        className={`absolute h-4 w-4 rounded-full border border-white/80 bg-slate-950/80 ${className}`}
                        onPointerDown={(event) => startOverlayDrag(event, `resize-${corner}`)}
                        onPointerMove={moveOverlayDrag}
                        onPointerUp={stopOverlayDrag}
                        onPointerCancel={stopOverlayDrag}
                      />
                    ))}
                  </>
                ) : (
                  <>
                    {[
                      ["left", "left-0 top-1/2 h-14 w-2 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize"],
                      ["right", "right-0 top-1/2 h-14 w-2 translate-x-1/2 -translate-y-1/2 cursor-ew-resize"],
                      ["top", "left-1/2 top-0 h-2 w-14 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize"],
                      ["bottom", "bottom-0 left-1/2 h-2 w-14 -translate-x-1/2 translate-y-1/2 cursor-ns-resize"],
                    ].map(([side, className]) => (
                      <div
                        key={side}
                        className={`absolute rounded-full bg-white/80 ${className}`}
                        onPointerDown={(event) => startOverlayDrag(event, `crop-${side}`)}
                        onPointerMove={moveOverlayDrag}
                        onPointerUp={stopOverlayDrag}
                        onPointerCancel={stopOverlayDrag}
                      />
                    ))}
                  </>
                )}
              </div>
            ) : null}
          </div>

          <section className="mt-4 rounded-lg border border-slate-800 bg-[#171a21] p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-semibold">Links de salida</h2>
              <span className="text-xs text-slate-500">Se actualizan al retransmitir</span>
            </div>

            <div className="grid gap-3 lg:grid-cols-2">
              <div className="min-w-0 rounded-md border border-slate-800 bg-slate-950 p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-300">Local</span>
                  <button
                    className="text-xs font-medium text-slate-400 transition hover:text-white"
                    type="button"
                    onClick={() => copyOutputUrl(outputLinks.local, "Link local")}
                  >
                    Copiar
                  </button>
                </div>
                <p className="break-all text-xs leading-5 text-slate-300">{outputLinks.local}</p>
              </div>

              <div className="min-w-0 rounded-md border border-slate-800 bg-slate-950 p-3">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-300">Publico ngrok</span>
                  <button
                    className="text-xs font-medium text-slate-400 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    type="button"
                    disabled={!outputLinks.public}
                    onClick={() => copyOutputUrl(outputLinks.public, "Link publico")}
                  >
                    Copiar
                  </button>
                </div>
                <p className="break-all text-xs leading-5 text-slate-300">
                  {outputLinks.public || "Pulsa Retransmitir para generar link publico."}
                </p>
              </div>
            </div>
          </section>

          <video ref={videoRef} className="hidden" muted playsInline />
        </section>

        <aside className="grid content-start gap-4">
          <section className="rounded-lg border border-slate-800 bg-[#171a21] p-4">
            <h2 className="font-semibold">Estado</h2>
            <dl className="mt-4 grid gap-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Captura</dt>
                <dd className="text-right font-medium">{captureStatus}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Audio</dt>
                <dd className="text-right font-medium">{audioStatus}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Monitor local</dt>
                <dd className="text-right font-medium">{isLocalAudioMuted ? "Muteado" : "Activo"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Preview local</dt>
                <dd className="text-right font-medium">{isLocalPreviewPaused ? "Pausada" : "Visible"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Salida</dt>
                <dd className="text-right font-medium">{broadcastStatus}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Overlay</dt>
                <dd className="max-w-40 truncate text-right font-medium">{overlayName}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-lg border border-slate-800 bg-[#171a21] p-4">
            <h2 className="font-semibold">Overlay</h2>
            <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium transition hover:border-slate-500">
              <MaterialIcon className="text-base">add_photo_alternate</MaterialIcon>
              Cargar imagen
              <input className="hidden" type="file" accept="image/*" onChange={handleOverlayUpload} />
            </label>
            <button
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-md border border-red-900/60 bg-red-950/30 px-3 py-2 text-sm font-medium text-red-200 transition hover:border-red-700 disabled:cursor-not-allowed disabled:opacity-40"
              type="button"
              disabled={!overlaySrc}
              onClick={clearOverlay}
            >
              <MaterialIcon className="text-base">delete</MaterialIcon>
              Borrar imagen
            </button>

            <div className="mt-4 grid gap-4">
              <p className="rounded-md border border-slate-800 bg-slate-950 p-3 text-xs leading-5 text-slate-400">
                Edita directo sobre el preview: arrastra para mover, usa esquinas para tamano, cambia a Recortar para cortar bordes.
              </p>

              <label className="grid gap-2 text-sm">
                <span className="flex justify-between text-slate-300">
                  Opacidad
                  <span>{overlaySettings.opacity}%</span>
                </span>
                <input
                  className="accent-red-600"
                  type="range"
                  min="0"
                  max="100"
                  value={overlaySettings.opacity}
                  onChange={(event) =>
                    setOverlaySettings((current) => ({
                      ...current,
                      opacity: Number(event.target.value),
                    }))
                  }
                />
              </label>
            </div>
          </section>

          <section className="rounded-lg border border-slate-800 bg-[#171a21] p-4">
            <h2 className="font-semibold">Links de salida</h2>

            <div className="mt-4 grid gap-4">
              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-300">Local</span>
                  <button
                    className="text-xs font-medium text-slate-400 transition hover:text-white"
                    type="button"
                    onClick={() => copyOutputUrl(outputLinks.local, "Link local")}
                  >
                    Copiar
                  </button>
                </div>
                <p className="break-all rounded-md border border-slate-800 bg-slate-950 p-3 text-xs leading-5 text-slate-300">
                  {outputLinks.local}
                </p>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium text-slate-300">Publico ngrok</span>
                  <button
                    className="text-xs font-medium text-slate-400 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                    type="button"
                    disabled={!outputLinks.public}
                    onClick={() => copyOutputUrl(outputLinks.public, "Link publico")}
                  >
                    Copiar
                  </button>
                </div>
                <p className="break-all rounded-md border border-slate-800 bg-slate-950 p-3 text-xs leading-5 text-slate-300">
                  {outputLinks.public || "Pulsa Retransmitir para generar link publico."}
                </p>
              </div>
            </div>

            <div className="mt-3 grid gap-2">
              <ControlButton tone="secondary" onClick={() => window.open(outputLinks.local, "_blank", "noopener")}>
                <MaterialIcon className="text-base">open_in_new</MaterialIcon>
                Abrir local
              </ControlButton>
              <ControlButton tone="dark" onClick={() => window.open(outputLinks.public || outputLinks.local, "_blank", "noopener")}>
                Abrir publico
              </ControlButton>
              <ControlButton tone="secondary" onClick={() => window.location.assign("/")}>
                Panel
              </ControlButton>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
