import { svgWorld, TAU, seg, io, PHONE } from './_kit.js';
/* ---- Come Bye: the game's own press material and nothing drawn. Three stills from its press kit
   (public/apps/come-bye/press/, the reduced-motion frames of its three GIFs) cross-fade in order beside the
   key art, each under the kit's own caption. The dot is the light left on in the farmhouse window. ---- */
const SHOTS = [
  ['1-draw-the-line', 'DRAW THE LINE', 'A white line is drawn round a flock of sheep and the collie runs it'],
  ['2-penned', 'PENNED', 'The last sheep walk into the pen and the collie lies down'],
  ['3-the-season-turns', 'THE SEASON TURNS', 'The farmyard turns from one season to the next'],
];
const HOLD = 4, FADE = .8, INK = '#2b2a3d';
/* The upper lit window, as a fraction of the 1920 x 1080 key art. */
const WINDOW = [1182 / 1920, 622 / 1080];
function layout() {
  return window.matchMedia(PHONE).matches
    ? { fx: 100, fy: 30, fw: 304, ax: 436, ay: 30, aw: 464, cy: 352, step: 62, size: 29, gap: 54, dot: 30 }
    : { fx: 40, fy: 14, fw: 322, ax: 402, ay: 14, aw: 558, cy: 392, step: 44, size: 19, gap: 38, dot: 30 };
}
let G = layout();
const def = {
  id: 'come-bye',
  dur: SHOTS.length * HOLD, still: 1, trailer: 4.4,
  scene: function () {
    G = layout();
    const fh = G.fw * 16 / 9, ah = G.aw * 9 / 16;
    let s = '<defs><clipPath id="cb-f"><rect x="' + G.fx + '" y="' + G.fy + '" width="' + G.fw + '" height="' + fh + '" rx="' + (G.fw * .075) + '"/></clipPath>' +
      '<clipPath id="cb-a"><rect x="' + G.ax + '" y="' + G.ay + '" width="' + G.aw + '" height="' + ah + '" rx="' + (G.fw * .045) + '"/></clipPath></defs>' +
      '<image href="/stage/img/shots/come-bye-key-art.jpg" x="' + G.ax + '" y="' + G.ay + '" width="' + G.aw + '" height="' + ah + '" clip-path="url(#cb-a)" preserveAspectRatio="xMidYMid slice"><title>Key art: the farm in winter, mended, with the game’s name</title></image>' +
      '<g clip-path="url(#cb-f)">';
    SHOTS.forEach(function (shot) {
      s += '<image class="cb-s" href="/stage/img/shots/come-bye-' + shot[0] + '.jpg" x="' + G.fx + '" y="' + G.fy + '" width="' + G.fw + '" height="' + fh + '" preserveAspectRatio="xMidYMid slice"><title>' + shot[2] + '</title></image>';
    });
    s += '</g><g font-size="' + G.size + '" letter-spacing="' + (G.size * .1) + '" fill="' + INK + '">';
    SHOTS.forEach(function (shot, i) {
      s += '<g class="cb-c"><text x="' + G.ax + '" y="' + (G.cy + i * G.step) + '">0' + (i + 1) + '</text><text x="' + (G.ax + G.gap) + '" y="' + (G.cy + i * G.step) + '">' + shot[1] + '</text></g>';
    });
    return s + '</g>';
  },
  init: function (svg) {
    return { shots: [].slice.call(svg.querySelectorAll('.cb-s')), caps: [].slice.call(svg.querySelectorAll('.cb-c')) };
  },
  seek: function (r, t) {
    const n = SHOTS.length, i = Math.min(n - 1, Math.floor(t / HOLD)), next = (i + 1) % n;
    const k = io(seg(t - i * HOLD, HOLD - FADE, HOLD));
    /* A cross-fade: the later still in the stack fades in over the earlier one, or out from over it on the way back to the first. */
    r.shots.forEach(function (el, j) {
      el.style.opacity = j === i ? (next < i ? 1 - k : 1) : j === next ? (next < i ? 1 : k) : 0;
    });
    const on = k > .5 ? next : i;
    /* The waiting captions stay above 4.5:1 on the snow (ink at 70%). */
    r.caps.forEach(function (el, j) { el.style.opacity = j === on ? 1 : .7; el.style.fontWeight = j === on ? 700 : 400; });
    const b = 1 + .07 * Math.sin(TAU * t / 4);
    return { x: G.ax + G.aw * WINDOW[0], y: G.ay + G.aw * 9 / 16 * WINDOW[1], w: G.dot * b, h: G.dot * b, br: 1, color: '#ffc64a' };
  },
};
export const { mount } = svgWorld(def);
