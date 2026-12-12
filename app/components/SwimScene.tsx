// Little looping cartoons of a swimmer doing each kind of skill.
// Pure SVG with built-in animation, so they work on phones and need no image files.

export type SceneKey =
  | "enter"
  | "slide"
  | "jump"
  | "bubbles"
  | "underwater"
  | "frontFloat"
  | "backFloat"
  | "glide"
  | "swimFront"
  | "swimBack"
  | "kick"
  | "tread"
  | "roll"
  | "dive"
  | "somersault"
  | "exit"
  | "help"
  | "wave"
  | "throw";

export const SCENE_CAPTION: Record<SceneKey, string> = {
  enter: "Getting into the water calmly and safely.",
  slide: "Sitting on the edge, then sliding in feet first.",
  jump: "Jumping in feet first, then coming back up.",
  bubbles: "Breathing out through the mouth and nose to make bubbles.",
  underwater: "Going under with eyes open to find something on the floor.",
  frontFloat: "Seen from above: face down in a big starfish shape, staying still.",
  backFloat: "Seen from above: tummy up in a starfish shape, ears in, relaxed.",
  glide: "Pushing off and stretching long like an arrow.",
  swimFront: "Swimming on the front with kicking legs and reaching arms.",
  swimBack: "Swimming on the back, looking up, arms going over.",
  kick: "Holding a float and kicking with straight legs.",
  tread: "Staying upright in deep water by sculling hands and kicking.",
  roll: "Rolling from the tummy onto the back to breathe and rest.",
  dive: "Diving down to swim through a hoop.",
  somersault: "Tucking up tight and rolling over in the water.",
  exit: "Climbing out of the pool safely.",
  help: "Wearing a life jacket and staying warm and calm.",
  wave: "Raising one arm high and calling out for help.",
  throw: "Throwing a float to someone in the water, without jumping in.",
};

const SKIN = "#F6C59B";
const SUIT = "#FF7A59";
const CAP = "#FFC845";
const INK = "#13343B";
const WATER = "#8FD9E0";
const WATER_DEEP = "#5CC3CD";
const DECK = "#F3E2BD";

function Water({ deck = false }: { deck?: boolean }) {
  const x = deck ? 70 : 0;
  return (
    <g>
      {deck && <rect x="0" y="52" width="70" height="98" fill={DECK} />}
      <rect x={x} y="62" width={320 - x} height="88" fill={WATER} />
      <rect x={x} y="128" width={320 - x} height="22" fill={WATER_DEEP} />
      <path
        d={`M${x} 62 q 12 -6 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0 t 24 0`}
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        opacity=".8"
      >
        <animateTransform attributeName="transform" type="translate" values="0 0;-24 0" dur="2s" repeatCount="indefinite" />
      </path>
    </g>
  );
}

function Head({ x, y, faceUp = false, bigEyes = false }: { x: number; y: number; faceUp?: boolean; bigEyes?: boolean }) {
  return (
    <g>
      <circle cx={x} cy={y} r="10" fill={SKIN} />
      <path d={`M${x - 10} ${y} a10 10 0 0 1 20 0 z`} fill={CAP} transform={faceUp ? `rotate(90 ${x} ${y})` : undefined} />
      {bigEyes ? (
        <g>
          <circle cx={x + 4} cy={y + 2} r="3.4" fill="#fff" />
          <circle cx={x + 5} cy={y + 3} r="1.8" fill={INK} />
        </g>
      ) : (
        <circle cx={x + 4} cy={faceUp ? y - 3 : y + 2} r="1.6" fill={INK} />
      )}
      {faceUp && <path d={`M${x + 2} ${y + 3} q 3 3 6 0`} stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" />}
    </g>
  );
}

// A swimmer lying flat, facing right, centred on (0,0).
function FlatKid({
  faceUp = false,
  kicking = true,
  arms = "forward",
  bigEyes = false,
  armSpin = false,
}: {
  faceUp?: boolean;
  kicking?: boolean;
  arms?: "forward" | "wide" | "board";
  bigEyes?: boolean;
  armSpin?: boolean;
}) {
  const kick = (from: string) =>
    kicking ? <animateTransform attributeName="transform" type="rotate" values={from} dur=".5s" repeatCount="indefinite" /> : null;
  return (
    <g>
      <g>
        <line x1="-14" y1="-3" x2="-36" y2="-5" stroke={SKIN} strokeWidth="6" strokeLinecap="round" />
        {kick("-14 -14 0;14 -14 0;-14 -14 0")}
      </g>
      <g>
        <line x1="-14" y1="3" x2="-36" y2="5" stroke={SKIN} strokeWidth="6" strokeLinecap="round" />
        {kick("14 -14 0;-14 -14 0;14 -14 0")}
      </g>
      <rect x="-17" y="-8" width="34" height="16" rx="8" fill={SUIT} />
      {arms === "forward" && !armSpin && (
        <line x1="12" y1="-5" x2="44" y2="-6" stroke={SKIN} strokeWidth="5" strokeLinecap="round" />
      )}
      {armSpin && (
        <g>
          <line x1="12" y1="0" x2="12" y2="-22" stroke={SKIN} strokeWidth="5" strokeLinecap="round" />
          <animateTransform attributeName="transform" type="rotate" values="0 12 0;360 12 0" dur="1.4s" repeatCount="indefinite" />
        </g>
      )}
      {arms === "wide" && (
        <g>
          <line x1="10" y1="-6" x2="30" y2="-22" stroke={SKIN} strokeWidth="5" strokeLinecap="round" />
          <line x1="10" y1="6" x2="30" y2="22" stroke={SKIN} strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
      {arms === "board" && (
        <g>
          <line x1="12" y1="-4" x2="40" y2="-4" stroke={SKIN} strokeWidth="5" strokeLinecap="round" />
          <rect x="38" y="-10" width="30" height="12" rx="5" fill={CAP} stroke={INK} strokeWidth="1.5" />
        </g>
      )}
      <Head x={26} y={0} faceUp={faceUp} bigEyes={bigEyes} />
    </g>
  );
}

// A swimmer upright, hips at (0,0).
function UprightKid({ jacket = false, waving = false, sculling = false }: { jacket?: boolean; waving?: boolean; sculling?: boolean }) {
  return (
    <g>
      <line x1="-4" y1="0" x2="-7" y2="22" stroke={SKIN} strokeWidth="6" strokeLinecap="round" />
      <line x1="4" y1="0" x2="7" y2="22" stroke={SKIN} strokeWidth="6" strokeLinecap="round" />
      <rect x="-9" y="-26" width="18" height="30" rx="8" fill={jacket ? CAP : SUIT} stroke={jacket ? INK : "none"} strokeWidth="1.5" />
      <g>
        <line x1="-8" y1="-20" x2="-26" y2="-10" stroke={SKIN} strokeWidth="5" strokeLinecap="round" />
        {sculling && <animateTransform attributeName="transform" type="rotate" values="-15 -8 -20;15 -8 -20;-15 -8 -20" dur="1s" repeatCount="indefinite" />}
      </g>
      <g>
        {waving ? (
          <line x1="8" y1="-22" x2="20" y2="-52" stroke={SKIN} strokeWidth="5" strokeLinecap="round" />
        ) : (
          <line x1="8" y1="-20" x2="26" y2="-10" stroke={SKIN} strokeWidth="5" strokeLinecap="round" />
        )}
        {(waving || sculling) && (
          <animateTransform
            attributeName="transform"
            type="rotate"
            values={waving ? "-12 8 -22;12 8 -22;-12 8 -22" : "15 8 -20;-15 8 -20;15 8 -20"}
            dur={waving ? ".6s" : "1s"}
            repeatCount="indefinite"
          />
        )}
      </g>
      <Head x={0} y={-38} />
    </g>
  );
}

function Bob({ children, x, y, amount = 3 }: { children: React.ReactNode; x: number; y: number; amount?: number }) {
  return (
    <g>
      <g transform={`translate(${x} ${y})`}>{children}</g>
      <animateTransform attributeName="transform" type="translate" values={`0 0;0 ${amount};0 0`} dur="2s" repeatCount="indefinite" />
    </g>
  );
}

function Bubbles({ x, y }: { x: number; y: number }) {
  return (
    <g fill="#fff" opacity=".9">
      {[0, 0.6, 1.2].map((delay, i) => (
        <circle key={i} cx={x + i * 4} cy={y} r={3 - i * 0.5}>
          <animate attributeName="cy" values={`${y};${y - 40}`} dur="1.8s" begin={`${delay}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values="1;0" dur="1.8s" begin={`${delay}s`} repeatCount="indefinite" />
        </circle>
      ))}
    </g>
  );
}

function Moving({ children, from, to, dur = "4s", y }: { children: React.ReactNode; from: number; to: number; dur?: string; y: number }) {
  return (
    <g>
      {children}
      <animateTransform attributeName="transform" type="translate" values={`${from} ${y};${to} ${y}`} dur={dur} repeatCount="indefinite" />
    </g>
  );
}

// The pool seen from above: water all over, two lane ropes, and soft light ripples.
function TopWater() {
  const rope = (y: number) => (
    <g>
      <line x1="0" y1={y} x2="320" y2={y} stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity=".9" />
      <line x1="0" y1={y} x2="320" y2={y} stroke="#FF7A59" strokeWidth="6" strokeDasharray="10 14" />
    </g>
  );
  return (
    <g>
      <rect x="0" y="-20" width="320" height="170" fill={WATER} />
      <rect x="0" y="-20" width="320" height="170" fill={WATER_DEEP} opacity=".25" />
      {[[50, 30], [250, 110], [270, 20], [40, 120]].map(([x, y], i) => (
        <path key={i} d={`M${x - 14} ${y} q 7 -5 14 0 t 14 0`} stroke="#fff" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity=".55">
          <animateTransform attributeName="transform" type="translate" values="0 0;8 0;0 0" dur={`${3 + i}s`} repeatCount="indefinite" />
        </path>
      ))}
      {rope(-8)}
      {rope(138)}
    </g>
  );
}

// Rings spreading out on the surface around a still swimmer.
function Ripples({ x, y }: { x: number; y: number }) {
  return (
    <g>
      {[0, 1.5].map((delay) => (
        <circle key={delay} cx={x} cy={y} r="40" fill="none" stroke="#fff" strokeWidth="2.5" opacity="0">
          <animate attributeName="r" values="40;78" dur="3s" begin={`${delay}s`} repeatCount="indefinite" />
          <animate attributeName="opacity" values=".7;0" dur="3s" begin={`${delay}s`} repeatCount="indefinite" />
        </circle>
      ))}
    </g>
  );
}

// A starfish float seen from straight above, head to the right, centred on (0,0).
// Face down shows the back of the cap; face up shows the face looking at you.
function StarKidTop({ faceUp = false }: { faceUp?: boolean }) {
  const limb = (x1: number, y1: number, x2: number, y2: number, w: number) => (
    <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={SKIN} strokeWidth={w} strokeLinecap="round" />
  );
  return (
    <g>
      {limb(-12, -6, -44, -26, 8)}
      {limb(-12, 6, -44, 26, 8)}
      {limb(12, -8, 34, -38, 7)}
      {limb(12, 8, 34, 38, 7)}
      <ellipse cx="0" cy="0" rx="20" ry="13" fill={SUIT} />
      {faceUp ? (
        <g>
          <circle cx="30" cy="0" r="12" fill={SKIN} />
          <path d="M30 -12 a12 12 0 0 1 0 24 z" fill={CAP} />
          <circle cx="31" cy="-4.5" r="1.7" fill={INK} />
          <circle cx="31" cy="4.5" r="1.7" fill={INK} />
          <path d="M23 -3.5 q -3 3.5 0 7" stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <circle cx="30" cy="0" r="12" fill={CAP} />
          <path d="M20 0 h20" stroke="#fff" strokeWidth="2" opacity=".6" strokeLinecap="round" />
          <ellipse cx="22" cy="-11" rx="3" ry="2.2" fill={SKIN} />
          <ellipse cx="22" cy="11" rx="3" ry="2.2" fill={SKIN} />
        </g>
      )}
    </g>
  );
}

// Floats drift a little and turn slowly, the way a relaxed swimmer does.
function Drift({ children, x, y }: { children: React.ReactNode; x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g>
        {children}
        <animateTransform attributeName="transform" type="rotate" values="-4;4;-4" dur="6s" repeatCount="indefinite" />
      </g>
    </g>
  );
}

function Scene({ scene }: { scene: SceneKey }) {
  switch (scene) {
    case "enter":
    case "slide":
      return (
        <g>
          <Water deck />
          <g>
            <UprightKid />
            <animateTransform
              attributeName="transform"
              type="translate"
              values="52 40;52 40;96 92;96 92"
              keyTimes="0;0.35;0.7;1"
              dur="3.5s"
              repeatCount="indefinite"
            />
          </g>
        </g>
      );
    case "jump":
      return (
        <g>
          <Water deck />
          <g>
            <UprightKid />
            <animateTransform
              attributeName="transform"
              type="translate"
              values="40 30;100 14;150 92;150 92"
              keyTimes="0;0.35;0.7;1"
              dur="3s"
              repeatCount="indefinite"
            />
          </g>
        </g>
      );
    case "exit":
      return (
        <g>
          <Water deck />
          <g>
            <UprightKid />
            <animateTransform
              attributeName="transform"
              type="translate"
              values="110 92;110 92;50 30;50 30"
              keyTimes="0;0.3;0.7;1"
              dur="3.5s"
              repeatCount="indefinite"
            />
          </g>
        </g>
      );
    case "bubbles":
      return (
        <g>
          <Water />
          <Bob x={160} y={96}>
            <UprightKid />
          </Bob>
          <Bubbles x={166} y={58} />
        </g>
      );
    case "underwater":
      return (
        <g>
          <Water />
          <path d="M232 132 l4 8 9 1 -7 6 2 9 -8 -5 -8 5 2 -9 -7 -6 9 -1z" fill={CAP} stroke={INK} strokeWidth="1.2" />
          <g>
            <g transform="rotate(20)">
              <FlatKid bigEyes kicking />
            </g>
            <animateTransform attributeName="transform" type="translate" values="70 90;180 112;70 90" dur="4s" repeatCount="indefinite" />
          </g>
          <Bubbles x={110} y={86} />
        </g>
      );
    case "frontFloat":
      return (
        <g>
          <TopWater />
          <Ripples x={160} y={65} />
          <Drift x={160} y={65}>
            <StarKidTop />
          </Drift>
        </g>
      );
    case "backFloat":
      return (
        <g>
          <TopWater />
          <Ripples x={160} y={65} />
          <Drift x={160} y={65}>
            <StarKidTop faceUp />
          </Drift>
        </g>
      );
    case "glide":
      return (
        <g>
          <Water />
          <Moving from={30} to={290} y={72} dur="3s">
            <FlatKid kicking={false} />
          </Moving>
        </g>
      );
    case "swimFront":
      return (
        <g>
          <Water />
          <Moving from={30} to={290} y={68} dur="5s">
            <FlatKid armSpin />
          </Moving>
        </g>
      );
    case "swimBack":
      return (
        <g>
          <Water />
          <Moving from={30} to={290} y={66} dur="5s">
            <FlatKid armSpin faceUp />
          </Moving>
        </g>
      );
    case "kick":
      return (
        <g>
          <Water />
          <Moving from={30} to={260} y={68} dur="6s">
            <FlatKid arms="board" />
          </Moving>
        </g>
      );
    case "tread":
      return (
        <g>
          <Water />
          <Bob x={160} y={84} amount={5}>
            <UprightKid sculling />
          </Bob>
        </g>
      );
    case "help":
      return (
        <g>
          <Water />
          <Bob x={160} y={84} amount={4}>
            <UprightKid jacket />
          </Bob>
        </g>
      );
    case "wave":
      return (
        <g>
          <Water />
          <Bob x={160} y={84} amount={4}>
            <UprightKid waving />
          </Bob>
        </g>
      );
    case "roll":
      return (
        <g>
          <Water />
          <g transform="translate(160 68)">
            <g>
              <FlatKid kicking={false} arms="wide" />
              <animateTransform
                attributeName="transform"
                type="scale"
                values="1 1;1 1;1 -1;1 -1;1 1"
                keyTimes="0;0.3;0.45;0.85;1"
                dur="4s"
                repeatCount="indefinite"
              />
            </g>
          </g>
        </g>
      );
    case "dive":
      return (
        <g>
          <Water />
          <ellipse cx="230" cy="128" rx="6" ry="18" fill="none" stroke={SUIT} strokeWidth="4" />
          <g>
            <g transform="rotate(25)">
              <FlatKid kicking />
            </g>
            <animateTransform attributeName="transform" type="translate" values="40 70;240 124;240 124" keyTimes="0;0.8;1" dur="3.5s" repeatCount="indefinite" />
          </g>
        </g>
      );
    case "somersault":
      return (
        <g>
          <Water />
          <g transform="translate(160 100)">
            <g>
              <line x1="-6" y1="10" x2="-20" y2="18" stroke={SKIN} strokeWidth="6" strokeLinecap="round" />
              <line x1="4" y1="12" x2="-10" y2="22" stroke={SKIN} strokeWidth="6" strokeLinecap="round" />
              <circle cx="0" cy="0" r="17" fill={SUIT} />
              <circle cx="10" cy="-14" r="10" fill={SKIN} />
              <path d="M0 -14 a10 10 0 0 1 20 0 z" fill={CAP} />
              <animateTransform attributeName="transform" type="rotate" values="0;360" dur="2s" repeatCount="indefinite" />
            </g>
          </g>
        </g>
      );
    case "throw":
      return (
        <g>
          <Water deck />
          <g transform="translate(40 30)">
            <UprightKid />
          </g>
          <Bob x={230} y={84} amount={4}>
            <UprightKid waving />
          </Bob>
          <g>
            <circle cx="0" cy="0" r="9" fill="none" stroke={SUIT} strokeWidth="5" />
            <animateTransform
              attributeName="transform"
              type="translate"
              values="64 10;150 -10;214 62;214 62"
              keyTimes="0;0.4;0.75;1"
              dur="3s"
              repeatCount="indefinite"
            />
          </g>
        </g>
      );
  }
}

export default function SwimScene({ scene, label }: { scene: SceneKey; label: string }) {
  return (
    <svg className="swim-scene" viewBox="0 0 320 170" role="img" aria-label={`Cartoon of a child: ${label}`}>
      <rect width="320" height="170" fill="#E6F7F5" />
      <g transform="translate(0 20)">
        <Scene scene={scene} />
      </g>
    </svg>
  );
}
