"use client";

import { useEffect, useMemo, useState } from "react";
import { BADGES } from "../../lib/badges";
import { LEVELS } from "../../lib/skills";
import { BUSINESS_NAME } from "../../lib/brand";
import { levelName } from "../../lib/display";

type Props = {
  // Index in LEVELS of the level just finished.
  finished: number;
  childName: string;
  onClose: () => void;
};

const CONFETTI = ["#FFC845", "#FFFFFF", "#FF8C7A", "#2EBE4F", "#8EC3F0"];

function today(): string {
  return new Date().toLocaleDateString("en-SG", { day: "numeric", month: "short", year: "numeric" });
}

// Draws the certificate as a picture (1080 x 1350, fits WhatsApp and Instagram).
function drawCertificate(childName: string, finished: number): HTMLCanvasElement {
  const badge = BADGES[finished];
  const next = BADGES[finished + 1];
  const level = LEVELS[finished];
  const c = document.createElement("canvas");
  c.width = 1080;
  c.height = 1350;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0E9AA7";
  g.fillRect(0, 0, 1080, 1350);
  for (let i = 0; i < 40; i++) {
    g.save();
    g.fillStyle = CONFETTI[i % CONFETTI.length];
    // Confetti down both sides, clear of the title.
    const x = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = Math.abs(Math.sin(i * 78.233) * 12345.6789) % 1;
    g.translate(i % 2 ? 1060 - x * 240 : 20 + x * 240, 30 + y * 360);
    g.rotate(i);
    g.fillRect(-10, -16, 20, 32);
    g.restore();
  }
  const card = { x: 80, y: 420, w: 920, h: 860, r: 60 };
  g.fillStyle = "#FFFFFF";
  g.strokeStyle = "#FFC845";
  g.lineWidth = 14;
  g.beginPath();
  g.roundRect(card.x, card.y, card.w, card.h, card.r);
  g.fill();
  g.stroke();
  g.fillStyle = badge.colour;
  g.beginPath();
  g.arc(540, 420, 140, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 16;
  g.strokeStyle = "#FFFFFF";
  g.stroke();
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "150px serif";
  g.fillText(badge.emoji, 540, 430);
  g.fillStyle = "#FFFFFF";
  g.font = "700 72px Fredoka, sans-serif";
  g.fillText("Level up!", 540, 100);
  g.font = "800 40px Nunito, sans-serif";
  g.fillText(`${levelName(level.code)} complete`, 540, 175);
  g.fillStyle = "#0B7A85";
  g.font = "800 34px Nunito, sans-serif";
  g.fillText("CERTIFICATE OF ACHIEVEMENT", 540, 640);
  g.fillStyle = "#13343B";
  g.font = "700 78px Fredoka, sans-serif";
  g.fillText(`${childName.split(" ")[0]} is now a ${badge.name}!`, 540, 740, 860);
  g.fillStyle = "#3D6A70";
  g.font = "700 40px Nunito, sans-serif";
  g.fillText(`Passed all ${level.skills.length} skills of ${levelName(level.code)}`, 540, 835, 860);
  g.setLineDash([16, 14]);
  g.strokeStyle = "#D5E6E8";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(150, 920);
  g.lineTo(930, 920);
  g.stroke();
  g.font = "800 34px Nunito, sans-serif";
  g.fillText(`${today()}  ·  ${BUSINESS_NAME}`, 540, 990, 860);
  if (next) {
    g.fillStyle = "#0B7A85";
    g.fillText(`Next up: ${next.emoji} ${next.name} badge (${levelName(next.level)})`, 540, 1140, 860);
  }
  return c;
}

// The party screen a parent sees the first time they open the app after their
// child moves up a level: confetti, the new badge and a certificate to keep.
export default function LevelUp({ finished, childName, onClose }: Props) {
  const badge = BADGES[finished];
  const next = BADGES[finished + 1];
  const level = LEVELS[finished];
  const first = childName.split(" ")[0];
  const [saving, setSaving] = useState(false);
  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        left: (i * 37) % 100,
        delay: (i % 7) * 0.35,
        colour: CONFETTI[i % CONFETTI.length],
        spin: (i * 53) % 360,
      })),
    []
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!badge || !level) return null;

  const message = `🎉 ${first} just finished ${levelName(level.code)} at ${BUSINESS_NAME} and earned the ${badge.emoji} ${badge.name} badge!`;

  const savePicture = async () => {
    setSaving(true);
    try {
      await document.fonts?.ready;
      const canvas = drawCertificate(childName, finished);
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
      if (!blob) return;
      const file = new File([blob], `${first}-${badge.name}-certificate.png`, { type: "image/png" });
      // On phones this opens the share sheet (save to photos, WhatsApp, etc).
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text: message });
          return;
        } catch {
          // The parent closed the share sheet.
          return;
        }
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="levelup" role="dialog" aria-modal="true" aria-label={`${first} levelled up`}>
      <div className="levelup-sky" aria-hidden="true">
        {pieces.map((p, i) => (
          <span
            key={i}
            className="confetti"
            style={{
              left: `${p.left}%`,
              background: p.colour,
              animationDelay: `${p.delay}s`,
              transform: `rotate(${p.spin}deg)`,
            }}
          />
        ))}
      </div>
      <button className="levelup-close" onClick={onClose} aria-label="Close">
        ✕
      </button>
      <div className="levelup-head">
        🎉 Level up! 🎉
        <small>{levelName(level.code)} complete</small>
      </div>
      <div className="cert">
        <span className="badge-medal big" style={{ background: badge.colour }} aria-hidden="true">
          {badge.emoji}
        </span>
        <div className="cert-kicker">Certificate of achievement</div>
        <h2>
          {first} is now a {badge.name}!
        </h2>
        <p>
          Passed all {level.skills.length} skills of {levelName(level.code)}.
        </p>
        <div className="cert-line" />
        <div className="cert-sig">
          <span>{today()}</span>
          <span>{BUSINESS_NAME}</span>
        </div>
        {next && (
          <div className="cert-next">
            Next up: {next.emoji} {next.name} badge ({levelName(next.level)})
          </div>
        )}
      </div>
      <div className="levelup-btns">
        <a
          className="btn btn-block levelup-wa"
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
        >
          Share on WhatsApp
        </a>
        <button className="btn btn-outline btn-block" onClick={savePicture} disabled={saving}>
          {saving ? "Making picture…" : "Save picture"}
        </button>
      </div>
    </div>
  );
}
