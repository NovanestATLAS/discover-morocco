// A small route map drawn as SVG: stops at their real positions, joined in order by straight lines.
// The coastline is simplified from Natural Earth's 1:50m coastline (public domain); islands and land borders are left out.
// Lines between stops are not roads: the Google Maps link gives the road route.
const COAST = {"main":[[0.31,36.16],[0.15,36.06],[0.05,35.9],[-0.05,35.83],[-0.19,35.82],[-0.43,35.86],[-1.09,35.58],[-1.34,35.36],[-1.67,35.18],[-2.02,35.09],[-2.84,35.13],[-2.95,35.32],[-2.97,35.41],[-3.06,35.32],[-3.21,35.24],[-3.39,35.21],[-3.59,35.23],[-3.69,35.28],[-4.33,35.16],[-4.63,35.21],[-4.84,35.28],[-5.11,35.47],[-5.25,35.61],[-5.34,35.75],[-5.34,35.86],[-5.28,35.9],[-5.4,35.93],[-5.62,35.83],[-5.92,35.79],[-6.35,34.78],[-6.76,34.13],[-6.9,33.97],[-7.56,33.64],[-8.3,33.37],[-8.51,33.25],[-8.84,32.92],[-9.25,32.57],[-9.29,32.24],[-9.35,32.09],[-9.67,31.71],[-9.81,31.42],[-9.83,30.85],[-9.88,30.72],[-9.85,30.64],[-9.77,30.6],[-9.65,30.45],[-9.62,30.35],[-9.67,30.11],[-9.74,29.96],[-10.2,29.38],[-10.49,29.06],[-11.08,28.71],[-11.43,28.38],[-11.55,28.31],[-11.99,28.13],[-12.47,28.01],[-12.79,27.98],[-12.95,27.91],[-13.04,27.77],[-13.18,27.66],[-13.58,26.74],[-13.95,26.49],[-14.17,26.42],[-14.41,26.25],[-14.47,26.16],[-14.52,25.93],[-14.79,25.4],[-14.84,25.22],[-14.86,24.87],[-14.9,24.72],[-15.04,24.55],[-15.19,24.48],[-15.59,24.07],[-15.9,23.84],[-15.98,23.67],[-15.8,23.84],[-15.79,23.79],[-16.21,23.1],[-16.17,23.03],[-16.2,22.95],[-16.3,22.83],[-16.36,22.59],[-16.51,22.33],[-16.68,22.27],[-16.79,22.16],[-16.93,21.9],[-17.1,20.86],[-17.05,20.81],[-17.0,21.04],[-16.93,21.11],[-16.88,21.09],[-16.62,20.63],[-16.56,20.6],[-16.53,20.71],[-16.43,20.65]],"spain":[[-6.49,36.95],[-6.4,36.83],[-6.32,36.91],[-6.22,36.91],[-6.33,36.85],[-6.41,36.73],[-6.38,36.64],[-6.27,36.6],[-6.23,36.43],[-6.04,36.19],[-5.96,36.18],[-5.81,36.09],[-5.63,36.03],[-5.46,36.07],[-5.44,36.15],[-5.36,36.13],[-5.33,36.24],[-5.17,36.42],[-4.94,36.5],[-4.67,36.51],[-4.43,36.7],[-4.37,36.72],[-3.83,36.76],[-3.43,36.71],[-3.15,36.76],[-2.79,36.71],[-2.67,36.75],[-2.6,36.81],[-2.45,36.83],[-2.31,36.82],[-2.19,36.75],[-2.11,36.78],[-1.94,36.95]]};
const K = Math.cos((31.5 * Math.PI) / 180); // longitude scale at Morocco's mid latitude
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * seq: stops in route order, [{ lat, lon, name }]; a place may appear more than once.
 * Returns an SVG string, or '' when no stop has a position.
 */
export function routeMapSvg(seq, { title = '', id = 'route-map' } = {}) {
  const pts = seq.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon));
  if (!pts.length) return '';
  const X = (p) => p.lon * K; const Y = (p) => -p.lat;
  let x0 = Math.min(...pts.map(X)), x1 = Math.max(...pts.map(X));
  let y0 = Math.min(...pts.map(Y)), y1 = Math.max(...pts.map(Y));
  const grow = (a, b, min) => { const c = (a + b) / 2; const h = Math.max(b - a, min) / 2; return [c - h, c + h]; };
  [x0, x1] = grow(x0 - 1.1 * K, x1 + 1.1 * K, 4.5 * K);
  [y0, y1] = grow(y0 - 0.9, y1 + 0.9, 3.2);
  // Keep a landscape-ish shape: between 1.1 and 1.6 times as wide as high.
  if ((x1 - x0) / (y1 - y0) < 1.1) [x0, x1] = grow(x0, x1, (y1 - y0) * 1.1);
  if ((x1 - x0) / (y1 - y0) > 1.6) [y0, y1] = grow(y0, y1, (x1 - x0) / 1.6);
  const W = 600; const S = W / (x1 - x0); const H = Math.round((y1 - y0) * S);
  const px = (lon) => +((lon * K - x0) * S).toFixed(1); const py = (lat) => +((-lat - y0) * S).toFixed(1);
  const path = (line) => line.map(([lon, lat]) => `${px(lon)} ${py(lat)}`).join('L');
  // Sea: the African coastline closed far out in the ocean. Spain: its coast closed to the north.
  const sea = `M${path(COAST.main)}L${path([[-40, 20.6], [-40, 45], [6, 45], [6, 36.2]])}Z`;
  const spain = `M${path(COAST.spain)}L${path([[COAST.spain.at(-1)[0], 45], [COAST.spain[0][0], 45]])}Z`;
  const coast = `M${path(COAST.main)}M${path(COAST.spain)}`;
  const route = pts.length > 1 ? `<polyline class="rm-route" points="${pts.map((p) => `${px(p.lon)},${py(p.lat)}`).join(' ')}"/>` : '';
  const places = [];
  pts.forEach((p, i) => {
    const hit = places.find((q) => q.name === p.name);
    if (hit) hit.nums.push(i + 1); else places.push({ ...p, nums: [i + 1] });
  });
  // Markers first, then labels placed beside them where they do not overlap another marker or label.
  const boxes = places.map((p) => { const x = px(p.lon); const y = py(p.lat); const w = 12 + p.nums.join(', ').length * 9; return [x - w / 2, y - 12, x + w / 2, y + 12]; });
  const hit = (b) => b[0] < 2 || b[2] > W - 2 || b[1] < 2 || b[3] > H - 2 || boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const marks = places.map((p, i) => {
    const x = px(p.lon); const y = py(p.lat); const num = p.nums.join(', '); const [bx0, , bx1] = boxes[i];
    const tw = p.name.length * 8.6;
    const options = [[bx1 + 6, y + 6, 'start'], [bx0 - 6, y + 6, 'end'], [x, y - 18, 'middle'], [x, y + 30, 'middle'], [bx1 + 6, y - 14, 'start'], [bx1 + 6, y + 26, 'start'], [bx0 - 6, y - 14, 'end'], [bx0 - 6, y + 26, 'end']];
    const box = ([lx, ly, a]) => { const l = a === 'start' ? lx : a === 'end' ? lx - tw : lx - tw / 2; return [l, ly - 14, l + tw, ly + 4]; };
    const pick = options.find((o) => !hit(box(o))) || options[x > W * 0.68 ? 1 : 0];
    boxes.push(box(pick));
    return `<g class="rm-stop"><rect x="${bx0.toFixed(1)}" y="${y - 12}" width="${(bx1 - bx0).toFixed(1)}" height="24" rx="12"/><text class="rm-num" x="${x}" y="${y + 5.5}">${esc(num)}</text>`
      + `<text class="rm-label" x="${pick[0].toFixed(1)}" y="${pick[1].toFixed(1)}" text-anchor="${pick[2]}">${esc(p.name)}</text></g>`;
  }).join('');
  const label = esc(title || places.map((p) => p.name).join(', '));
  return `<svg class="rm" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="${id}-t" xmlns="http://www.w3.org/2000/svg"><title id="${id}-t">${label}</title>`
    + `<rect class="rm-bg" width="${W}" height="${H}"/><path class="rm-sea" d="${sea}"/><path class="rm-land" d="${spain}"/><path class="rm-coast" d="${coast}"/>${route}${marks}</svg>`;
}
