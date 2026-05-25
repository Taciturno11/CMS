import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_PLAYER_IMAGE, DEFAULT_VIDEO_SRC, normalizeMediaItems } from "../lib/defaultState";

function SceneVideo({ src, poster, shouldLoop, onDurationChange, onEnded }) {
  const videoRef = useRef(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    video.currentTime = 0;
    video.volume = 1;
    video.muted = false;

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        video.muted = true;
        void video.play().catch(() => {});
      });
    }
  }, [src]);

  return (
    <video
      ref={videoRef}
      className="h-full w-full bg-black object-cover"
      autoPlay
      playsInline
      preload="metadata"
      poster={poster}
      loop={shouldLoop}
      onLoadedMetadata={(event) => {
        const durationSeconds = event.currentTarget.duration;
        if (Number.isFinite(durationSeconds) && durationSeconds > 0) {
          onDurationChange?.(durationSeconds * 1000);
        }
      }}
      onEnded={shouldLoop ? undefined : onEnded}
    >
      <source src={src || DEFAULT_VIDEO_SRC} type="video/mp4" />
    </video>
  );
}

function MediaScene({ item, shouldLoop = false, onDurationChange = null, onEnded = null, ...props }) {
  if (item.type === "video") {
    return (
      <article
        className="absolute inset-0 flex"
        {...props}
      >
        <SceneVideo
          src={item.src || DEFAULT_VIDEO_SRC}
          poster={DEFAULT_PLAYER_IMAGE}
          shouldLoop={shouldLoop}
          onDurationChange={onDurationChange}
          onEnded={onEnded}
        />
      </article>
    );
  }

  return (
    <article
      className="absolute inset-0 flex"
      {...props}
    >
      <img src={item.src} className="h-full w-full object-cover" alt={item.name || ""} />
    </article>
  );
}

function LegacyVideoScene({ state, shouldLoop = false, onDurationChange, onEnded, ...props }) {
  return (
    <article
      className="absolute inset-0 flex"
      {...props}
    >
      <SceneVideo
        src={state.video.src || DEFAULT_VIDEO_SRC}
        poster={state.hero.imageSrc || DEFAULT_PLAYER_IMAGE}
        shouldLoop={shouldLoop}
        onDurationChange={onDurationChange}
        onEnded={onEnded}
      />

      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

      <div className="absolute left-12 top-12 z-10 flex flex-col gap-2 rounded-3xl border border-white/10 bg-black/50 px-8 py-6 backdrop-blur-md">
        <span className="text-sm font-bold uppercase tracking-widest text-amber-400">{state.brand.eyebrow}</span>
        <h1 className="font-display text-4xl font-black text-white">{state.brand.title}</h1>
      </div>

      <div className="absolute bottom-32 left-12 z-10 max-w-2xl rounded-3xl border border-white/10 bg-black/60 px-10 py-8 backdrop-blur-xl">
        <p className="mb-2 text-sm font-bold uppercase tracking-[0.2em] text-amber-400">{state.video.kicker}</p>
        <h2 className="font-display text-5xl font-bold text-white leading-tight">{state.video.title}</h2>
        {state.video.description ? <p className="mt-4 text-2xl leading-relaxed text-slate-300">{state.video.description}</p> : null}
      </div>
    </article>
  );
}

function LegacyHeroScene({ state, ...props }) {
  return (
    <article
      className="absolute inset-0 flex flex-col p-12"
      {...props}
    >
      <div className="absolute inset-0 -z-10 bg-gradient-to-br from-slate-900 to-black" />
      <div className="absolute right-0 top-0 -z-10 h-full w-1/2 bg-amber-500/10 blur-[150px]" />

      <header className="z-10 mb-12">
        <span className="text-sm font-bold uppercase tracking-widest text-amber-400">{state.brand.eyebrow}</span>
        <h1 className="mt-1 font-display text-5xl font-black text-white">{state.brand.title}</h1>
      </header>

      <div className="flex flex-1 items-center gap-12">
        <div className="z-10 flex w-1/2 flex-col justify-center pr-8">
          <div className="mb-6 w-fit rounded-full border border-amber-400/30 bg-amber-400/10 px-4 py-2">
            <span className="text-sm font-bold uppercase tracking-widest text-amber-400">{state.hero.kicker}</span>
          </div>

          <h2 className="mb-6 font-display text-7xl font-black leading-tight text-white drop-shadow-lg">{state.hero.title}</h2>
          <p className="mb-12 max-w-xl text-2xl leading-relaxed text-slate-300">{state.hero.subtitle}</p>

          <div className="flex items-start gap-6">
            <div className="flex flex-col items-start rounded-3xl border border-white/5 bg-slate-800/80 p-8 shadow-2xl">
              {state.hero.offerBadge ? (
                <span className="mb-4 rounded-lg bg-red-600 px-4 py-1.5 text-sm font-bold uppercase tracking-widest text-white">
                  {state.hero.offerBadge}
                </span>
              ) : null}
              <span className="font-display text-6xl font-black text-white drop-shadow-md">{state.hero.price}</span>
              {state.hero.note ? <span className="mt-4 text-xl font-medium text-slate-400">{state.hero.note}</span> : null}
            </div>
          </div>
        </div>

        <div className="relative flex h-full w-1/2 items-center justify-center p-8">
          <div className="absolute inset-0 rounded-full bg-amber-400/20 blur-[100px]" />
          <img
            className="z-10 max-h-[70vh] w-full object-contain drop-shadow-[0_30px_60px_rgba(0,0,0,0.8)]"
            src={state.hero.imageSrc || DEFAULT_PLAYER_IMAGE}
            alt={state.hero.imageAlt}
          />
        </div>
      </div>
    </article>
  );
}

function LegacyMenuScene({ state, ...props }) {
  return (
    <article
      className="absolute inset-0 flex flex-col p-12"
      {...props}
    >
      <div className="absolute inset-0 -z-10 bg-[#0f172a]" />
      <div className="absolute right-0 top-0 -z-10 h-full w-1/2 bg-gradient-to-l from-amber-400/5 to-transparent blur-3xl" />

      <header className="z-10 mb-8 flex items-end justify-between">
        <div>
          <span className="text-sm font-bold uppercase tracking-widest text-amber-400">{state.brand.eyebrow}</span>
          <h1 className="mt-1 font-display text-4xl font-black text-white">{state.brand.title}</h1>
        </div>
        <div className="text-right">
          <span className="text-sm font-bold uppercase tracking-widest text-amber-400">{state.menu.kicker}</span>
          <h2 className="mt-2 font-display text-5xl font-black text-white">{state.menu.title}</h2>
        </div>
      </header>

      <div className="mb-10 grid flex-1 grid-cols-2 gap-8 overflow-hidden lg:grid-cols-3">
        {state.menu.items.map((item, index) => (
          <section
            key={`${item.title}-${index}`}
            className="flex flex-col justify-between rounded-3xl border border-white/5 bg-slate-800/60 p-8 shadow-xl"
          >
            <div>
              {item.tag ? (
                <span className="mb-4 inline-block rounded-full bg-amber-400/20 px-3 py-1 text-xs font-bold uppercase tracking-widest text-amber-400">
                  {item.tag}
                </span>
              ) : null}
              <h3 className="mb-4 font-display text-4xl font-bold leading-tight text-white">{item.title}</h3>
              <p className="text-xl leading-relaxed text-slate-400">{item.description}</p>
            </div>
            <strong className="mt-8 block font-display text-5xl font-black text-amber-400">{item.price}</strong>
          </section>
        ))}
      </div>

      {state.menu.bannerText ? (
        <aside className="mt-auto flex items-center justify-center rounded-full border border-amber-500/30 bg-gradient-to-r from-amber-900/40 via-amber-700/40 to-amber-900/40 px-10 py-6 shadow-lg">
          <div className="flex items-center gap-6">
            <span className="material-symbols-outlined text-amber-400" style={{ fontSize: "3rem" }}>stars</span>
            <p className="text-3xl font-medium text-white">
              {state.menu.bannerText.split("{highlight}")[0]}
              <strong className="mx-4 text-4xl font-black tracking-wide text-amber-300 drop-shadow-md">{state.menu.bannerHighlight}</strong>
              {state.menu.bannerText.split("{highlight}")[1] || ""}
            </p>
          </div>
        </aside>
      ) : null}
    </article>
  );
}

export default function PlayerView({
  state,
  isPlayerMode = false,
  autoRotate = true,
  sceneIndex = null,
  onSceneChange = null,
  syncWithClock = false,
  liveStartAt = 0,
}) {
  const [internalSceneIndex, setInternalSceneIndex] = useState(0);
  const [clockTick, setClockTick] = useState(() => Date.now());
  const [scale, setScale] = useState(1);
  const [videoDurationMsByKey, setVideoDurationMsByKey] = useState({});
  const containerRef = useRef(null);
  const isControlled = Number.isInteger(sceneIndex);
  const defaultDurationMs = state.settings.rotationSeconds * 1000;

  const scenes = useMemo(() => {
    const nextScenes = [];
    const mediaItems = normalizeMediaItems(state.settings.mediaItems || state.settings.galleryImages, { fallbackToDefaults: false });

    if (state.settings.showGallery) {
      mediaItems.forEach((item) => {
        nextScenes.push({
          key: item.id,
          isClean: true,
          label: item.name,
          type: item.type,
          src: item.src,
          item,
        });
      });
    }

    if (state.settings.showHero) {
      nextScenes.push({
        key: "hero",
        isClean: false,
        label: state.hero.title || "Portada",
        type: "hero",
      });
    }

    if (state.settings.showMenu) {
      nextScenes.push({
        key: "menu",
        isClean: false,
        label: state.menu.title || "Menu",
        type: "menu",
      });
    }

    if (state.settings.showVideo) {
      nextScenes.push({
        key: "video",
        isClean: false,
        label: state.video.title || "Video",
        type: "video",
        src: state.video.src || DEFAULT_VIDEO_SRC,
      });
    }

    return nextScenes;
  }, [state]);

  useEffect(() => {
    const pendingVideoScenes = scenes.filter((scene) => scene.type === "video" && scene.src && !videoDurationMsByKey[scene.key]);
    if (pendingVideoScenes.length === 0) {
      return undefined;
    }

    const cleanupFns = pendingVideoScenes.map((scene) => {
      const probeVideo = document.createElement("video");
      probeVideo.preload = "metadata";
      probeVideo.src = scene.src;

      const handleLoadedMetadata = () => {
        if (Number.isFinite(probeVideo.duration) && probeVideo.duration > 0) {
          setVideoDurationMsByKey((currentMap) => {
            const nextDurationMs = Math.round(probeVideo.duration * 1000);
            if (currentMap[scene.key] === nextDurationMs) {
              return currentMap;
            }

            return { ...currentMap, [scene.key]: nextDurationMs };
          });
        }
      };

      probeVideo.addEventListener("loadedmetadata", handleLoadedMetadata);
      probeVideo.load();

      return () => {
        probeVideo.removeEventListener("loadedmetadata", handleLoadedMetadata);
        probeVideo.src = "";
      };
    });

    return () => {
      cleanupFns.forEach((cleanup) => cleanup());
    };
  }, [scenes, videoDurationMsByKey]);

  useEffect(() => {
    if (!syncWithClock || !autoRotate || scenes.length <= 1 || !liveStartAt) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      setClockTick(Date.now());
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [autoRotate, liveStartAt, scenes.length, syncWithClock]);

  const sceneDurationMs = useMemo(() => {
    return scenes.map((scene) => {
      if (scene.type !== "video") {
        return defaultDurationMs;
      }

      return Math.max(defaultDurationMs, videoDurationMsByKey[scene.key] || defaultDurationMs);
    });
  }, [defaultDurationMs, scenes, videoDurationMsByKey]);

  const syncedSceneIndex = useMemo(() => {
    if (!syncWithClock || !autoRotate || scenes.length <= 1 || !liveStartAt) {
      return null;
    }

    const cycleDurationMs = sceneDurationMs.reduce((total, durationMs) => total + durationMs, 0);
    if (cycleDurationMs <= 0) {
      return 0;
    }

    let remainingMs = Math.max(0, clockTick - liveStartAt) % cycleDurationMs;

    for (let index = 0; index < sceneDurationMs.length; index += 1) {
      if (remainingMs < sceneDurationMs[index]) {
        return index;
      }

      remainingMs -= sceneDurationMs[index];
    }

    return 0;
  }, [autoRotate, clockTick, liveStartAt, sceneDurationMs, scenes.length, syncWithClock]);

  const resolvedSceneIndex = scenes.length === 0
    ? 0
    : Math.min(
        scenes.length - 1,
        Math.max(0, isControlled ? sceneIndex : syncedSceneIndex ?? internalSceneIndex),
      );
  const currentScene = scenes[resolvedSceneIndex] || null;
  const hidePlayerOverlay = Boolean(isPlayerMode && currentScene?.isClean);
  const shouldLoopCurrentVideo = scenes.length <= 1;

  function rememberVideoDuration(sceneKey, durationMs) {
    setVideoDurationMsByKey((currentMap) => {
      const nextDurationMs = Math.round(durationMs);
      if (currentMap[sceneKey] === nextDurationMs) {
        return currentMap;
      }

      return { ...currentMap, [sceneKey]: nextDurationMs };
    });
  }

  function handleCurrentVideoEnded() {
    if (isControlled || scenes.length <= 1 || (syncWithClock && liveStartAt)) {
      return;
    }

    setInternalSceneIndex((currentIndex) => (currentIndex + 1) % scenes.length);
  }

  function setSceneIndex(nextIndex) {
    if (!isControlled) {
      setInternalSceneIndex(nextIndex);
    }

    if (typeof onSceneChange === "function") {
      onSceneChange(nextIndex);
    }
  }

  useEffect(() => {
    if (typeof onSceneChange !== "function") {
      return;
    }

    onSceneChange(resolvedSceneIndex);
  }, [onSceneChange, resolvedSceneIndex]);

  useEffect(() => {
    setSceneIndex(0);
  }, [
    state.settings.rotationSeconds,
    state.settings.showHero,
    state.settings.showMenu,
    state.settings.showVideo,
    state.settings.showGallery,
    state.settings.mediaItems,
    state.settings.galleryImages,
    state.hero.title,
    state.menu.title,
    state.video.title,
  ]);

  useEffect(() => {
    if (!autoRotate || scenes.length <= 1 || (syncWithClock && liveStartAt)) {
      return undefined;
    }

    const durationMs = currentScene?.type === "video"
      ? Math.max(defaultDurationMs, videoDurationMsByKey[currentScene.key] || defaultDurationMs)
      : defaultDurationMs;

    const timeoutId = window.setTimeout(() => {
      setInternalSceneIndex((currentIndex) => (currentIndex + 1) % scenes.length);
    }, durationMs);

    return () => window.clearTimeout(timeoutId);
  }, [autoRotate, currentScene, defaultDurationMs, isControlled, liveStartAt, scenes.length, syncWithClock, videoDurationMsByKey]);

  useEffect(() => {
    if (isPlayerMode || !containerRef.current) {
      return undefined;
    }

    const observer = new ResizeObserver((entries) => {
      if (entries[0]) {
        setScale(entries[0].contentRect.width / 1920);
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [isPlayerMode]);

  const innerContent = (
    <main className="relative h-full w-full">
      {currentScene ? (
        currentScene.type === "video" ? (
          currentScene.key === "video" ? (
            <LegacyVideoScene
              key={currentScene.key}
              state={state}
              shouldLoop={shouldLoopCurrentVideo}
              onDurationChange={(durationMs) => rememberVideoDuration(currentScene.key, durationMs)}
              onEnded={handleCurrentVideoEnded}
            />
          ) : (
            <MediaScene
              key={currentScene.key}
              item={currentScene.item}
              shouldLoop={shouldLoopCurrentVideo}
              onDurationChange={(durationMs) => rememberVideoDuration(currentScene.key, durationMs)}
              onEnded={handleCurrentVideoEnded}
            />
          )
        ) : currentScene.key === "hero" ? (
          <LegacyHeroScene key={currentScene.key} state={state} />
        ) : currentScene.key === "menu" ? (
          <LegacyMenuScene key={currentScene.key} state={state} />
        ) : (
          <MediaScene key={currentScene.key} item={currentScene.item} />
        )
      ) : (
        <article className="flex h-full w-full items-center justify-center bg-slate-900">
          <div className="flex flex-col items-center gap-6 rounded-3xl bg-slate-800 p-12 text-center shadow-2xl">
            <span className="material-symbols-outlined text-slate-500" style={{ fontSize: "4rem" }}>visibility_off</span>
            <div>
              <h2 className="mb-2 font-display text-4xl font-bold text-white">No hay medios activos</h2>
              <p className="text-xl text-slate-400">Agrega al menos una imagen o video en el panel.</p>
            </div>
          </div>
        </article>
      )}

      {scenes.length > 1 && !hidePlayerOverlay && isPlayerMode ? (
        <footer className="absolute bottom-8 right-12 z-50 flex gap-3 rounded-full border border-white/10 bg-black/50 px-6 py-3 backdrop-blur-md">
          {scenes.map((scene, index) => (
            <button
              key={`indicator-${scene.key}`}
              className={`h-3 rounded-full transition-all duration-500 ${
                index === resolvedSceneIndex ? "w-12 bg-amber-400" : "w-4 bg-slate-600"
              }`}
              type="button"
              onClick={() => setSceneIndex(index)}
              aria-label={scene.label}
            />
          ))}
        </footer>
      ) : null}
    </main>
  );

  if (isPlayerMode) {
    return <div className="relative h-screen w-screen overflow-hidden bg-black font-sans">{innerContent}</div>;
  }

  return (
    <div ref={containerRef} className="relative aspect-video w-full overflow-hidden rounded-[2rem] bg-black">
      <div
        className="absolute left-0 top-0 origin-top-left overflow-hidden bg-black font-sans"
        style={{ width: "1920px", height: "1080px", transform: `scale(${scale})` }}
      >
        {innerContent}
      </div>
    </div>
  );
}
