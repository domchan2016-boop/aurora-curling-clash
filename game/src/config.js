// Aurora Curling Clash — sheet geometry and match rules.
export const VIEW = { width: 1280, height: 720 };

export const SHEET = {
  left: 448,
  right: 832,
  top: 34,
  bottom: 686,
  centerX: 640,
  houseY: 178,          // tee / button
  houseOuter: 112,      // 12-foot ring radius in pixels
  houseMid: 75,         // 8-foot
  houseInner: 38,       // 4-foot
  button: 14,
  hogLineY: 318,        // far hog line: a delivered stone must cross it
  backLineY: 52,
  hackY: 628,           // delivery point
  stoneRadius: 14,
};

export const RULES = {
  ends: 4,
  stonesPerTeam: 6,
  friction: 92,         // px/s^2 of ice friction at rest weight
  sweptFriction: 54,    // sweeping polishes the ice: the stone runs farther
  curlAccel: 21,        // lateral px/s^2 from rotation, grows as stone slows
  sweptCurlFactor: 0.45,
  restitution: 0.94,    // granite on granite is nearly elastic
  stopSpeed: 4,
  minSpeed: 215,        // softest delivery (a short guard)
  maxSpeed: 575,        // firmest delivery (a peel / takeout)
};

export const TEAMS = [
  { id: 'you', name: 'YOU', color: '#e33f4e', dark: '#8f1d29', glow: 'rgba(227,63,78,.55)' },
  { id: 'cpu', name: 'AURORA CPU', color: '#f5b921', dark: '#9a6d05', glow: 'rgba(245,185,33,.55)' },
];
