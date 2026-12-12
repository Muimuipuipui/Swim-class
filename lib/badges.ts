// One sea-creature badge for every level. A child earns a level's badge when they
// finish that level (the coach moves them up). The printable booklet uses the same
// names, emoji and colours, so change them in both places.

export type Badge = { level: string; name: string; emoji: string; colour: string };

export const BADGES: Badge[] = [
  { level: "F1", name: "Starfish", emoji: "⭐", colour: "#FFB199" },
  { level: "F2", name: "Crab", emoji: "🦀", colour: "#FF8C7A" },
  { level: "F3", name: "Pufferfish", emoji: "🐡", colour: "#FFD36E" },
  { level: "F4", name: "Clownfish", emoji: "🐠", colour: "#FFB26B" },
  { level: "F5", name: "Turtle", emoji: "🐢", colour: "#8FD694" },
  { level: "S1", name: "Penguin", emoji: "🐧", colour: "#8EC3F0" },
  { level: "S2", name: "Seal", emoji: "🦭", colour: "#B8C7D9" },
  { level: "S3", name: "Octopus", emoji: "🐙", colour: "#D3A6F0" },
  { level: "S4", name: "Shark", emoji: "🦈", colour: "#E0A36B" },
  { level: "S5", name: "Dolphin", emoji: "🐬", colour: "#C9D3DC" },
  { level: "S6", name: "Whale", emoji: "🐳", colour: "#FFD54A" },
];

export function badgeFor(level: string): Badge | undefined {
  return BADGES.find((b) => b.level === level.trim().toUpperCase());
}
