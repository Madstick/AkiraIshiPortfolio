/* The Ossuary wall: the models.

   Every minted piece is the code inscription ae0af235…i0 run with its own inscription id as seed. This script takes
   that code from the chain, runs its geometry (the same functions, untouched but for the size of the facets) for each
   piece at the size of the work's glyph grid (96 x 120) and keeps what the page needs to draw the piece at ANY age:

     ossuary/models/<id>.png   192 x 120 RGB, two halves
        left   R face light (0: no face)   G the moment its facet falls (pf)   B lit bone (0: no bone)
        right  R the moment the bone goes  G the inner wall seen through (0: none)   B the moment the inner wall goes
     ossuary/models/bones.png  the loose bones of the wall (grey + alpha), raymarched with the same light
     ossuary/models.js         per piece: edition, block, number, palette, traits, and the bone's clock at the end

   The page then works out the state from the block height alone (three times a day), with no request per piece.

   Run after adding an id to ossuary/minted.js:   node _build/build_ossuary.mjs     (--force redraws every model) */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { circlesOf, pile, WIDTH } from './ossuary_pile.mjs';
import { wallBand } from './ossuary_wall.mjs';
const WALL_PPU = 128;   // wall pixels per u (one place)

// ordinals.com turns Node's own fetch away: ask through curl
const get = url => execFileSync('curl', ['-sfL', '--max-time', '30', url], { encoding: 'utf8', maxBuffer: 1 << 26 });

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CODE_ID = 'ae0af2358c4ece4cdedd703a2348dd92cfb1ea8568def2c41a2e85dfcf1457c4i0';
const BW = 96, BH = 120;
const DAY = 144, YEAR = 365 * DAY, HOUR_B = DAY / 24;

/* ---------- the geometry, from the chain ---------- */
function loadGeo(code) {
    const a = code.indexOf('<script id="geo">'), b = code.indexOf('</script>', a);
    if (a < 0 || b < 0) throw new Error('geo script not found in the inscription');
    let geo = code.slice(a + '<script id="geo">'.length, b);
    // the facets are sized in buffer pixels (11 at 288 wide): keep them the same size on the face at 96 wide
    const from = 'l=Math.round(11*a.facet)';
    if (geo.split(from).length !== 2) throw new Error('facet size not found once in the geometry');
    geo = geo.replace(from, 'l=Math.max(1.6,11*a.facet*n/288)');
    geo += '\n;globalThis.GEO={subjectSetup,facetMesh,facetTable,renderBand,rotTimes,lightAt,march,gradOf,norm3,makeRng,' +
        'KIND_ALB,FACE_SMOOTH,clamp,smooth,lerp,MARKS,MARK_NAMES,sdCapsule,sdEllipsoid,smin,noise3,fbm3,initNoise,' +
        'set:(k,v)=>{ if(k==="rand") rand=v; }};';
    const ctx = vm.createContext({ console });
    vm.runInContext(geo, ctx);
    return ctx.GEO;
}

/* ---------- fate (as the work's main script) ---------- */
function fateOf(G, seed) {
    const R = G.makeRng(String(seed) + '~fate'), lerp = G.lerp, lu = (a, b, u) => Math.exp(lerp(Math.log(a), Math.log(b), u));
    const u = R(), f = R(), b = R(), m = R(), u2 = R(), f2 = R(), tu = R(), b2 = R();
    const hour = u < 0.7 ? lu(3 * HOUR_B, 3 * DAY, u2) : lu(3 * DAY, 30 * DAY, u2), turn = lu(2 * HOUR_B, 24 * HOUR_B, tu), fall = lu(3 * DAY, 21 * DAY, f2);
    const bone = b < 0.6 ? lu(10 * DAY, 30 * DAY, b2) : b < 0.8 ? lu(1.5 * YEAR, 2.5 * YEAR, b2) : lu(3 * YEAR, 10 * YEAR, b2), remains = 0.6 + 0.3 * m;
    void f;
    return { hour, turn, fall, flesh: turn + fall, bone, remains };
}

/* ---------- one piece ---------- */
function buildPiece(G, id) {
    const N = BW * BH, S = G.subjectSetup(id, BW, BH, {});
    const M = G.facetMesh(S), FT = G.facetTable(S, M), NTRI = FT.length / 9;
    const FA = { FHIT: new Uint8Array(N), FTRI: new Int32Array(N).fill(-1), FEDGE: new Float32Array(N), FL: new Float32Array(N), FK: new Uint8Array(N) };
    const A = { L1: new Float32Array(N), L2: new Float32Array(N), HIT: new Uint8Array(N), INNER: new Uint8Array(N), TOOTH: new Uint8Array(N), THIN: new Float32Array(N), P: new Float32Array(N * 3), P2: new Float32Array(N * 3), JAW: new Uint8Array(N) };
    const post = O => {
        const o = O.y0 * BW, face = O.layer === 'face', dst = face ? FA : A;
        for (const k of Object.keys(dst)) if (O[k]) dst[k].set(O[k], k === 'P' || k === 'P2' ? o * 3 : o);
    };
    G.renderBand(S, 'face', 0, 1, post, M, false);
    G.renderBand(S, 'skull', 0, 1, post, M, false);

    const fate = fateOf(G, id), TURN = fate.turn / fate.flesh;
    // each facet's moment to fall (the work's facetTimes)
    const vis = []; for (let t = 0; t < NTRI; t++) if (FT[t * 9 + 6] >= 0) vis.push(FT[t * 9 + 8]); vis.sort((a, b) => a - b);
    const TF = new Float32Array(NTRI);
    for (let t = 0; t < NTRI; t++) {
        const r = FT[t * 9 + 8]; let lo = 0, hi = vis.length;
        while (lo < hi) { const m = (lo + hi) >> 1; if (vis[m] < r) lo = m + 1; else hi = m; }
        TF[t] = TURN + 0.01 + (1 - TURN - 0.02) * lo / Math.max(1, vis.length - 1);
    }
    // the bone's rot (the work's finishSkull)
    const { T1, T2 } = G.rotTimes(id, A);
    let boneTotal = 0; for (let k = 0; k < N; k++) boneTotal += A.HIT[k]; boneTotal = boneTotal || 1;
    const integrity = t => { let o = 0, i = 0; for (let k = 0; k < N; k++) { if (!A.HIT[k]) continue; if (t < T1[k]) o++; else if (A.INNER[k] && t < T2[k]) i++; } return (o + 0.45 * i) / boneTotal; };
    let lo = 0, hi = 1.2; for (let it = 0; it < 32; it++) { const m = (lo + hi) / 2; if (integrity(m) > fate.remains) lo = m; else hi = m; }
    const tEnd = lo;

    // the picture's channels
    const W2 = BW * 2, px = new Uint8Array(W2 * BH * 3), q = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
    for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) {
        const k = j * BW + i, l = (j * W2 + i) * 3, r = (j * W2 + BW + i) * 3, t = FA.FTRI[k];
        if (FA.FHIT[k] && t >= 0) {
            let L = FT[t * 9 + 6]; if (L < 0) L = FA.FL[k];
            L = (L * (1 - G.FACE_SMOOTH) + FA.FL[k] * G.FACE_SMOOTH) * G.KIND_ALB[FA.FK[k]];
            let v = Math.pow(L, 1.2) * 1.3; if (FA.FEDGE[k] < 0.35) v *= 0.9;
            px[l] = q(1 + v / 2 * 254, 1, 255); px[l + 1] = q(TF[t] * 255, 1, 255);
        }
        if (A.HIT[k]) {
            px[l + 2] = q(1 + A.L1[k] * 254, 1, 255);
            px[r] = q(T1[k] * 255, 0, 255);
            if (A.INNER[k]) px[r + 1] = q(1 + A.L2[k] * 254, 1, 255);
            px[r + 2] = q(Math.min(1, T2[k]) * 255, 0, 255);
        }
    }

    // the traits that do not change (the work's traitRows, without the clock)
    const F = S.F, V = S.V, rows = [];
    rows.push(['FACE', (F.facet < 0.9 ? 'FINE' : F.facet < 1.2 ? 'MEDIUM' : 'COARSE') + '  ' + (F.fat < 0.55 ? 'GAUNT' : F.fat < 1 ? 'LEAN' : 'FULL')]);
    rows.push(['SEX', F.sex === 'f' ? 'WOMAN' : 'MAN']);
    rows.push(['SHAPE', F.shape.toUpperCase()]);
    rows.push(['HAIR', F.hair === 'none' ? 'BALD' : F.hair.toUpperCase() + (F.fringe ? '  FRINGE' : '')]);
    if (F.sex === 'm') rows.push(['BEARD', F.beard === 'none' ? 'SHAVEN' : F.beard.toUpperCase()]);
    const mk = G.MARKS.filter(k => F.marks[k]).map(k => G.MARK_NAMES[k]); rows.push(['MARKS', mk.length ? mk.join(', ') : 'NONE']);
    rows.push(['NOSE', F.nose.toUpperCase() + '  ' + (F.nw > 1.12 ? 'BROAD' : 'NARROW')]);
    const bs = V.bone[0] + V.bone[1] + V.bone[2];
    rows.push(['BONE', bs > 1.55 ? 'CHALK' : bs > 1.3 ? 'IVORY' : bs > 1.05 ? 'OCHRE' : 'UMBER']);
    rows.push(['TEETH', S.teethMissing ? S.teethMissing + ' LOST' : 'ALL']);
    rows.push(['VAULT', S.crack ? 'FRACTURED' : 'WHOLE']);
    const u = G.makeRng(id + '~look')(), pal = u < 0.72 ? 'green' : u < 0.88 ? 'teal' : 'acid';
    rows.push(['PHOSPHOR', pal.toUpperCase()]);
    return { png: png(W2, BH, px, 2), meta: { tEnd: +tEnd.toFixed(4), pal, traits: rows } };
}

/* ---------- the loose bones ---------- */
function buildBones(G) {
    const { sdCapsule, sdEllipsoid, smin, noise3, march, gradOf, lightAt, norm3, makeRng } = G;
    G.set('rand', makeRng('ossuary-bones')); G.initNoise();
    const E = (x, y, z, cx, cy, cz, a, b, c) => sdEllipsoid(x - cx, y - cy, z - cz, a, b, c);
    // a long bone along x, -1.2..1.2: a ball and a trochanter at one end, two condyles at the other
    const femur = (x, y, z) => {
        const fl = 0.085 + 0.05 * Math.pow(Math.min(1, Math.abs(x) / 1.05), 6);
        let d = sdCapsule(x, y, z, -0.95, 0, 0, 0.95, 0.015 * Math.sin(x * 1.4), 0, fl);
        d = smin(d, sdCapsule(x, y, z, -0.92, 0.0, 0, -1.06, 0.11, 0, 0.075), 0.05);
        d = smin(d, E(x, y, z, -1.12, 0.15, 0, 0.16, 0.16, 0.16), 0.04);
        d = smin(d, E(x, y, z, -0.95, -0.07, 0, 0.13, 0.11, 0.1), 0.06);
        d = smin(d, E(x, y, z, 1.06, 0.075, 0.01, 0.13, 0.1, 0.12), 0.06);
        d = smin(d, E(x, y, z, 1.06, -0.075, 0.01, 0.13, 0.1, 0.12), 0.06);
        d = Math.max(d, -E(x, y, z, 1.2, 0, 0.02, 0.06, 0.03, 0.2));          // the notch between the condyles
        return d + 0.006 * noise3(x * 14, y * 14, z * 14);
    };
    const S = { L: norm3([-0.45, 0.65, 0.62]), Fl: norm3([0.6, 0.1, 0.5]) };
    // world -> the bone's own frame: a turn about the view axis (spin), then about y (yaw), then about x (roll)
    const frame = (spin, yaw, roll, off) => { const cs = Math.cos(spin), ss = Math.sin(spin), cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll);
        return (x, y, z) => { let a = x * cs - y * ss, b = x * ss + y * cs, c = z;
            const a2 = a * cy + c * sy, c2 = -a * sy + c * cy; a = a2; c = c2;
            const b2 = b * cr - c * sr, c3 = b * sr + c * cr; b = b2; c = c3;
            return femur(a + off[0], b + off[1], c + off[2]); }; };
    // render a view: an orthographic window [cx +- hw, cy +- hh] looking down -z, at w x h (2x supersampled)
    const view = (sdf, w, h, hw, hh, cz, br) => {
        const SS = 2, W = w * SS, H = h * SS, lum = new Float32Array(W * H), hit = new Uint8Array(W * H);
        for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
            const ro = [((i + 0.5) / W * 2 - 1) * hw, (1 - (j + 0.5) / H * 2) * hh, 3], rd = [0, 0, -1];
            const t = march(sdf, ro, rd, [ro[0], ro[1], cz], br); if (t < 0) continue;
            const p = [ro[0], ro[1], 3 - t], n = gradOf(sdf, p[0], p[1], p[2]);
            const alb = 0.78 + 0.18 * noise3(p[0] * 3 + 9, p[1] * 3, p[2] * 3) - 0.12 * Math.max(0, noise3(p[0] * 9, p[1] * 9, p[2] * 9));
            lum[j * W + i] = lightAt(S, sdf, p[0], p[1], p[2], n, rd, alb, 0.18, 22); hit[j * W + i] = 1;
        }
        const out = new Uint8Array(w * h * 2);
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
            let s = 0, a = 0;
            for (let dj = 0; dj < SS; dj++) for (let di = 0; di < SS; di++) { const k = (j * SS + dj) * W + i * SS + di; if (hit[k]) { s += lum[k]; a++; } }
            out[(j * w + i) * 2] = a ? Math.round(Math.min(1, s / a) * 255) : 0; out[(j * w + i) * 2 + 1] = Math.round(a / (SS * SS) * 255);
        }
        return out;
    };
    const R = makeRng('ossuary-bones-pose'), SW = 512, SH = 128, sheet = new Uint8Array(SW * SH * 2);
    const put = (img, w, h, x0, y0) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = (j * w + i) * 2, d = ((y0 + j) * SW + x0 + i) * 2; sheet[d] = img[s]; sheet[d + 1] = img[s + 1]; } };
    // eight ends, the bone pointing at us, a little askew: now the ball end, now the knee end, its knob at the middle
    for (let e = 0; e < 8; e++) {
        const knee = e % 2 === 1, tilt = 0.06 + R() * 0.2, spin = R() * Math.PI * 2, yaw = (knee ? 1 : -1) * (Math.PI / 2 - tilt);
        const sdf = frame(spin, yaw, 0, knee ? [1.06, 0, 0] : [-1.1, 0.12, 0]), img = view(sdf, 64, 64, 0.3, 0.3, -1, 2.6);
        // the shaft behind the knob fades out before the edge of the sprite
        for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const d = Math.hypot(i - 31.5, j - 31.5) / 32, k = (j * 64 + i) * 2 + 1; img[k] = Math.round(img[k] * Math.max(0, Math.min(1, (0.98 - d) / 0.2))); }
        put(img, 64, 64, e * 64, 0);
    }
    // two whole bones lying across
    for (let s = 0; s < 2; s++) put(view(frame(s ? Math.PI : 0, 0, 0.3 + R() * 0.8, [0, 0, 0]), 256, 64, 1.5, 0.375, 0, 1.6), 256, 64, s * 256, 64);
    return png(SW, SH, sheet, 4);
}

/* ---------- the skull's outline, for stacking: per column of the frame, its highest and lowest row (255: none) ----------
   read back from the model's own picture (bone light, left half, blue), as base64 of 2 x 96 bytes */
function profileOf(buf) {
    // our own PNGs only: one IDAT stream, colour type 2, filter 0 on every row
    let o = 8, idat = []; const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    while (o < buf.length) { const len = buf.readUInt32BE(o), t = buf.toString('latin1', o + 4, o + 8); if (t === 'IDAT') idat.push(buf.subarray(o + 8, o + 8 + len)); o += 12 + len; }
    const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * 3 + 1, out = Buffer.alloc(BW * 2, 255);
    for (let i = 0; i < BW; i++) for (let j = 0; j < h; j++) {
        if (!raw[j * stride + 1 + i * 3 + 2]) continue;
        if (out[i] === 255) out[i] = j;
        out[BW + i] = j;
    }
    return out.toString('base64');
}

/* ---------- the eye sockets, for the embers: the two largest dark hollows inside the bone, at eye height ----------
   (bone light, left half, blue). Dark: lit at under 0.14. Inside: bone on both sides in its row, and above it. The
   nose is lower and in the middle: only hollows in the upper part of the face, and a pair side by side, are kept.
   Returns [[x, y, r], ...] in frame pixels (96 x 120). */
function eyesOf(buf) {
    let o = 8, idat = []; const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    while (o < buf.length) { const len = buf.readUInt32BE(o), t = buf.toString('latin1', o + 4, o + 8); if (t === 'IDAT') idat.push(buf.subarray(o + 8, o + 8 + len)); o += 12 + len; }
    const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * 3 + 1, B = (i, j) => raw[j * stride + 1 + i * 3 + 2];
    let x0 = BW, x1 = -1, y0 = h, y1 = -1;
    for (let j = 0; j < h; j++) for (let i = 0; i < BW; i++) if (B(i, j)) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
    const H = y1 - y0, Wd = x1 - x0, top = Math.round(y0 + 0.22 * H), bot = Math.round(y0 + 0.6 * H);
    const dark = (i, j) => { const b = B(i, j); return b && (b - 1) / 254 < 0.14; };
    const lit = (i, j) => { const b = B(i, j); return b && (b - 1) / 254 >= 0.14; };
    const inside = (i, j) => {
        let l = false, r = false, u = false;
        for (let k = i - 1; k >= x0 && k > i - 18; k--) if (lit(k, j)) { l = true; break; }
        for (let k = i + 1; k <= x1 && k < i + 18; k++) if (lit(k, j)) { r = true; break; }
        for (let k = j - 1; k >= y0 && k > j - 16; k--) if (lit(i, k)) { u = true; break; }
        // bone above it and on at least one side, and never next to the dark outside the skull (a turned skull's far eye is near its edge)
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (!B(i + di, j + dj)) return false;
        return (l || r) && u;
    };
    const seen = new Uint8Array(BW * h), comps = [];
    for (let j = top; j <= bot; j++) for (let i = x0; i <= x1; i++) {
        if (seen[j * BW + i] || !dark(i, j) || !inside(i, j)) continue;
        const st = [[i, j]], c = { n: 0, x: 0, y: 0 }; seen[j * BW + i] = 1;
        while (st.length) {
            const [a, b] = st.pop(); c.n++; c.x += a; c.y += b;
            for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const na = a + da, nb = b + db;
                if (na < x0 || na > x1 || nb < top || nb > bot || seen[nb * BW + na] || !dark(na, nb) || !inside(na, nb)) continue;
                seen[nb * BW + na] = 1; st.push([na, nb]);
            }
        }
        if (c.n >= 4) comps.push({ n: c.n, x: c.x / c.n, y: c.y / c.n });
    }
    comps.sort((a, b) => b.n - a.n);
    if (!comps.length) return [];
    // the pair: level with each other (the nose is lower), apart; the larger first
    const a = comps[0], b = comps.find((c) => c !== a && Math.abs(c.y - a.y) < 0.075 * H && Math.abs(c.x - a.x) > 0.16 * Wd && c.n >= a.n * 0.15);
    return (b ? [a, b] : [a]).map((c) => [+c.x.toFixed(1), +c.y.toFixed(1), +Math.sqrt(c.n / Math.PI).toFixed(1)]);
}

/* ---------- a small PNG writer (8-bit; colour type 2 RGB, 4 grey + alpha) ---------- */
function png(w, h, data, type) {
    const ch = type === 2 ? 3 : type === 4 ? 2 : 1, raw = Buffer.alloc((w * ch + 1) * h);
    for (let j = 0; j < h; j++) { raw[j * (w * ch + 1)] = 0; Buffer.from(data.buffer, data.byteOffset + j * w * ch, w * ch).copy(raw, j * (w * ch + 1) + 1); }
    const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = type; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* ---------- worker ---------- */
if (!isMainThread) {
    const G = loadGeo(workerData.code);
    for (const job of workerData.jobs) {
        const t0 = Date.now();
        if (job === 'bones') { parentPort.postMessage({ job, png: buildBones(G), ms: Date.now() - t0 }); continue; }
        if (job.startsWith('wall:')) { const [, band, nb, ppu] = job.split(':').map(Number); parentPort.postMessage({ job, wall: wallBand(G, WIDTH, ppu, band, nb), ms: Date.now() - t0 }); continue; }
        const r = buildPiece(G, job);
        parentPort.postMessage({ job, png: r.png, meta: r.meta, ms: Date.now() - t0 });
    }
}

/* ---------- main ---------- */
async function main() {
    const force = process.argv.includes('--force'), forceBones = process.argv.includes('--bones'), forceWall = process.argv.includes('--wall');
    const ppuArg = process.argv.find(a => a.startsWith('--ppu=')), ppu = ppuArg ? +ppuArg.slice(6) : WALL_PPU;
    const minted = (() => { const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ossuary/minted.js'), 'utf8'), ctx); return ctx.window.OSSUARY_MINTED; })();
    const outDir = path.join(ROOT, 'ossuary/models'); fs.mkdirSync(outDir, { recursive: true });
    const metaFile = path.join(ROOT, 'ossuary/models.js');
    let old = {}, oldAnchor = null;
    try { const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(metaFile, 'utf8'), ctx); old = ctx.window.OSSUARY_MODELS.pieces || {}; oldAnchor = ctx.window.OSSUARY_MODELS.anchor || null; } catch (e) { }

    const cache = path.join(os.tmpdir(), 'ossuary-code-' + CODE_ID + '.html');
    let code; try { code = fs.readFileSync(cache, 'utf8'); } catch (e) {
        console.log('fetching the code from the chain…');
        code = get('https://ordinals.com/content/' + CODE_ID); fs.writeFileSync(cache, code);
    }

    // what the chain says of each piece, when minted.js does not
    for (const [i, p] of minted.entries()) {
        p.n = p.n || i + 1;
        if (p.height && p.number) continue;
        const j = JSON.parse(get('https://ordinals.com/r/inscription/' + p.id));
        p.height = p.height || j.height; p.number = p.number ?? j.number;
        console.log(`#${p.n}: block ${p.height}, inscription ${p.number} (from ordinals.com)`);
    }

    const jobs = minted.filter(p => force || !old[p.id] || !fs.existsSync(path.join(outDir, p.id + '.png'))).map(p => p.id);
    if (forceBones || !fs.existsSync(path.join(outDir, 'bones.png'))) jobs.unshift('bones');
    const wallFile = path.join(outDir, 'wall.webp'), NWB = Math.max(1, os.cpus().length - 1);
    const doWall = forceWall || !fs.existsSync(wallFile);
    if (doWall) for (let b = 0; b < NWB; b++) jobs.push(`wall:${b}:${NWB}:${ppu}`);
    const meta = {}, wallRows = [];
    if (jobs.length) {
        const nw = Math.max(1, Math.min(jobs.length, os.cpus().length - 1)), lists = Array.from({ length: nw }, () => []);
        jobs.forEach((j, i) => lists[i % nw].push(j));
        console.log(`drawing ${jobs.length} model(s) on ${nw} thread(s)…`);
        await Promise.all(lists.map(l => new Promise((res, rej) => {
            const w = new Worker(fileURLToPath(import.meta.url), { workerData: { code, jobs: l } });
            w.on('message', m => {
                if (m.wall) { wallRows.push(m.wall); console.log(`  ${m.job}  ${(m.ms / 1000).toFixed(1)} s`); return; }
                fs.writeFileSync(path.join(outDir, (m.job === 'bones' ? 'bones' : m.job) + '.png'), m.png);
                if (m.meta) meta[m.job] = m.meta;
                console.log(`  ${m.job === 'bones' ? 'bones' : m.job.slice(0, 10) + '…'}  ${(m.ms / 1000).toFixed(1)} s, ${(m.png.length / 1024).toFixed(0)} KB`);
            });
            w.on('error', rej); w.on('exit', c => c ? rej(new Error('worker exit ' + c)) : res());
        })));
    }
    // the tip now, so the page can tell the block height from the clock until it hears from the chain
    let anchor = oldAnchor;
    try { const h = +get('https://mempool.space/api/blocks/tip/height'), info = JSON.parse(get('https://mempool.space/api/block/' + get('https://mempool.space/api/block-height/' + h).trim())); if (h && info.timestamp) anchor = { height: h, time: info.timestamp }; } catch (e) { }
    // the wall: the bands put together, as a grey PNG, then WebP (through Python's Pillow, if it is there)
    if (doWall && wallRows.length) {
        const { W, H } = wallRows[0], g = new Uint8Array(W * H);
        for (const part of wallRows) for (const [j, row] of part.rows) g.set(row, j * W);
        const tmp = path.join(os.tmpdir(), 'ossuary-wall.png'); fs.writeFileSync(tmp, png(W, H, g, 0));
        try { execFileSync('python', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2], "WEBP", quality=84, method=6)', tmp, wallFile]); }
        catch (e) { fs.copyFileSync(tmp, wallFile.replace(/\.webp$/, '.png')); console.log('  (no Pillow: kept the wall as PNG)'); }
        console.log(`  wall ${W} x ${H}, ${(fs.statSync(wallFile).size / 1024).toFixed(0)} KB`);
    }
    // the pile: each skull as a few circles inside its outline, let fall in mint order (see ossuary_pile.mjs)
    const laid = minted.filter(p => meta[p.id] || old[p.id]);
    const circ = laid.map(p => circlesOf(profileOf(fs.readFileSync(path.join(outDir, p.id + '.png')))));
    const t0 = Date.now(), pos = pile(circ);
    console.log(`the pile: ${laid.length} piece(s) laid in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    const r4 = v => +v.toFixed(4);
    const lines = laid.map((p, i) => { const m = meta[p.id] || old[p.id];
        const eyes = eyesOf(fs.readFileSync(path.join(outDir, p.id + '.png')));
        return JSON.stringify(p.id) + ':' + JSON.stringify({ n: p.n, height: p.height, number: p.number, pal: m.pal, tEnd: m.tEnd, pos: pos[i], circ: circ[i].map(c => c.map(r4)), eyes, traits: m.traits }); });
    const NL = String.fromCharCode(10);
    fs.writeFileSync(metaFile, '/* Generated by _build/build_ossuary.mjs: do not edit. One entry per minted piece (see ossuary/minted.js). */' + NL +
        'window.OSSUARY_MODELS = {w:' + BW + ',h:' + BH + ',width:' + WIDTH + ',wall:{rows:12,ch:0.34},anchor:' + JSON.stringify(anchor) + ',pieces:{' + NL + lines.join(',' + NL) + NL + '}};' + NL);
    console.log(`ossuary/models.js: ${lines.length} piece(s)` + (anchor ? `, tip ${anchor.height}` : ''));
}
if (isMainThread) main().catch(e => { console.error(e); process.exit(1); });
