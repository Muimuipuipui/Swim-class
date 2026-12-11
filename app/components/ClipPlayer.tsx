"use client";

import { useEffect, useRef, useState } from "react";
import type { Clip } from "../../lib/skills";

const ORIGIN = "https://www.youtube-nocookie.com";

function clipUrl(clip: Clip) {
  const q = new URLSearchParams({
    start: String(clip.start),
    end: String(clip.end),
    autoplay: "1",
    mute: "1",
    playsinline: "1",
    rel: "0",
    modestbranding: "1",
    iv_load_policy: "3",
    disablekb: "1",
    enablejsapi: "1",
  });
  if (typeof window !== "undefined") q.set("origin", window.location.origin);
  return `${ORIGIN}/embed/${clip.id}?${q}`;
}

// Plays just one skill from SwimSafer's video. When the skill is over it pauses
// and fades to a "Watch again" cover, so it never runs on into the next skill or
// YouTube's suggested videos.
export default function ClipPlayer({ clip, label }: { clip: Clip; label: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [run, setRun] = useState(0);
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    const send = (func: string, args: unknown[] = []) =>
      frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), ORIGIN);

    const onMessage = (e: MessageEvent) => {
      if (e.origin !== ORIGIN || e.source !== frame.current?.contentWindow) return;
      let msg: { event?: string; info?: { currentTime?: number; playerState?: number } };
      try {
        msg = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      const t = msg.info?.currentTime;
      const state = msg.info?.playerState;
      // Stop a moment before the next skill starts, or if YouTube reports it ended.
      if ((typeof t === "number" && t >= clip.end - 0.5) || state === 0) {
        send("pauseVideo");
        setEnded(true);
      }
    };
    window.addEventListener("message", onMessage);

    // Ask the player to keep telling us where it is.
    const listen = () =>
      frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: run }), ORIGIN);
    const el = frame.current;
    el?.addEventListener("load", listen);
    const poll = window.setInterval(listen, 1000);

    return () => {
      window.removeEventListener("message", onMessage);
      el?.removeEventListener("load", listen);
      window.clearInterval(poll);
    };
  }, [clip.end, run]);

  return (
    <div className="skill-video">
      <iframe
        key={run}
        ref={frame}
        src={clipUrl(clip)}
        title={`SwimSafer video: ${label}`}
        allow="autoplay; encrypted-media; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
      <div className={`skill-video-end${ended ? " show" : ""}`} aria-hidden={!ended}>
        <button
          className="btn btn-sm btn-primary"
          tabIndex={ended ? 0 : -1}
          onClick={() => {
            setEnded(false);
            setRun((n) => n + 1);
          }}
        >
          ↻ Watch again
        </button>
      </div>
    </div>
  );
}
