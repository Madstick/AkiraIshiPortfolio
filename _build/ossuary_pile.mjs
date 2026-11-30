/* The Ossuary pile: where each piece comes to rest.

   Each skull is a rigid body made of a few circles fitted inside its outline (from the model, so the bone's shape,
   which never changes). In mint order, each is let go a little above the pile, near the middle of the crypt, and falls,
   knocks, rolls down the slope and tips over until it lies still on the floor, against a side wall, or on the skulls
   already there; then it is frozen where it lies. So the pile grows as a mound that slumps outward to the walls, each
   skull leaning the way what it rests on makes it lean, and nothing ever moves once laid: a new piece only adds to the
   top. The circles are a little smaller than the outline, so neighbours press into each other a little, as heads do.

   Units: u, the wall is WIDTH u wide; y up from the floor; the angle is counter-clockwise. Everything is deterministic
   (one seed per piece), so the same list always gives the same pile. */
export const WIDTH = 10, FW = 1.3;
const BW = 96, BH = 120, CPU = BW / FW, FH = FW * BH / BW;
const G = 30, DT = 1 / 240, MU = 0.42, REST = 0.08, MAXA = 0.55, SHRINK = 0.9, UPRIGHT = 90, PAD = 0.07, LEAN = 0.65;   // LEAN: how much a skull is drawn to the middle rather than to the lowest hollow   // PAD: skulls keep this much apart, each, so one resting on others sits up on them, mostly in view

function xmur3(t) { let n = 1779033703 ^ t.length; for (let e = 0; e < t.length; e++) n = Math.imul(n ^ t.charCodeAt(e), 3432918353), n = n << 13 | n >>> 19; return () => (n = Math.imul(n ^ n >>> 16, 2246822507), n = Math.imul(n ^ n >>> 13, 3266489909), (n ^= n >>> 16) >>> 0); }
function sfc32(t, n, e, a) { return () => { let o = (t >>>= 0) + (n >>>= 0) | 0; return t = n ^ n >>> 9, n = (e >>>= 0) + (e << 3) | 0, o = o + (a = (a >>>= 0) + 1 | 0) | 0, e = (e = e << 21 | e >>> 11) + o | 0, (o >>> 0) / 4294967296; }; }
const rng = (s) => { const h = xmur3(s); return sfc32(h(), h(), h(), h()); };

/* the circles inside a skull's outline (base64: 96 top rows, then 96 bottom rows, 255 where no bone), in u about the
   frame's middle, y up: the largest circle that fits, then the largest in what is left, up to five */
export function circlesOf(prof) {
    const b = Buffer.from(prof, 'base64'), m = new Uint8Array(BW * BH);
    for (let i = 0; i < BW; i++) if (b[i] !== 255) for (let j = b[i]; j <= b[BW + i]; j++) m[j * BW + i] = 1;
    const edge = [];
    for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) {
        if (!m[j * BW + i]) continue;
        if (i === 0 || j === 0 || i === BW - 1 || j === BH - 1 || !m[j * BW + i - 1] || !m[j * BW + i + 1] || !m[(j - 1) * BW + i] || !m[(j + 1) * BW + i]) edge.push([i, j]);
    }
    const dt = new Float32Array(BW * BH); let area = 0;
    for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) {
        if (!m[j * BW + i]) continue; area++;
        let d = 1e9; for (const [x, y] of edge) { const q = (x - i) * (x - i) + (y - j) * (y - j); if (q < d) d = q; }
        dt[j * BW + i] = Math.sqrt(d) + 0.5;
    }
    const C = [], covered = new Uint8Array(BW * BH); let cov = 0;
    while (C.length < 5) {
        let best = -1, br = 0;
        for (let k = 0; k < BW * BH; k++) if (m[k] && !covered[k] && dt[k] > br) {
            const i = k % BW, j = (k / BW) | 0;
            if (C.some((c) => Math.hypot(c[0] - i, c[1] - j) < c[2] * 0.75)) continue;
            br = dt[k]; best = k;
        }
        if (best < 0 || br < 7 || (C.length >= 2 && cov / area > 0.9)) break;
        const ci = best % BW, cj = (best / BW) | 0;
        C.push([ci, cj, br]);
        for (let k = 0; k < BW * BH; k++) if (m[k] && !covered[k] && Math.hypot(k % BW - ci, ((k / BW) | 0) - cj) <= br) { covered[k] = 1; cov++; }
    }
    return C.map(([i, j, r]) => [(i + 0.5 - BW / 2) / CPU, (BH / 2 - j - 0.5) / CPU, r * SHRINK / CPU]);
}

/* the pile: for each piece (its circles, in u about the frame's middle), where its frame's middle lies and its angle */
export function pile(bodies) {
    const CELL = 1, grid = new Map(), out = [];
    const key = (x, y) => (Math.floor(x / CELL) + 64) * 4096 + Math.floor(y / CELL) + 64;
    const addStatic = (x, y, r) => {
        for (let gx = Math.floor((x - r) / CELL); gx <= Math.floor((x + r) / CELL); gx++)
            for (let gy = Math.floor((y - r) / CELL); gy <= Math.floor((y + r) / CELL); gy++) {
                const k = (gx + 64) * 4096 + gy + 64; if (!grid.has(k)) grid.set(k, []); grid.get(k).push([x, y, r]);
            }
    };
    const near = (x, y, r) => { const s = new Set(); for (let gx = Math.floor((x - r) / CELL); gx <= Math.floor((x + r) / CELL); gx++) for (let gy = Math.floor((y - r) / CELL); gy <= Math.floor((y + r) / CELL); gy++) { const l = grid.get((gx + 64) * 4096 + gy + 64); if (l) for (const c of l) s.add(c); } return s; };
    const topAt = (x0, x1) => { let t = 0; for (const l of grid.values()) for (const c of l) if (c[0] + c[2] > x0 && c[0] - c[2] < x1) t = Math.max(t, c[1] + c[2]); return t; };
    void key;

    bodies.forEach((circles, idx) => {
        const R = rng('ossuary-pile~' + idx);
        // the body: centre of mass, mass and inertia from the circles (as discs)
        let M = 0, cx = 0, cy = 0;
        for (const [x, y, r] of circles) { const m = r * r; M += m; cx += x * m; cy += y * m; }
        cx /= M; cy /= M;
        let I = 0; const L = circles.map(([x, y, r]) => { const m = r * r; I += m * (r * r / 2 + (x - cx) ** 2 + (y - cy) ** 2); return [x - cx, y - cy, r]; });
        const reach = Math.max(...L.map(([x, y, r]) => Math.hypot(x, y) + r));
        // let go above the pile, near the middle
        // where to let it go: the lowest hollow of the pile's surface near the middle, a gap between skulls or a place on
        // the mound's flank (each spot: how high a ball the size of this skull would rest there; the nearer the middle,
        // the better; a little chance in it), so the gaps fill first and the mound grows on its sides too
        const rb = Math.min(...L.map(([x, y, r]) => r)) * 0.5 + reach * 0.5, statics = [...new Set([].concat(...grid.values()))];
        const restAt = (x) => { let h = rb; for (const c of statics) { const dx = Math.abs(x - c[0]), q = c[2] + rb + 2 * PAD; if (dx < q) h = Math.max(h, c[1] + Math.sqrt(q * q - dx * dx)); } return h; };
        const jit = (R() - 0.5) * 0.5;
        let best = WIDTH / 2, bc = 1e9;
        for (let x = reach; x <= WIDTH - reach; x += 0.04) {
            const c = restAt(x) + LEAN * Math.abs(x - WIDTH / 2 - jit) + 0.06 * Math.sin(x * 7.3 + idx);
            if (c < bc) { bc = c; best = x; }
        }
        let px = best + (R() - 0.5) * 0.08, py = topAt(px - reach, px + reach) + reach + 0.3;
        let vx = 0, vy = 0, a = (R() - 0.5) * 0.3, w = (R() - 0.5) * 0.6, still = 0;
        for (let step = 0; step < 4000; step++) {
            vy -= G * DT;
            // the contacts: each circle against the floor, the walls and the skulls already laid
            const ca = Math.cos(a), sa = Math.sin(a), contacts = []; let onSkulls = false;
            for (const [lx, ly, r] of L) {
                const ox = lx * ca - ly * sa, oy = lx * sa + ly * ca, x = px + ox, y = py + oy;
                if (y - r < 0) contacts.push([0, 1, r - y, ox, oy - r]);
                if (x - r < 0) contacts.push([1, 0, r - x, ox - r, oy]);
                if (x + r > WIDTH) contacts.push([-1, 0, x + r - WIDTH, ox + r, oy]);
                for (const s of near(x, y, r + 0.8 + 2 * PAD)) {
                    const dx = x - s[0], dy = y - s[1], d = Math.hypot(dx, dy), pen = r + s[2] + 2 * PAD - d;
                    if (pen > 0 && d > 1e-9) { const nx = dx / d, ny = dy / d; contacts.push([nx, ny, pen, ox - nx * (r + PAD), oy - ny * (r + PAD)]); onSkulls = true; }
                }
            }
            // sequential impulses: no going in, friction along
            for (let it = 0; it < 8; it++) for (const c of contacts) {
                const [nx, ny, , rx, ry] = c;
                const vxp = vx - w * ry, vyp = vy + w * rx, vn = vxp * nx + vyp * ny;
                const rn = rx * ny - ry * nx, kn = 1 / M + rn * rn / I;
                let jn = -(1 + (it === 0 ? 0.1 : 0)) * vn / kn; const acc = (c[5] || 0) + jn; jn = Math.max(0, acc) - (c[5] || 0); c[5] = (c[5] || 0) + jn;
                vx += jn * nx / M; vy += jn * ny / M; w += jn * rn / I;
                const tx = -ny, ty = nx, vt = (vx - w * ry) * tx + (vy + w * rx) * ty, rt = rx * ty - ry * tx, kt = 1 / M + rt * rt / I;
                let jt = -vt / kt; const lim = MU * c[5], at = Math.max(-lim, Math.min(lim, (c[6] || 0) + jt)); jt = at - (c[6] || 0); c[6] = at;
                vx += jt * tx / M; vy += jt * ty / M; w += jt * rt / I;
            }
            // a skull is no ball: it sits on its jaw and the back of its head, so it rights itself where it can and does not roll far
            if (contacts.length) { const k = onSkulls ? UPRIGHT : UPRIGHT * 4; w += (-k * Math.sin(a) - 6 * w) * DT; w *= onSkulls ? 0.97 : 0.93; vx *= onSkulls ? 0.995 : 0.98; }   // alone on the floor, it sits up on its jaw
            px += vx * DT; py += vy * DT; a += w * DT;
            if (a > MAXA) { a = MAXA; w = Math.min(w, 0); } else if (a < -MAXA) { a = -MAXA; w = Math.max(w, 0); }   // it may lean, never turn over
            // what still overlaps is pushed out, gently
            for (const c of contacts) { const p = Math.max(0, c[2] - 0.004) * 0.25; px += c[0] * p; py += c[1] * p; }
            still = Math.hypot(vx, vy) < REST && Math.abs(w) < REST * 2 && contacts.length ? still + 1 : 0;
            if (still > 90) break;
        }
        const ca = Math.cos(a), sa = Math.sin(a);
        for (const [lx, ly, r] of L) addStatic(px + lx * ca - ly * sa, py + lx * sa + ly * ca, r);
        // the frame's middle: the centre of mass, less its offset, turned
        out.push([+(px - (cx * ca - cy * sa)).toFixed(4), +(py - (cx * sa + cy * ca)).toFixed(4), +a.toFixed(4)]);
    });
    return out;
}
