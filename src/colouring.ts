/**
 * Colouring-in pages for the Doodle page (0.38.50): simple, bold outlines a four-year-old can fill with the paint pot and an
 * eight-year-old can decorate. Each is a set of SVG path strings in a 400 x 300 box, drawn once on the thumbnail (SVG) and once on
 * the paper's line layer (Path2D), so the two always match. Closed shapes on purpose: the paint pot fills one area at a time.
 * (0.38.81) A ground line runs past both edges of the paper (the picture is centred on a much wider paper at the wall), the
 * chimney comes down onto the roof and the dinosaur stands on its line, so the sky fills without the ground.
 */
export interface Colouring { id: string; name: string; paths: string[] }

/** a circle as a path (centre and radius), so every shape is one kind of thing */
const o = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

export const COLOURING: Colouring[] = [
  { id: 'dino', name: 'Dinosaur', paths: [
    'M30 205C62 198 92 186 112 165C134 141 176 131 214 140C244 147 262 131 270 102C277 76 284 56 302 50C322 44 340 55 337 69C334 81 319 83 305 81C298 97 297 121 293 151C301 171 300 190 291 205L291 262L270 262L268 216C250 221 222 223 202 221L202 262L181 262L179 219C162 215 152 213 141 211L141 262L120 262L118 206C94 212 62 214 30 205Z',
    o(316, 63, 4), 'M326 75Q331 77 336 73',
    o(170, 165, 13), o(215, 168, 10), o(250, 175, 8), o(140, 180, 8),
    'M-4000 262H4400'] },
  { id: 'truck', name: 'Truck', paths: [
    'M40 88H232V212H40Z', 'M232 130H302L342 172V212H232Z', 'M247 142H296L322 170H247Z',
    'M342 196H356V212H342Z', 'M60 112H212V188H60Z',
    o(96, 216, 28), o(96, 216, 10), o(290, 216, 28), o(290, 216, 10),
    'M-4000 246H4400'] },
  { id: 'rocket', name: 'Rocket', paths: [
    'M200 28C242 68 252 132 246 212H154C148 132 158 68 200 28Z',
    o(200, 108, 22), 'M154 172L112 234L157 216Z', 'M246 172L288 234L243 216Z',
    'M168 214Q200 296 232 214Z', 'M178 60H222',
    o(72, 72, 24), 'M38 80Q72 56 108 66', o(330, 60, 8), o(352, 140, 5), o(52, 190, 6)] },
  { id: 'fish', name: 'Fish', paths: [
    'M70 150C110 80 230 70 292 150C230 230 110 222 70 150Z', 'M292 150L352 98L340 150L352 202Z',
    o(124, 134, 11), o(124, 134, 4), 'M178 104Q200 64 236 98Z', 'M190 196Q206 228 230 200Z',
    'M168 96Q156 150 168 206', 'M214 100Q202 150 214 202',
    o(58, 92, 9), o(40, 62, 6), o(60, 36, 4)] },
  { id: 'house', name: 'House', paths: [
    'M100 140H300V260H100Z', 'M78 146L200 50L322 146Z', 'M254 94V58H280V114.5',
    'M180 260V196H220V260', 'M120 164H162V200H120Z', 'M238 164H280V200H238Z', 'M141 164V200M120 182H162M259 164V200M238 182H280',
    o(58, 58, 24), 'M58 20V10M58 106V96M20 58H10M106 58H96',
    'M-4000 260H4400'] },
  { id: 'butterfly', name: 'Butterfly', paths: [
    'M194 128C160 48 66 46 76 126C82 158 142 162 194 142Z', 'M206 128C240 48 334 46 324 126C318 158 258 162 206 142Z',
    'M194 156C150 162 98 206 126 244C150 270 186 226 196 184Z', 'M206 156C250 162 302 206 274 244C250 270 214 226 204 184Z',
    'M200 96C210 96 210 220 200 220C190 220 190 96 200 96Z',
    'M197 98Q180 62 166 52', 'M203 98Q220 62 234 52', o(164, 50, 5), o(236, 50, 5),
    o(130, 104, 16), o(270, 104, 16), o(150, 214, 11), o(250, 214, 11)] }
];
