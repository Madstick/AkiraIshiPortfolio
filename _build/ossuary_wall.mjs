/* The Ossuary: the wall of bones behind the pile, raymarched (same light as the skulls, from the work's geometry code).

   As the catacombs build them: long bones stacked flat, row on row, their ends towards us, packed close. Each end is
   a femur's ball, a knee's two knuckles, or a shaft sawn or broken off, hollow in the middle; each bone its own
   thickness, turn and tilt, some pushed further out than their neighbours, so the light catches some and the deep
   gaps between swallow the rest. Behind, packed earth.

   One tile, the width of the crypt and TILE_ROWS courses high, repeating upward without a seam (the bones are drawn
   from their course and column taken round the tile). Grey light only: the page colours it, and lights it with the
   glow of the skulls in front. */
export const CW = 0.4, CH = 0.34, TILE_ROWS = 12;

export function wallBand(G, width, ppu, band, nb) {
    const { sdCapsule, sdEllipsoid, smin, noise3, gradOf, lightAt, norm3 } = G;
    const NCOL = Math.round(width / CW), W = Math.round(width * ppu), H = Math.round(TILE_ROWS * CH * ppu);
    const cw = width / NCOL;   // exactly NCOL columns across the crypt
    const hash = (r, c, k) => { let h = Math.imul(((r % TILE_ROWS) + TILE_ROWS) % TILE_ROWS + 1 + (r >= 1000 ? 77 : 0), 374761393) ^ Math.imul(((c % NCOL) + NCOL) % NCOL + 1, 668265263) ^ Math.imul(k + 1, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    // each bone's own: kind, size, turn, tilt, how far out, how pale
    const bones = new Map();
    const boneOf = (r, c) => {
        const key = (r >= 1000 ? 1e6 : 0) + (((r % TILE_ROWS) + TILE_ROWS) % TILE_ROWS) * 1000 + (((c % NCOL) + NCOL) % NCOL);
        let b = bones.get(key); if (b) return b;
        const u = hash(r, c, 0);
        const back = r >= 1000;   // the second layer, set back in the gaps
        b = { kind: u < 0.34 ? 0 : u < 0.5 ? 3 : u < 0.9 ? 1 : 2, s: (back ? 0.95 : 1.02) + 0.3 * hash(r, c, 1), th: hash(r, c, 2) * Math.PI * 2, dx: (hash(r, c, 3) - 0.5) * 0.06, dy: (hash(r, c, 4) - 0.5) * 0.05,
            z: (back ? -0.3 : -0.17) + 0.22 * Math.pow(hash(r, c, 5), 1.5), tx: (hash(r, c, 6) - 0.5) * 0.3, ty: (hash(r, c, 7) - 0.5) * 0.22,
            alb: 0.3 + 0.65 * Math.pow(hash(r, c, 8), 0.7), o: hash(r, c, 9) * 50, k2: 0.085 + 0.03 * hash(r, c, 10) };
        b.c = Math.cos(b.th); b.sn = Math.sin(b.th); bones.set(key, b); return b;
    };
    const E = (x, y, z, cx, cy, cz, a, b, c) => sdEllipsoid(x - cx, y - cy, z - cz, a, b, c), smaxS = (a, b, k) => -smin(-a, -b, k);
    // one bone in its own frame: the end at z = 0, the shaft running back into the wall
    const bone = (b, x, y, z) => {
        const s = b.s, fl = 0.078 * s + 0.03 * s * Math.max(0, Math.min(1, (z + 0.35) / 0.3));
        let d = sdCapsule(x, y, z, 0, 0, -0.06, 0, 0, -3, fl);
        if (b.kind === 0) {          // the ball of a femur on its neck, and the knob beside it
            d = smin(d, sdCapsule(x, y, z, 0, 0, -0.07, 0.02 * s, 0.05 * s, -0.01, 0.07 * s), 0.04);
            d = smin(d, E(x, y, z, 0.02 * s, 0.06 * s, 0, 0.15 * s, 0.15 * s, 0.15 * s), 0.03);
            d = smin(d, E(x, y, z, -0.11 * s, -0.07 * s, -0.09, 0.09 * s, 0.08 * s, 0.1 * s), 0.05);
        } else if (b.kind === 1) {   // a knee: two knuckles, meeting in a soft valley
            d = smin(d, E(x, y, z, 0.072 * s, 0.005, -0.015, 0.1 * s, 0.112 * s, 0.11 * s), 0.06);
            d = smin(d, E(x, y, z, -0.07 * s, -0.005, -0.02, b.k2 * s, 0.105 * s, 0.1 * s), 0.06);
        } else if (b.kind === 3) {   // the top of a shin bone: broad and flattish, two shallow dishes
            d = smin(d, E(x, y, z, 0, 0, -0.03, 0.135 * s, 0.11 * s, 0.07 * s), 0.07);
            d = smaxS(d, -E(x, y, z, 0.05 * s, 0.01, 0.07, 0.05 * s, 0.06 * s, 0.05), 0.04);
            d = smaxS(d, -E(x, y, z, -0.05 * s, -0.01, 0.07, 0.045 * s, 0.055 * s, 0.05), 0.04);
        } else {                     // sawn or broken: a ring of bone round the hollow of the marrow
            const an = Math.atan2(y, x), rr = Math.hypot(x, y) * (1 + 0.08 * Math.sin(an * 2 + b.o)), ro = 0.1 * s;
            const cut = z + (b.o > 25 ? 0.03 * Math.sin(an * 2 + b.o) + 0.012 * Math.sin(an * 5 + b.o) : 0.02 * (x * 0.6 + y * 0.8) / ro);   // broken, or sawn at a slant
            d = smaxS(rr - ro, cut, 0.02); d = smaxS(d, -(Math.max(rr - 0.048 * s, cut - 0.05)), 0.02);
        }
        return d;   // (no fine bump: the noise's lattice showed as a grid on every bone)
    };
    const sdf = (x, y, z, want) => {
        let best = z + 0.62, who = null;   // the earth behind
        for (let layer = 0; layer < 2; layer++) {
        const yy = layer ? y - CH / 2 : y, r0 = Math.floor(yy / CH);
        for (let rr = r0 - 1; rr <= r0 + 1; rr++) {
            const r = rr + (layer ? 1000 : 0), off = ((rr & 1) ? cw / 2 : 0) + (layer ? cw / 4 : 0), c0 = Math.floor((x - off) / cw), cy = (rr + 0.5) * CH + (layer ? CH / 2 : 0);
            for (let c = c0 - 1; c <= c0 + 1; c++) {
                const cx = (c + 0.5) * cw + off, ex = x - cx, ey = y - cy;
                if (Math.hypot(ex, ey) - 0.24 - 0.16 * Math.max(0, -z) > best) continue;   // too far to be the nearest
                const b = boneOf(r, c);
                let qx = ex - b.dx, qy = ey - b.dy, qz = z - b.z;
                qx -= b.tx * qz; qy -= b.ty * qz;                                                  // a little askew
                const lx = qx * b.c + qy * b.sn, ly = -qx * b.sn + qy * b.c;
                const d = bone(b, lx, ly, qz);
                if (d < best) { best = d; who = b; }
            }
        }
        }
        if (want) want.who = who;
        return best;
    };
    const f = (x, y, z) => sdf(x, y, z);
    const S = { L: norm3([-0.32, 0.82, 0.48]), Fl: norm3([0.45, -0.15, 0.6]) };   // from above, as from a lamp held high
    const out = [];
    for (let j = band; j < H; j += nb) {
        const row = new Uint8Array(W);
        for (let i = 0; i < W; i++) {
            const x = (i + 0.5) / ppu, y = (H - j - 0.5) / ppu;
            let z = 0.45, hit = false, w = {};
            for (let s = 0; s < 120; s++) { const d = sdf(x, y, z); if (d < 0.0008) { hit = true; break; } z -= Math.max(d * 0.9, 0.0008); if (z < -0.7) break; }
            if (!hit) continue;
            sdf(x, y, z, w);
            const n = gradOf(f, x, y, z), rd = [0, 0, -1];
            // old bone: stained in patches, darker where earth has settled on it
            const st = w.who ? 0.5 + 0.5 * noise3(x * 3.1 + w.who.o, y * 3.1, z * 3.1) : 0;
            const alb = w.who ? w.who.alb * (0.78 + 0.22 * st) * (1 - 0.18 * Math.max(0, -n[1])) : 0.12;
            let L = lightAt(S, f, x, y, z, n, rd, alb, w.who ? 0.045 : 0.01, 12);
            L *= 0.55 + 0.45 * Math.max(0, Math.min(1, (z + 0.45) / 0.45));   // deeper in, darker
            row[i] = Math.round(Math.max(0, Math.min(1, L)) * 255);
        }
        out.push([j, row]);
    }
    return { W, H, rows: out };
}
