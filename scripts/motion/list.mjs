// The names, words and order of the motion graphics. The pictures come from clips.mjs and objects/.
export const SCHEME = "studio";
export const FPS = 30;
const object = (id, name, description, tags) => ({ id, name, category: "objects", description, tags: ["3D", ...tags], loop: true });
const concept = (id, name, description, tags) => ({ id, name, category: "concepts", description, tags, loop: true });
const opener = (id, name, endsOn, description, tags) => ({ id, name, category: "openers", description, tags: ["opener", ...tags], loop: false, endsOn });
export const list = [
  object("electric-motor", "Electric motor", "An electric motor comes apart into its caps, bearings, rotor, coils and housing, and goes back together.", ["energy", "engineering", "manufacturing"]),
  object("battery-pack", "Battery pack", "A battery pack opens: the lid, the copper bars and four blocks of cells rise above the cooling plate.", ["energy", "electric vehicle", "storage"]),
  object("wind-turbine", "Wind turbine", "A wind turbine turns with its roof lifted, so the shaft, gearbox and generator inside can be seen at work.", ["energy", "renewable", "climate"]),
  object("robot-arm", "Robot arm", "A robot arm picks up a parcel, turns and sets it down on a second table, then brings it back.", ["automation", "manufacturing", "logistics"]),
  object("computer-chip", "Computer chip", "A computer chip comes apart above its board: the cooler, the lid, the silicon, its carrier and the socket.", ["technology", "computing", "AI"]),
  object("solar-panel", "Solar panel", "A solar panel opens into its glass, its cells, the sheets behind them and the frame.", ["energy", "renewable", "climate"]),
  object("phone", "Phone", "A phone comes apart into its screen, cameras, circuit board, battery, frame and back.", ["technology", "mobile", "product"]),
  object("office-building", "Office building", "An office building opens floor by floor and shows the desks inside, then closes again.", ["real estate", "workplace", "city"]),
  object("delivery-truck", "Delivery truck", "A delivery truck opens: the cargo box lifts off its parcels and the cab rolls forward from the frame.", ["logistics", "supply chain", "transport"]),
  object("globe", "Globe", "A desk globe turns once around, with the land raised in small white dots.", ["world", "markets", "international"]),
  concept("growth", "Growth", "A flat sheet folds itself into five rising steps, then lies down again.", ["sheets", "stages", "progress"]),
  concept("flow", "Flow", "Many lanes of dots narrow, pass through one gate and open again.", ["dots", "process", "pipeline"]),
  concept("connection", "Connection", "Lines leave one ring, reach the ring above it and draw both into one form.", ["lines", "partnership", "network"]),
  concept("cycle", "Cycle", "A ring of dots turns without an end, with a wave that runs around it.", ["dots", "loop", "recurring"]),
  concept("focus", "Focus", "Rings that drift apart find one shared center.", ["lines", "priority", "clarity"]),
  concept("balance", "Balance", "A tall form of thin discs sways and comes to rest exactly upright.", ["discs", "stability", "risk"]),
  concept("layers", "Layers", "One block opens into four levels, and a light passes through them.", ["sheets", "platform", "structure"]),
  concept("change", "Change", "A square pile turns, level by level, until it stands square again.", ["sheets", "transformation", "transition"]),
  concept("spread", "Spread", "Waves travel outward from the middle of a field of dots.", ["dots", "reach", "impact"]),
  concept("direction", "Direction", "Lines that wander on their own fall into step and form one arrow.", ["lines", "strategy", "alignment"]),
  opener("ribbon", "Ribbon", "wave-lines", "A ribbon of fine lines sweeps through and settles along the bottom edge.", ["lines", "wave"]),
  opener("rising-lines", "Rising lines", "rising-lines", "Fine lines swell up from below and rise to the upper right.", ["lines", "growth"]),
  opener("soft-folds", "Soft folds", "soft-folds", "Slow folds of thin sheets rise to the upper right.", ["sheets", "calm"]),
  opener("dot-tide", "Dot tide", "dot-tide", "A tide of small dots comes in along the bottom edge.", ["dots", "wave"]),
  opener("glass-layers", "Glass layers", "large-glass-layers", "A stack of glass slides in from the right, turns and opens into four levels.", ["sheets", "platform"]),
  opener("dot-globe", "Dot globe", "large-dot-globe", "A flat disc of dots comes in turning and swells into a globe.", ["dots", "world"]),
  opener("line-horizon", "Line horizon", "line-horizon", "The curve of a very large globe rises along the bottom edge.", ["lines", "future"]),
  opener("disc-ring", "Disc ring", "large-disc-ring", "A flat ring slides in from the right and fills out.", ["discs", "community"]),
  opener("rising-peak", "Rising peak", "large-dot-peak", "A field of dots comes up from below and springs into a peak.", ["dots", "goal"]),
  opener("large-steps", "Large steps", "large-glass-steps", "A flat sheet slides in from the right and folds into a flight of steps.", ["sheets", "plan"]),
];
