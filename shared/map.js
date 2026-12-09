const launchCatwalk = Object.freeze({ x: 752, y: 274, w: 224, h: 20 })

export const MAP = Object.freeze({
  id: 'neon-foundry',
  name: 'Neon Foundry',
  width: 3600,
  height: 576,
  grid: 32,
  respawnY: 438,
  startX: 96,
  finishX: 3504,
  openingSpikeSlot: 'bay-2',
  checkpoints: [1056, 2176],
  protectedAreas: [
    { x: 0, y: 0, w: 256, h: 576 },
    { x: 976, y: 0, w: 160, h: 576 },
    { x: 2096, y: 0, w: 160, h: 576 },
    { x: 3392, y: 0, w: 208, h: 576 },
  ],
  routeClearance: [
    { x: 0, y: 0, w: 3600, h: 384 },
    { x: 608, y: 384, w: 208, h: 192 },
    { x: 1408, y: 384, w: 224, h: 192 },
    { x: 2464, y: 384, w: 208, h: 192 },
  ],
  launchCatwalk,
  platforms: [
    launchCatwalk,
    { x: 0, y: 480, w: 672, h: 96 },
    { x: 752, y: 480, w: 720, h: 96 },
    { x: 1568, y: 480, w: 960, h: 96 },
    { x: 2608, y: 480, w: 992, h: 96 },
    { x: 320, y: 352, w: 128, h: 24 },
    { x: 800, y: 352, w: 128, h: 24 },
    { x: 1216, y: 352, w: 192, h: 24 },
    { x: 1664, y: 352, w: 160, h: 24 },
    { x: 1920, y: 320, w: 128, h: 24 },
    { x: 2336, y: 352, w: 160, h: 24 },
    { x: 2720, y: 352, w: 192, h: 24 },
    { x: 3088, y: 352, w: 160, h: 24 },
  ],
  // Slots are spaced apart and clear of pit edges and protected areas.
  // All variants fit their 64 × 96 envelope so the air above each slot stays open.
  slots: [352, 512, 864, 1216, 1728, 1952, 2368, 2752, 3008, 3200].map((x, i) => ({
    id: `bay-${i + 1}`, x, y: 384, w: 64, h: 96,
  })),
  coins: [
    [288, 438], [382, 320], [504, 438], [711, 400], [862, 317], [1168, 438],
    [1332, 317], [1518, 393], [1725, 317], [1850, 438], [1982, 285], [2266, 438],
    [2424, 317], [2568, 400], [2794, 317], [2900, 438], [3125, 320], [3318, 438],
    [842, 246], [914, 246],
  ].map(([x, y], i) => ({ id: `coin-${i + 1}`, x, y, radius: 12 })),
})
