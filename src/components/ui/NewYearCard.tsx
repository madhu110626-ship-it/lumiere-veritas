"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  NEW_YEAR_END,
  beginNewYear,
  endNewYear,
  isNewYearPending,
  isPrivatePath,
} from "@/lib/newYear";
import styles from "./NewYearCard.module.css";

type Phase = "hidden" | "open" | "closing";
type Music = "idle" | "playing" | "blocked" | "muted" | "ended";

const confetti = Array.from({ length: 32 }, (_, i) => ({
  left: (i * 37 + 7) % 100,
  delay: -((i * 0.43) % 5),
  duration: 4.8 + (i % 5) * 0.65,
  drift: ((i * 29) % 100) - 50,
  color: ["#C9A45C", "#EE5A4C", "#E4C27A", "#FFF8EE", "#9C7428"][i % 5],
  size: 5 + (i % 4) * 2,
  round: i % 3 === 0,
}));

const sparkles = [
  { x: 10, y: 12, size: 18, delay: 0 },
  { x: 86, y: 22, size: 14, delay: -0.7 },
  { x: 7, y: 48, size: 12, delay: -1.2 },
  { x: 91, y: 53, size: 18, delay: -0.3 },
  { x: 9, y: 69, size: 14, delay: -1.6 },
  { x: 88, y: 85, size: 12, delay: -1 },
  { x: 25, y: 6, size: 10, delay: -0.5 },
  { x: 72, y: 8, size: 11, delay: -1.4 },
];

const fireworks = [
  { x: "13%", y: "22%", color: "#E4C27A", delay: 0 },
  { x: "87%", y: "32%", color: "#F08A78", delay: 0.65 },
  { x: "82%", y: "78%", color: "#E4C27A", delay: 1.3 },
  { x: "15%", y: "73%", color: "#FFF1D2", delay: 1.9 },
];

export function NewYearCard() {
  const pathname = usePathname();
  const privatePage = isPrivatePath(pathname);
  const [phase, setPhase] = useState<Phase>("hidden");
  const [music, setMusic] = useState<Music>("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const phaseRef = useRef<Phase>("hidden");
  const musicRef = useRef<Music>("idle");
  const fadeRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<(immediate?: boolean) => void>(() => {});

  const updateMusic = (value: Music) => {
    musicRef.current = value;
    setMusic(value);
  };

  const stopMusic = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      try { audio.currentTime = 0; } catch {}
    }
  }, []);

  const playMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || phaseRef.current !== "open") return;
    if (Date.now() >= NEW_YEAR_END) {
      closeRef.current(true);
      return;
    }
    if (!audio.paused || musicRef.current === "playing" || musicRef.current === "ended" || musicRef.current === "muted") return;
    try {
      audio.volume = 0.4;
      const p = audio.play();
      if (p) {
        p.then(() => {
          if (audioRef.current !== audio || phaseRef.current !== "open") {
            audio.pause();
            return;
          }
          updateMusic("playing");
        }).catch(() => {
          if (audioRef.current === audio && phaseRef.current === "open") updateMusic("blocked");
        });
      }
    } catch {
      updateMusic("blocked");
    }
  }, []);

  useEffect(() => {
    if (privatePage || !isNewYearPending(window.location.pathname)) return;

    const started = beginNewYear();
    const previousFocus = document.activeElement as HTMLElement | null;
    const audio = new Audio("/audio/new-year-2027.mp3");
    audio.preload = "auto";
    audio.volume = 0.4;
    audioRef.current = audio;
    audio.addEventListener("ended", () => updateMusic("ended"));
    audio.addEventListener("error", () => {
      if (phaseRef.current === "open") updateMusic("blocked");
    });

    phaseRef.current = "open";
    setPhase("open");
    updateMusic("idle");
    document.documentElement.classList.add("lv-newyear-lock");

    const finish = () => {
      phaseRef.current = "hidden";
      setPhase("hidden");
      stopMusic();
      document.documentElement.classList.remove("lv-newyear-lock");
      if (previousFocus && previousFocus !== document.body && document.contains(previousFocus)) {
        previousFocus.focus({ preventScroll: true });
      } else if (cardRef.current?.contains(document.activeElement)) {
        (document.activeElement as HTMLElement).blur();
      }
      endNewYear();
    };

    const close = (immediate = false) => {
      if (phaseRef.current === "hidden") return;
      stopMusic();
      if (immediate) {
        if (fadeRef.current) clearTimeout(fadeRef.current);
        finish();
        return;
      }
      if (phaseRef.current === "closing") return;
      phaseRef.current = "closing";
      setPhase("closing");
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      fadeRef.current = setTimeout(finish, reduced ? 0 : 550);
    };
    closeRef.current = close;

    const remaining = Math.max(0, 6000 - (Date.now() - started));
    const timer = setTimeout(() => close(), remaining);
    const untilEnd = NEW_YEAR_END - Date.now();
    const expiry = untilEnd <= 7000 ? setTimeout(() => close(true), Math.max(0, untilEnd)) : null;

    playMusic();

    return () => {
      clearTimeout(timer);
      if (expiry) clearTimeout(expiry);
      if (fadeRef.current) clearTimeout(fadeRef.current);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
      phaseRef.current = "hidden";
      document.documentElement.classList.remove("lv-newyear-lock");
      closeRef.current = () => {};
    };
  }, [privatePage, playMusic, stopMusic]);

  // The component stays mounted across route changes; release other popups
  // if the visitor reaches the private dashboard.
  useEffect(() => {
    if (privatePage) {
      setPhase("hidden");
      endNewYear();
    }
  }, [privatePage]);

  useEffect(() => {
    if (phase !== "open" && phase !== "closing") return;
    if (phase === "open") cardRef.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeRef.current();
      } else if (e.key === "Tab") {
        const el = cardRef.current;
        if (!el) return;
        const focusable = Array.from(el.querySelectorAll<HTMLElement>("button:not([disabled])"));
        if (!focusable.length) {
          e.preventDefault();
          el.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || document.activeElement === el)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [phase]);

  if (phase === "hidden" || privatePage) return null;

  const onCardTap = () => {
    if (musicRef.current === "blocked" || musicRef.current === "idle") playMusic();
  };

  const toggleMusic = () => {
    const audio = audioRef.current;
    if (!audio || phaseRef.current !== "open") return;
    if (musicRef.current === "playing") {
      audio.pause();
      updateMusic("muted");
    } else {
      updateMusic("idle");
      audio.currentTime = musicRef.current === "ended" ? 0 : audio.currentTime;
      playMusic();
    }
  };

  return (
    <div
      className={`${styles.overlay} ${phase === "closing" ? styles.closing : ""}`}
      data-newyear-card="2027"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeRef.current();
      }}
    >
      <div className={styles.decorations} aria-hidden="true">
        {confetti.map((c, i) => (
          <span
            key={i}
            className={styles.confetti}
            style={{
              left: `${c.left}%`,
              width: c.size,
              height: c.round ? c.size : c.size * 1.8,
              borderRadius: c.round ? "50%" : 1,
              background: c.color,
              animationDelay: `${c.delay}s`,
              animationDuration: `${c.duration}s`,
              "--drift": `${c.drift}px`,
            } as CSSProperties}
          />
        ))}
        {fireworks.map((f, i) => (
          <div key={i} className={styles.firework} style={{ left: f.x, top: f.y, color: f.color }}>
            {Array.from({ length: 12 }, (_, j) => {
              const angle = (j / 12) * Math.PI * 2;
              return (
                <i
                  key={j}
                  style={{
                    "--dx": `${Math.cos(angle) * 78}px`,
                    "--dy": `${Math.sin(angle) * 78}px`,
                    animationDelay: `${f.delay}s`,
                  } as CSSProperties}
                />
              );
            })}
          </div>
        ))}
      </div>

      <div
        ref={cardRef}
        className={styles.card}
        role="dialog"
        aria-modal="true"
        aria-label="Happy New Year 2027"
        aria-describedby="lv-newyear-message"
        tabIndex={-1}
        onClick={onCardTap}
      >
        <div className={styles.border} aria-hidden="true" />
        <div className={styles.sparkles} aria-hidden="true">
          {sparkles.map((s, i) => (
            <svg
              key={i}
              viewBox="0 0 24 24"
              style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
              fill="currentColor"
            >
              <path d="M12 0C13.2 8.2 15.8 10.8 24 12C15.8 13.2 13.2 15.8 12 24C10.8 15.8 8.2 13.2 0 12C8.2 10.8 10.8 8.2 12 0Z" />
            </svg>
          ))}
        </div>

        <button
          type="button"
          className={styles.close}
          aria-label="Close New Year greeting"
          onClick={(e) => {
            e.stopPropagation();
            closeRef.current();
          }}
        >
          <span aria-hidden="true">×</span>
        </button>

        <div className={styles.content}>
          <Image
            src="/brand/logo.png"
            alt="Lumiere Veritas Media Solutions"
            width={160}
            height={146}
            priority
            className={styles.logo}
          />
          <h2 className={styles.title}>
            <span className={styles.greeting}>Happy New Year</span>{" "}
            <span className={styles.year}>2027</span>
          </h2>
          <p id="lv-newyear-message" className={styles.message}>
            Wishing you a year of visibility and impact
          </p>
          <div className={styles.divider} aria-hidden="true"><span /></div>
          <p className={styles.signature}>Lumiere Veritas Media Solutions</p>

          <div className={styles.musicRow}>
            <button
              type="button"
              className={styles.music}
              onClick={(e) => {
                e.stopPropagation();
                toggleMusic();
              }}
              aria-label={music === "playing" ? "Mute New Year music" : "Play New Year music"}
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5 6 9H3v6h3l5 4V5Z" />
                {music === "muted"
                  ? <path d="m16 9 5 6m0-6-5 6" />
                  : <path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12" />}
              </svg>
              <span>
                {music === "playing"
                  ? "Music playing · Mute"
                  : music === "muted" || music === "ended"
                    ? "Play music"
                    : "Tap for music"}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
