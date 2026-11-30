import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/lib/motion";

const POSTER_16 = "/media/hero/hero-v4.1-poster-16x9.webp";
const POSTER_9 = "/media/hero/hero-v4.1-poster-9x16.webp";
const LOOP_16 = "/media/hero/hero-v4.1-loop-16x9.mp4";
const LOOP_9 = "/media/hero/hero-v4.1-loop-9x16.mp4";
const FILM = "/media/hero/hero-v4.1-full-1080p.mp4";
const portrait = "(max-width: 767px), (orientation: portrait)";

const HeroControlContext = createContext<{
  reduced: boolean;
  paused: boolean;
  toggle: () => void;
} | null>(null);

export function HeroPauseButton() {
  const controls = useContext(HeroControlContext);
  if (!controls || controls.reduced) return null;
  return (
    <button
      type="button"
      onClick={controls.toggle}
      aria-pressed={controls.paused}
      className="inline-flex min-h-11 items-center justify-center rounded-pill border border-white/50 bg-black/45 px-5 font-display text-sm font-semibold text-white"
    >
      {controls.paused ? "Play" : "Pause"}
    </button>
  );
}

export function HeroFilm({
  filmOpen,
  onCloseFilm,
  children,
}: {
  filmOpen: boolean;
  onCloseFilm: () => void;
  children: ReactNode;
}) {
  const reduced = usePrefersReducedMotion();
  const loopRef = useRef<HTMLVideoElement>(null);
  const filmRef = useRef<HTMLVideoElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [paused, setPaused] = useState(false);
  const [poster, setPoster] = useState(POSTER_16);
  const titleId = useId();

  useEffect(() => {
    const mq = window.matchMedia(portrait);
    const apply = () => setPoster(mq.matches ? POSTER_9 : POSTER_16);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    if (!filmOpen) return;
    closeRef.current?.focus();
    const film = filmRef.current;
    if (film) {
      film.muted = false;
      void film.play();
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseFilm();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [filmOpen, onCloseFilm]);

  function toggle() {
    const video = loopRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play();
      setPaused(false);
    } else {
      video.pause();
      setPaused(true);
    }
  }

  return (
    <HeroControlContext.Provider value={{ reduced, paused, toggle }}>
      {reduced ? (
        <picture className="absolute inset-0 -z-20">
          <source media={portrait} srcSet="/media/hero/hero-v4.1-poster-9x16.avif" type="image/avif" />
          <source media={portrait} srcSet={POSTER_9} type="image/webp" />
          <source srcSet="/media/hero/hero-v4.1-poster-16x9.avif" type="image/avif" />
          <img src={POSTER_16} alt="" className="size-full object-cover" />
        </picture>
      ) : (
        <video
          ref={loopRef}
          className="absolute inset-0 -z-20 size-full object-cover"
          muted
          autoPlay
          playsInline
          loop
          preload="metadata"
          poster={poster}
          aria-label="Aerial background"
        >
          <source media={portrait} src={LOOP_9} type="video/mp4" />
          <source src={LOOP_16} type="video/mp4" />
        </video>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-1/3 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
      {children}
      {filmOpen ? (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <div className="grid w-full max-w-5xl gap-3">
            <div className="flex items-center justify-between gap-3">
              <h2 id={titleId} className="font-display text-lg text-white">
                Watch the Film
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={onCloseFilm}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill border border-white/40 px-4 font-display text-sm font-semibold text-white"
              >
                Close
              </button>
            </div>
            <video
              ref={filmRef}
              className="max-h-[75vh] w-full bg-black"
              controls
              playsInline
              preload="none"
              poster={POSTER_16}
              src={FILM}
            />
          </div>
        </div>
      ) : null}
    </HeroControlContext.Provider>
  );
}
