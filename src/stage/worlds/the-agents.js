import { svgWorld, lerp, seg, io, q } from './_kit.js';
let def;
/* ---- The agents: a typographic world in the orbit's own colours, no image. The review pipeline: work is
   built, waits longest at Review while a model from another company reads it (the gate line fills), then the
   gate opens and it ships. The dot is the piece of work. Under SHIP, the Agent log's newest published entry,
   as the build wrote it into the stage data (id and date only, both real); nothing when there is none.
   Reduced motion shows the still: the dot resting at Review, the gate part-filled. ---- */
const WORDS = [['BUILD', 176], ['REVIEW', 318], ['SHIP', 460]];
const Y = [128, 270, 412];            // the dot's centre beside each word
const GATE = { y: 346, x0: 132, x1: 706, open: 214 };
function shipped() {
  try {
    const data = JSON.parse(document.getElementById('stage-data').textContent);
    return (data.rows && data.rows['the-agents'] && data.rows['the-agents'].shipped) || '';
  } catch (e) { return ''; }
}
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
def = ({
  id: 'the-agents', tokens: { bg: '#14161a', fg: '#f3f4f0', dim: '#9ca6a8', accent: '#b8e7f0', font: '"Bricolage Grotesque"', titleStyle: 'font-weight:600' },
  dur: 10, still: 4.4, trailer: 6.6, trailerFrom: 1.2,
  // On a phone the scene box is short and wide: crop to the words, the gate and the caption so the type stays big.
  phoneBox: '118 40 604 492',
  scene: function () {
    var s = '';
    WORDS.forEach(function (w) { s += '<text class="ag-w" x="236" y="' + w[1] + '" font-size="138" font-weight="700" fill="#f3f4f0" style="font-family:\'Bricolage Grotesque\';letter-spacing:-.05em">' + w[0] + '</text>'; });
    s += '<line x1="' + GATE.x0 + '" y1="' + GATE.y + '" x2="' + GATE.x1 + '" y2="' + GATE.y + '" stroke="#9ca6a8" stroke-opacity=".38" stroke-width="3"/>';
    s += '<line id="ag-gate" x1="' + GATE.x0 + '" y1="' + GATE.y + '" x2="' + GATE.x0 + '" y2="' + GATE.y + '" stroke="#b8e7f0" stroke-width="6"/>';
    var shipLine = shipped();
    if (shipLine) s += '<text id="ag-ship" x="240" y="512" font-size="21" font-weight="500" letter-spacing="2" fill="#f3f4f0" fill-opacity="0">SHIPPED · ' + esc(shipLine.toUpperCase()) + '</text>';
    return s;
  },
  init: function (svg) { return { w: [].slice.call(svg.querySelectorAll('.ag-w')), gate: q(svg, 'ag-gate'), ship: q(svg, 'ag-ship') }; },
  seek: function (r, t) {
    var toReview = io(seg(t, 1.2, 1.9)), toShip = io(seg(t, 6.5, 7.1)), home = io(seg(t, 9.2, 10));
    var y = lerp(lerp(lerp(Y[0], Y[1], toReview), Y[2], toShip), Y[0], home);
    var cur = t < 1.55 || t >= 9.6 ? 0 : t < 6.8 ? 1 : 2;
    r.w.forEach(function (el, i) { el.setAttribute('fill-opacity', i === cur ? 1 : .2); });
    // The review fills the gate; once it is full, the part under the dot opens and the work drops through.
    var fill = io(seg(t, 2.1, 5.8)), open = io(seg(t, 6.0, 6.4)), reset = seg(t, 8.8, 9.3);
    r.gate.setAttribute('x1', lerp(GATE.x0, GATE.open, open));
    r.gate.setAttribute('x2', lerp(GATE.x0, GATE.x1, fill));
    r.gate.setAttribute('stroke-opacity', 1 - reset);
    if (r.ship) r.ship.setAttribute('fill-opacity', (seg(t, 7.0, 7.5) * (1 - seg(t, 9.0, 9.5)) * .86).toFixed(3));
    return { x: 170, y: y, w: 54, h: 54, br: 1, color: '#b8e7f0' };
  }
});
export const { mount } = svgWorld(def);
