// A small printable map for tour leaflets, drawn from the 1929 house positions:
// every house is a dot, so the roads of the Triangle appear by themselves.
import { roadName } from './data.js';

const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function tourMapSvg(residents, stops, { width = 360 } = {}) {
  const houses = residents.filter(r => Number.isFinite(+r.lat) && Number.isFinite(+r.lon) && +r.lat !== 0);
  const pts = stops.map(s => ({ lat: +s.article.lat, lon: +s.article.lon })).filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  const all = [...houses.map(h => ({ lat: +h.lat, lon: +h.lon })), ...pts];
  if (!all.length) return '';

  const lat0 = all.reduce((s, p) => s + p.lat, 0) / all.length;
  const kx = Math.cos(lat0 * Math.PI / 180);
  const xs = all.map(p => p.lon * kx), ys = all.map(p => p.lat);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const pad = 16;
  const scale = (width - 2 * pad) / ((maxX - minX) || 1e-6);
  const height = Math.round((maxY - minY) * scale + 2 * pad);
  const P = (lat, lon) => [pad + (lon * kx - minX) * scale, pad + (maxY - lat) * scale];

  // Road labels: at the middle of each road's houses, turned to follow the road
  const byRoad = new Map();
  houses.forEach(h => { const k = roadName(h.road); if (!byRoad.has(k)) byRoad.set(k, []); byRoad.get(k).push(P(+h.lat, +h.lon)); });
  const labels = [...byRoad].filter(([, p]) => p.length >= 8).map(([name, p]) => {
    const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length;
    let sxx = 0, syy = 0, sxy = 0;
    p.forEach(([x, y]) => { sxx += (x - cx) ** 2; syy += (y - cy) ** 2; sxy += (x - cx) * (y - cy); });
    let angle = 0.5 * Math.atan2(2 * sxy, sxx - syy) * 180 / Math.PI;
    if (angle > 90) angle -= 180; if (angle < -90) angle += 180;
    return `<text class="tm-road" x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" transform="rotate(${angle.toFixed(1)} ${cx.toFixed(1)} ${cy.toFixed(1)})" text-anchor="middle" dy="-6">${esc(name)}</text>`;
  });

  const dots = houses.map(h => { const [x, y] = P(+h.lat, +h.lon); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.4"/>`; }).join('');
  const route = pts.map(p => P(p.lat, p.lon));
  const path = route.length > 1 ? `<polyline class="tm-route" points="${route.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}"/>` : '';
  const markers = route.map(([x, y], i) =>
    `<g class="tm-stop"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="11"/><text x="${x.toFixed(1)}" y="${y.toFixed(1)}" dy="4" text-anchor="middle">${i + 1}</text></g>`).join('');
  const north = `<g class="tm-north" transform="translate(${width - 22} 26)"><path d="M0 -14 L6 4 L0 0 L-6 4 Z"/><text y="18" text-anchor="middle">N</text></g>`;

  return `<svg class="tour-map" viewBox="0 0 ${width} ${height}" role="img" aria-label="Map of the tour route with ${route.length} numbered stops">
<g class="tm-houses">${dots}</g>${labels.join('')}${path}${markers}${north}</svg>`;
}
