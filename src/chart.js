import { shortDate } from './core.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, text) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (text !== undefined) n.textContent = text;
  return n;
};

function niceTicks(min, max) {
  if (min === max) { min = Math.max(0, min * 0.9); max = max * 1.1 || 1; }
  const raw = (max - min) / 3, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find(m => m * mag >= raw) * mag;
  const ticks = [];
  for (let v = Math.floor(min / step) * step; v < max + step * 0.999; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return ticks;
}

// 單一數列折線圖。points: [{ t, v }]，依時間排序。
export function lineChart(box, points, { format, label, focus }) {
  const W = box.clientWidth, H = 220, L = 48, R = 18, T = 26, B = 26;
  const svg = el('svg', { width: W, height: H, role: 'img', 'aria-label': `${label}折線圖，${points.length} 次訓練` });
  const ticks = niceTicks(Math.min(...points.map(p => p.v)), Math.max(...points.map(p => p.v)));
  const [t0, t1] = [points[0].t, points.at(-1).t];
  const x = t => (t0 === t1 ? (L + W - R) / 2 : L + ((t - t0) / (t1 - t0)) * (W - L - R));
  const y = v => T + (1 - (v - ticks[0]) / (ticks.at(-1) - ticks[0])) * (H - T - B);

  svg.append(el('path', { d: `M${x(points[0].t)} ${H - B}${points.map(p => `L${x(p.t)} ${y(p.v)}`).join('')}L${x(points.at(-1).t)} ${H - B}Z`, class: 'fill' }));
  for (const v of ticks) {
    svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }));
    svg.append(el('text', { x: L - 8, y: y(v) + 4, 'text-anchor': 'end' }, v.toLocaleString('en-US')));
  }
  const n = Math.min(4, points.length), shown = new Set();
  for (let i = 0; i < n; i++) {
    const p = points[Math.round((i * (points.length - 1)) / Math.max(1, n - 1))];
    const day = shortDate(p.t);
    if (shown.has(day)) continue;
    shown.add(day);
    const anchor = n === 1 ? 'middle' : i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle';
    svg.append(el('text', { x: x(p.t), y: H - 6, 'text-anchor': anchor }, day));
  }
  svg.append(el('path', { d: points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t)} ${y(p.v)}`).join(''), class: 'line' }));
  const every = points.length <= 20 ? points : [points.at(-1)];
  for (const p of every) svg.append(el('circle', { cx: x(p.t), cy: y(p.v), r: 4, class: 'dot' }));

  // 預設標出最近一次；手指滑過時改標該點
  const cross = el('line', { y1: T, y2: H - B, class: 'cross' });
  const ring = el('circle', { r: 6, class: 'dot on' });
  const tip = el('text', { y: 14, class: 'tip' });
  svg.append(cross, ring, tip);
  const mark = (p, live) => {
    cross.setAttribute('x1', x(p.t)); cross.setAttribute('x2', x(p.t));
    cross.style.display = live ? '' : 'none';
    ring.setAttribute('cx', x(p.t)); ring.setAttribute('cy', y(p.v));
    tip.textContent = `${shortDate(p.t)}　${format(p.v)}`;
    const half = 70;
    const at = x(p.t) > W - half ? 'end' : x(p.t) < half ? 'start' : 'middle';
    tip.setAttribute('text-anchor', at);
    tip.setAttribute('x', at === 'end' ? W - 4 : at === 'start' ? 4 : x(p.t));
  };
  const rest = points.find(p => p.id === focus) ?? points.at(-1);
  mark(rest, false);
  const move = e => {
    const px = e.clientX - svg.getBoundingClientRect().left;
    mark(points.reduce((a, b) => (Math.abs(x(b.t) - px) < Math.abs(x(a.t) - px) ? b : a)), true);
  };
  svg.addEventListener('pointerdown', move);
  svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerleave', () => mark(rest, false));
  box.replaceChildren(svg);
}
