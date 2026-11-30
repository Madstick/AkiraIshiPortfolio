/* The Ossuary, the wall: every piece minted, piled up as it is today.

   Each face and skull is the work's own model. _build/build_ossuary.mjs runs the inscription's geometry once per
   piece and keeps, per pixel, the light of the face and of the bone and the moment each part goes (ossuary/models/).
   Here the age of each piece is worked out from the block height alone, with the same formulas as the inscription,
   and its picture is put together from those layers: no request to the chain per piece, nothing to wait for.
   The block height moves on in steps of 48 blocks, so the pile changes about three times a day.

   The loose bones are decoration: raymarched once (ossuary/models/bones.png) and laid in the wall here. */
(function () {
    'use strict';

    const M = window.OSSUARY_MODELS || { w: 96, h: 120, anchor: null, pieces: {} };
    const MINTED = window.OSSUARY_MINTED || [];
    const SLOTS = 666, COLS = 12, STEP = 48;   // the wall is about 12 skulls wide
    const DAY = 144, YEAR = 365 * DAY, HOUR_B = DAY / 24;
    const BW = M.w, BH = M.h, NPIX = BW * BH;
    const EPOCHS = [
        { name: 'ALIVE', note: 'IT DOES NOT KNOW YET' },
        { name: 'THE TURN', note: 'SOMETHING HAS STOPPED' },
        { name: 'THE FLESH', note: 'WHAT YOU SAW WAS ONLY SKIN' },
        { name: 'BONE', note: 'WHAT WAS THERE ALL ALONG' },
        { name: 'THE BONE GOES', note: 'EVEN THIS' },
        { name: 'REMAINS', note: 'WHAT IS LEFT STAYS' }];

    /* ---------- the work's own formulas (copied from the inscription, so they agree) ---------- */
    function xmur3(t) { let n = 1779033703 ^ t.length; for (let e = 0; e < t.length; e++) n = Math.imul(n ^ t.charCodeAt(e), 3432918353), n = n << 13 | n >>> 19; return () => (n = Math.imul(n ^ n >>> 16, 2246822507), n = Math.imul(n ^ n >>> 13, 3266489909), (n ^= n >>> 16) >>> 0); }
    function sfc32(t, n, e, a) { return () => { let o = (t >>>= 0) + (n >>>= 0) | 0; return t = n ^ n >>> 9, n = (e >>>= 0) + (e << 3) | 0, o = o + (a = (a >>>= 0) + 1 | 0) | 0, e = (e = e << 21 | e >>> 11) + o | 0, (o >>> 0) / 4294967296; }; }
    function makeRng(t) { const n = xmur3(t); return sfc32(n(), n(), n(), n()); }
    const clamp = (t, n, e) => t < n ? n : t > e ? e : t, lerp = (t, n, e) => t + (n - t) * e;
    const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    function fateOf(seed) {
        const R = makeRng(String(seed) + '~fate'), lu = (a, b, u) => Math.exp(lerp(Math.log(a), Math.log(b), u));
        const u = R(), f = R(), b = R(), m = R(), u2 = R(), f2 = R(), tu = R(), b2 = R();   // (f is drawn and unused, as in the work)
        void f;
        const hour = u < 0.7 ? lu(3 * HOUR_B, 3 * DAY, u2) : lu(3 * DAY, 30 * DAY, u2), turn = lu(2 * HOUR_B, 24 * HOUR_B, tu), fall = lu(3 * DAY, 21 * DAY, f2);
        const bone = b < 0.6 ? lu(10 * DAY, 30 * DAY, b2) : b < 0.8 ? lu(1.5 * YEAR, 2.5 * YEAR, b2) : lu(3 * YEAR, 10 * YEAR, b2);
        return { hour, turn, fall, flesh: turn + fall, bone, remains: 0.6 + 0.3 * m };
    }
    function stageAt(F, a) {
        const TURN = F.turn / F.flesh, pf = clamp((a - F.hour) / F.flesh, 0, 1), ps = clamp((a - F.hour - F.flesh) / F.bone, 0, 1);
        return { pf, ps, TURN, e: a < F.hour ? 0 : pf < TURN ? 1 : pf < 1 ? 2 : ps < 0.04 ? 3 : ps < 1 ? 4 : 5, tb: 1 - (1 - ps) * (1 - ps) };
    }
    const PALS = {
        green: [[0, 0.03, 0.012], [0.0, 0.22, 0.07], [0.02, 0.62, 0.22], [0.3, 1, 0.55], [0.9, 1, 0.92]],
        teal: [[0, 0.03, 0.025], [0.0, 0.2, 0.13], [0.02, 0.58, 0.4], [0.3, 1, 0.8], [0.88, 1, 0.98]],
        acid: [[0.01, 0.03, 0.0], [0.08, 0.22, 0.0], [0.3, 0.64, 0.04], [0.7, 1, 0.3], [0.97, 1, 0.85]]};
    function rampOf(pal) {   // 256 entries, [r, g, b] 0..255
        const st = PALS[pal] || PALS.green, out = [];
        for (let i = 0; i < 256; i++) {
            const f = i / 255 * (st.length - 1), k = Math.min(st.length - 2, Math.floor(f)), t = f - k;
            out.push([0, 1, 2].map((n) => Math.round(clamp(lerp(st[k][n], st[k + 1][n], t), 0, 1) * 255)));
        }
        return out;
    }
    const RAMPS = { green: rampOf('green'), teal: rampOf('teal'), acid: rampOf('acid') };
    const KANA = 'ｦｱｳｴｵｶｷｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜ', GLYPHS = [...KANA, ...'0123456789', ...'Z:."=*+-<>¦|╌'], NK = GLYPHS.length, NKANA = [...KANA].length, NL = 40;

    /* ---------- words (English, French) ---------- */
    let lang = 'en';
    try { lang = (localStorage.getItem('akira-lang') || navigator.language || 'en').slice(0, 2) === 'fr' ? 'fr' : 'en'; } catch (e) { /* private mode */ }
    document.documentElement.lang = lang;
    const W = {
        en: {
            taken: (n) => n + ' of ' + SLOTS + ' places taken', block: (h, est) => 'Bitcoin block ' + h.toLocaleString('en') + (est ? ' (estimated)' : ''),
            day: (d) => d < 1 ? 'Minted today' : 'Day ' + d + ' since its mint', minted: 'Minted in block', number: 'Inscription',
            link: 'See the inscription on ordinals.com', close: 'Close', prev: 'Previous', next: 'Next',
            missing: 'Not laid in the wall yet', place: (i) => 'Place ' + i, look: (n, s) => 'The Ossuary #' + n + ', ' + s + ': look closer',
        },
        fr: {
            taken: (n) => n + ' places occupées sur ' + SLOTS, block: (h, est) => 'Bloc Bitcoin ' + h.toLocaleString('fr') + (est ? ' (estimé)' : ''),
            day: (d) => d < 1 ? 'Frappée aujourd’hui' : 'Jour ' + d + ' depuis sa frappe', minted: 'Frappée au bloc', number: 'Inscription',
            link: 'Voir l’inscription sur ordinals.com', close: 'Fermer', prev: 'Précédente', next: 'Suivante',
            missing: 'Pas encore déposée dans le mur', place: (i) => 'Place ' + i, look: (n, s) => 'The Ossuary #' + n + ', ' + s + ' : regarder de près',
        },
    }[lang];
    document.querySelectorAll('[data-en]').forEach((el) => { if (lang === 'fr' && el.dataset.fr) el.textContent = el.dataset.fr; });

    /* ---------- the pieces ---------- */
    const pieces = MINTED.slice(0, SLOTS).map((m, i) => {
        const d = M.pieces[m.id] || null;
        return { id: m.id, index: i, n: m.n || (d && d.n) || i + 1, height: m.height || (d && d.height), number: m.number ?? (d && d.number),
            model: d, fate: fateOf(m.id) };
    });

    /* ---------- the clock: from the time, until the chain answers ---------- */
    let TIP = null, TIP_EST = true;
    if (M.anchor) TIP = M.anchor.height + Math.floor((Date.now() / 1000 - M.anchor.time) / 600);
    const tipQ = () => Math.floor(TIP / STEP) * STEP;
    function stageAll() {
        const q = tipQ();
        pieces.forEach((p) => { p.age = p.height ? Math.max(0, q - p.height) : 0; p.stage = stageAt(p.fate, p.age); });
    }

    /* ---------- a piece's layers, and its picture at an age ---------- */
    const layers = new Map();   // id -> Promise<Uint8ClampedArray> (192 x 120 RGBA)
    function loadImage(src) {
        return fetch(src).then((r) => { if (!r.ok) throw new Error(src); return r.blob(); }).then((b) => {
            if (window.createImageBitmap) return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => createImageBitmap(b));
            return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(b); });
        });
    }
    function pixelsOf(img, w, h) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
        return x.getImageData(0, 0, w, h).data;
    }
    function layersOf(p) {
        if (!layers.has(p.id)) layers.set(p.id, loadImage('/ossuary/models/' + p.id + '.png').then((im) => pixelsOf(im, BW * 2, BH)));
        return layers.get(p.id);
    }
    /* the value of each pixel at this stage (0..1.2), and whether anything is there: the work's frame(), held still */
    function valuesAt(D, st, tEnd) {
        const val = new Float32Array(NPIX), cov = new Uint8Array(NPIX);   // cov: 1 face, 2 bone
        const pf = st.pf, tS = tEnd * st.tb, pallor = 1 - 0.3 * smooth(0, st.TURN, pf) - 0.12 * pf, age = 1 - 0.3 * st.tb;
        const showFace = pf < 1, showSkull = st.e >= 2, W2 = BW * 2;
        for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) {
            const k = j * BW + i, l = (j * W2 + i) * 4, r = l + BW * 4;
            if (showFace && D[l] && pf < D[l + 1] / 255) { val[k] = (D[l] - 1) / 254 * 2 * pallor; cov[k] = 1; continue; }
            if (!showSkull || !D[l + 2]) continue;
            const T1 = D[r] / 255, T2 = D[r + 2] / 255;
            if (tS < T1) { val[k] = (D[l + 2] - 1) / 254 * age; cov[k] = 2; }
            else if (D[r + 1] && tS < T2) { let v = (D[r + 1] - 1) / 254; const s = tS - T1; if (s < 0.012) v = Math.max(v, 1 - s / 0.012); val[k] = v; cov[k] = 2; }
            else { const s = tS - T2; if (s < 0.012) { val[k] = 0.85 * (1 - s / 0.012); cov[k] = 2; } }
        }
        return { val, cov };
    }
    const glyphV = (S) => clamp(S * S * 1.2 + S * 0.85 - 0.04, 0, 1.15);
    /* the model alone, cut out, for the pile */
    function cutout(p, V) {
        const c = document.createElement('canvas'); c.width = BW; c.height = BH;
        const x = c.getContext('2d'), im = x.createImageData(BW, BH), d = im.data, R = RAMPS[p.model.pal] || RAMPS.green;
        for (let k = 0; k < NPIX; k++) {
            if (!V.cov[k]) continue;
            const j = (k / BW) | 0, col = R[Math.round(clamp(0.035 + 0.56 * Math.pow(glyphV(V.val[k]) / 1.15, 1.3), 0, 0.64) * 255)], o = k * 4;
            let a = 255;
            if (V.cov[k] === 1 && j > BH * 0.78) a = Math.round(255 * clamp((BH * 0.98 - j) / (BH * 0.2), 0, 1));   // the neck fades into the pile
            d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = a;
        }
        x.putImageData(im, 0, 0);
        return c;
    }
    const pictures = new Map();   // id -> {q, canvas, V}
    async function pictureOf(p) {
        const q = tipQ(), had = pictures.get(p.id);
        if (had && had.q === q) return had;
        const D = await layersOf(p), V = valuesAt(D, p.stage, p.model.tEnd), pic = { q, V, canvas: cutout(p, V) };
        pictures.set(p.id, pic);
        return pic;
    }

    /* ---------- the loose bones, tinted ---------- */
    let bonesP = null;
    function boneSheets() {
        if (bonesP) return bonesP;
        bonesP = loadImage('/ossuary/models/bones.png').then((im) => {
            const w = im.width, h = im.height, src = pixelsOf(im, w, h);
            // grey + alpha comes back as RGBA (r = g = b = grey): three sheets, dim to bright, the colour of old bone in green light
            return [0.38, 0.56, 0.76].map((k) => {
                const c = document.createElement('canvas'); c.width = w; c.height = h;
                const x = c.getContext('2d'), out = x.createImageData(w, h), d = out.data;
                for (let i = 0; i < src.length; i += 4) {
                    const g = Math.pow(src[i] / 255, 1.15) * k;
                    d[i] = Math.round(255 * clamp(g * 0.74, 0, 1)); d[i + 1] = Math.round(255 * clamp(g * 0.9, 0, 1)); d[i + 2] = Math.round(255 * clamp(g * 0.7, 0, 1)); d[i + 3] = src[i + 3];
                }
                x.putImageData(out, 0, 0);
                return c;
            });
        });
        return bonesP;
    }

    /* ---------- the pile ----------
       Where each piece lies was worked out by the build (_build/ossuary_pile.mjs): each skull a few circles inside its
       outline, let fall in mint order near the middle of the crypt, knocking, rolling down the slope and leaning on what
       it rests on until it lies still, then frozen there. So the pile is a mound that slumps out to the walls, and nothing
       moves once laid. Units: u (the wall is WIDTH u wide); pos = the frame's middle (x, y up from the floor) and its
       angle (counter-clockwise); circ = the circles, in u about the frame's middle. */
    const WIDTH = COLS + 0.5, FW = 1.3, FH = FW * BH / BW, FLOOR = 0.8, TOPM = 0.9;
    const laid = pieces.filter((p) => p.model && p.model.pos && p.model.circ);
    const world = (p, lx, ly) => { const [x, y, a] = p.model.pos, c = Math.cos(a), s = Math.sin(a); return [x + lx * c - ly * s, y + lx * s + ly * c]; };
    const PILE = { H: 0 };
    laid.forEach((p) => p.model.circ.forEach(([lx, ly, r]) => { PILE.H = Math.max(PILE.H, world(p, lx, ly)[1] + r / 0.9); }));
    // the wall of bones only rises a little above the pile, and grows with it
    const WALLH = Math.max(1.6, PILE.H + 0.7);
    const HEIGHT = FLOOR + WALLH + TOPM;
    const yOf = (h) => HEIGHT - FLOOR - h;   // canvas y (u) of a height above the floor
    const BYHEIGHT = laid.slice().sort((a, b) => b.model.pos[1] - a.model.pos[1]);
    laid.forEach((p) => { p.cx = p.model.pos[0]; p.cy = yOf(p.model.pos[1]); p.ang = -p.model.pos[2]; });   // canvas: y down, so the angle turns the other way
    function makRng(s) { return makeRng('ossuary-wall~' + s); }
    // bone ends packed close, row on row from the floor up (so the bottom of the wall stays the same as it grows), to a ragged top
    const ENDS = [], SIDES = [], FLOORB = [];
    {
        const sx = 0.4, sy = 0.33, ragged = (x) => WALLH - 0.25 - 0.4 * (0.5 + 0.5 * Math.sin(x * 0.9 + 2)) * (0.6 + 0.4 * Math.sin(x * 2.3 + 1));
        for (let row = 0, h = -FLOOR * 0.45; h < WALLH; row++, h += sy) {
            const R = makRng('ends' + row);
            for (let x = (row % 2 ? sx / 2 : 0) - 0.2; x < WIDTH + 0.2; x += sx) {
                const e = { x: x + (R() - 0.5) * 0.1, y: yOf(h + (R() - 0.5) * 0.09), s: 0.5 + R() * 0.14, a: R() * 6.283, i: Math.floor(R() * 8), b: R() < 0.2 ? 2 : R() < 0.55 ? 1 : 0 };
                if (h < ragged(x)) ENDS.push(e);
            }
        }
        // a course of long bones lying across, every seven u of height
        for (let b = 1; b * 7 < WALLH - 0.6; b++) {
            const R = makRng('band' + b), y = yOf(b * 7);
            for (let layer = 0; layer < 2; layer++) {
                for (let x = -0.8 + layer * 1.1 + (R() - 0.5) * 0.3; x < WIDTH + 0.8; x += 2.15 + R() * 0.2) {
                    SIDES.push({ x, y: y + (layer ? 0.15 : -0.15) + (R() - 0.5) * 0.05, len: 2.3 + R() * 0.25, a: (R() - 0.5) * 0.05, i: Math.floor(R() * 2), f: R() < 0.5, b: 2 });
                }
            }
        }
        // and some on the floor, in front
        const R = makRng('floor');
        for (let n = 0; n < 12; n++) FLOORB.push({ x: R() * WIDTH, y: HEIGHT - FLOOR * (0.15 + R() * 0.5), len: 1.9 + R() * 0.5, a: (R() - 0.5) * 0.5, i: Math.floor(R() * 2), f: R() < 0.5, b: R() < 0.5 ? 1 : 2 });
        for (let n = 0; n < 22; n++) FLOORB.push({ end: true, x: R() * WIDTH, y: HEIGHT - FLOOR * (0.1 + R() * 0.4), s: 0.48 + R() * 0.12, a: R() * 6.283, i: Math.floor(R() * 8), b: 1 });
        FLOORB.sort((a, b) => a.y - b.y);
    }

    /* ---------- drawing ---------- */
    const scroller = document.getElementById('wall-scroll');
    const wall = document.getElementById('wall');
    let U = 0, TILES = [], DPR = 1;
    const TILE = 900;   // css px per canvas
    function drawTile(t) {
        const ctx = t.c.getContext('2d'), y0 = t.y0 / U, y1 = (t.y0 + t.h) / U, m = 1.2;
        const near = (y) => y > y0 - m && y < y1 + m;
        Promise.all([boneSheets(), ...laid.filter((p) => near(p.cy)).map((p) => pictureOf(p).then((pic) => [p, pic]))]).then(([S, ...pics]) => {
            const pic = new Map(pics.map(([p, pc]) => [p.index, pc]));
            ctx.setTransform(DPR, 0, 0, DPR, 0, -t.y0 * DPR);
            ctx.clearRect(0, t.y0, t.w, t.h);
            ctx.fillStyle = '#000'; ctx.fillRect(0, t.y0, t.w, t.h);
            ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
            const end = (e) => { const s = e.s * U; ctx.save(); ctx.translate(e.x * U, e.y * U); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.arc(s * 0.05, s * 0.08, s * 0.4, 0, 6.283); ctx.fill(); ctx.rotate(e.a); ctx.drawImage(S[e.b], e.i * 64, 0, 64, 64, -s / 2, -s / 2, s, s); ctx.restore(); };
            const side = (b) => { const w = b.len * U, h = w / 4; ctx.save(); ctx.translate(b.x * U, b.y * U); ctx.rotate(b.a); if (b.f) ctx.scale(-1, 1); ctx.drawImage(S[b.b], b.i * 256, 64, 256, 64, -w / 2, -h / 2, w, h); ctx.restore(); };
            for (const e of ENDS) if (near(e.y)) end(e);
            for (const b of SIDES) if (near(b.y)) side(b);
            // the top of the wall falls away into the dark
            const yt = yOf(WALLH) * U, g = ctx.createLinearGradient(0, yt, 0, yt + 1.4 * U);
            g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g; ctx.fillRect(0, yt - 2, t.w, 1.4 * U + 2);
            // a shadow behind each piece, then the pieces: the later (higher) ones first, so each rests behind those it lies on
            const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
            hg.addColorStop(0, 'rgba(0,0,0,.9)'); hg.addColorStop(0.7, 'rgba(0,0,0,.6)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
            for (const p of laid) {
                if (!near(p.cy)) continue;
                for (const [lx, ly, r] of p.model.circ) {   // the shadow of each of its circles
                    const [x, y] = world(p, lx, ly), R = r / 0.9 * 1.12 * U;
                    ctx.save(); ctx.translate(x * U, yOf(y) * U + 0.04 * U); ctx.scale(R, R); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.283); ctx.fill(); ctx.restore();
                }
            }
            for (const p of BYHEIGHT) {   // the higher ones first, so whatever lies lower is in front of what rests on it
                const pc = pic.get(p.index); if (!pc) continue;
                const w = FW * U, h = FH * U;
                ctx.save(); ctx.translate(p.cx * U, p.cy * U); ctx.rotate(p.ang); ctx.drawImage(pc.canvas, -w / 2, -h / 2, w, h); ctx.restore();
            }
            for (const b of FLOORB) if (near(b.y)) (b.end ? end : side)(b);
            t.drawn = true;
        });
    }
    let io = null;
    function layout() {
        const w = wall.clientWidth; if (!w) return;
        const fromBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
        U = w / WIDTH; DPR = Math.min(2, window.devicePixelRatio || 1);
        const H = Math.round(HEIGHT * U);
        wall.style.height = H + 'px';
        if (io) io.disconnect();
        wall.querySelectorAll('canvas.tile').forEach((c) => c.remove());
        TILES = [];
        for (let y0 = 0; y0 < H; y0 += TILE) {
            const h = Math.min(TILE, H - y0), c = document.createElement('canvas');
            c.className = 'tile'; c.width = Math.round(w * DPR); c.height = Math.round(h * DPR);
            c.style.cssText = 'top:' + y0 + 'px;height:' + h + 'px';
            wall.insertBefore(c, wall.firstChild);
            TILES.push({ c, y0, h, w, drawn: false });
        }
        // a button over each skull, the box of its circles, turned as it lies (the bones do nothing)
        laid.forEach((p) => {
            const b = p.el || (p.el = document.createElement('button'));
            let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
            for (const [lx, ly, r0] of p.model.circ) { const r = r0 / 0.9; x0 = Math.min(x0, lx - r); x1 = Math.max(x1, lx + r); y0 = Math.min(y0, ly - r); y1 = Math.max(y1, ly + r); }
            b.type = 'button'; b.className = 'skull'; b.dataset.i = p.index;
            b.style.cssText = 'left:' + ((p.cx + x0) * U) + 'px;top:' + ((p.cy - y1) * U) + 'px;width:' + ((x1 - x0) * U) + 'px;height:' + ((y1 - y0) * U) + 'px;' +
                'transform-origin:' + (-x0 * U) + 'px ' + (y1 * U) + 'px;transform:rotate(' + p.ang + 'rad)';
            if (!b.parentNode) wall.appendChild(b);
        });
        io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => {
            const t = TILES.find((x) => x.c === e.target); if (e.isIntersecting && t && !t.drawn) drawTile(t);
        }), { root: scroller, rootMargin: '400px 0px' }) : null;
        TILES.forEach((t) => io ? io.observe(t.c) : drawTile(t));
        scroller.scrollTop = scroller.scrollHeight - scroller.clientHeight - fromBottom;
    }
    function redraw() { pictures.clear(); TILES.forEach((t) => { t.drawn = false; }); TILES.forEach((t) => { const r = t.c.getBoundingClientRect(), v = scroller.getBoundingClientRect(); if (r.bottom > v.top - 400 && r.top < v.bottom + 400) drawTile(t); }); }

    function labels() {
        pieces.forEach((p) => {
            if (!p.el) return;
            const s = p.model ? EPOCHS[p.stage.e].name : W.missing;
            p.el.dataset.state = p.model ? p.stage.e : '';
            p.el.dataset.label = '#' + p.n + ' · ' + s;
            p.el.setAttribute('aria-label', W.look(p.n, s));
        });
        const counts = [0, 0, 0, 0, 0, 0];
        pieces.forEach((p) => { if (p.model) counts[p.stage.e]++; });
        document.getElementById('legend').innerHTML = EPOCHS.map((ep, e) => counts[e] ? '<li data-state="' + e + '"><b>' + counts[e] + '</b> ' + ep.name + '</li>' : '').join('');
        document.getElementById('count').textContent = W.taken(pieces.length);
        document.getElementById('tip').textContent = TIP ? W.block(TIP, TIP_EST) : '';
    }

    /* ---------- looking closer: the piece as the work shows it, in glyphs ---------- */
    const dialog = document.getElementById('look');
    const lookC = document.getElementById('look-canvas');
    const GS = 10;   // device px per glyph cell
    const atlases = {};
    function atlasOf(pal) {
        if (atlases[pal]) return atlases[pal];
        const R = RAMPS[pal] || RAMPS.green, a = document.createElement('canvas'); a.width = GS * NK; a.height = GS * NL;
        const x = a.getContext('2d');
        x.textAlign = 'center'; x.textBaseline = 'middle';
        x.font = Math.round(GS * 0.92) + 'px "MS Gothic","Osaka-Mono","Noto Sans Mono CJK JP","Noto Sans JP","IBM Plex Mono",monospace';
        for (let l = 0; l < NL; l++) {
            const c = R[Math.round((l + 1) / NL * 255)]; x.fillStyle = 'rgb(' + c + ')';
            for (let g = 0; g < NK; g++) {
                x.save(); x.translate(g * GS + GS / 2, l * GS + GS / 2 + GS * 0.04); if (g < NKANA) x.scale(-1, 1); x.fillText(GLYPHS[g], 0, 0); x.restore();
            }
        }
        return (atlases[pal] = a);
    }
    function drawLook(p, V) {
        const w = BW * GS, h = BH * GS; lookC.width = w; lookC.height = h;
        const x = lookC.getContext('2d'), R = RAMPS[p.model.pal] || RAMPS.green;
        x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
        // the phosphor underlay, faint
        const u = document.createElement('canvas'); u.width = BW; u.height = BH;
        const ux = u.getContext('2d'), ui = ux.createImageData(BW, BH);
        for (let k = 0; k < NPIX; k++) { const c = R[Math.min(255, (V.val[k] * 0.8 * 255) | 0)]; ui.data.set([c[0], c[1], c[2], 255], k * 4); }
        ux.putImageData(ui, 0, 0);
        x.globalAlpha = 0.28; x.imageSmoothingEnabled = true; x.drawImage(u, 0, 0, w, h); x.globalAlpha = 1;
        // the glyphs, the same ones the piece draws (from its seed)
        const g = document.createElement('canvas'); g.width = w; g.height = h;
        const gx = g.getContext('2d'), A = atlasOf(p.model.pal), RG = makeRng(p.id + '~glyphs');
        for (let k = 0; k < NPIX; k++) {
            const gl = Math.floor(RG() * NK); if (!V.cov[k]) continue;
            const l = Math.min(NL - 1, (glyphV(V.val[k]) * 0.82 * NL) | 0); if (l < 2) continue;
            gx.drawImage(A, gl * GS, l * GS, GS, GS, (k % BW) * GS, ((k / BW) | 0) * GS, GS, GS);
        }
        x.drawImage(g, 0, 0);
        // and its glow
        const b = document.createElement('canvas'); b.width = Math.ceil(w / 6); b.height = Math.ceil(h / 6);
        const bx = b.getContext('2d'); bx.drawImage(u, 0, 0, b.width, b.height); bx.globalAlpha = 0.6; bx.drawImage(g, 0, 0, b.width, b.height);
        x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.55; x.drawImage(b, 0, 0, w, h); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    }
    /* the inscription itself, live from ordinals.com, over the still: the still shows at once, the live piece takes its place
       when it has drawn itself (it runs its own code, its rain, its idles, on the real block clock) */
    const liveF = document.getElementById('look-live'), liveTag = document.getElementById('look-live-tag'), liveWait = document.getElementById('look-loading');
    let liveTimer = 0, liveGiveUp = 0;
    function live(p) {
        clearTimeout(liveTimer); clearTimeout(liveGiveUp);
        liveF.classList.remove('is-on'); liveTag.classList.remove('is-on'); liveWait.classList.remove('is-on');
        liveF.onload = null;
        liveF.src = 'about:blank';   // a closed or left piece stops running
        if (!p) return;
        liveF.title = 'The Ossuary #' + p.n + ', live';
        liveWait.classList.add('is-on');   // "loading the inscription...", over the still, until the live piece shows
        liveF.onload = () => { liveTimer = setTimeout(() => { if (current === p) { liveWait.classList.remove('is-on'); liveF.classList.add('is-on'); liveTag.classList.add('is-on'); } }, 2200); };
        liveGiveUp = setTimeout(() => { if (current === p && !liveF.classList.contains('is-on')) liveWait.classList.remove('is-on'); }, 30000);   // ordinals.com not answering: the still stays
        liveF.src = 'https://ordinals.com/content/' + p.id;
    }
    let current = null;
    async function showBig(p) {
        current = p;
        const st = p.stage, ok = !!p.model;
        document.getElementById('look-title').textContent = 'The Ossuary #' + p.n;
        const se = document.getElementById('look-state');
        se.textContent = ok ? EPOCHS[st.e].name : W.missing; se.dataset.state = ok ? st.e : '';
        document.getElementById('look-note').textContent = ok ? EPOCHS[st.e].note : '';
        document.getElementById('look-age').textContent = p.height ? W.day(Math.floor(p.age / DAY)) : '';
        const facts = [];
        if (p.height) facts.push('<div><dt>' + W.minted + '</dt><dd>' + p.height.toLocaleString(lang) + '</dd></div>');
        if (p.number != null) facts.push('<div><dt>' + W.number + '</dt><dd>#' + p.number.toLocaleString(lang) + '</dd></div>');
        document.getElementById('look-facts').innerHTML = facts.join('');
        const tr = document.getElementById('look-traits'), rows = ok ? p.model.traits : [];
        tr.innerHTML = rows.map((t) => '<li><span>' + t[0].replace(/[<>&]/g, '') + '</span>' + t[1].replace(/[<>&]/g, '') + '</li>').join('');
        tr.hidden = !rows.length;
        const a = document.getElementById('look-link');
        a.href = 'https://ordinals.com/inscription/' + p.id; a.textContent = W.link + ' →';
        document.getElementById('look-prev').disabled = p.index === 0;
        document.getElementById('look-next').disabled = p.index === pieces.length - 1;
        lookC.setAttribute('aria-label', 'The Ossuary #' + p.n + (ok ? ', ' + EPOCHS[st.e].name : ''));
        live(p);
        if (!ok) { const x = lookC.getContext('2d'); lookC.width = BW * GS; lookC.height = BH * GS; x.fillStyle = '#000'; x.fillRect(0, 0, lookC.width, lookC.height); return; }
        const pic = await pictureOf(p);
        if (current === p) drawLook(p, pic.V);
    }
    async function open(p) {
        const from = p.el.getBoundingClientRect();
        await showBig(p);
        if (!dialog.open) dialog.showModal();
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches && lookC.animate) {   // it comes out of the wall
            const to = lookC.getBoundingClientRect();
            if (to.width) lookC.animate([
                { transform: 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px) scale(' + (from.width / to.width) + ')', opacity: 0.3 },
                { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)', transformOrigin: '0 0' });
        }
    }
    wall.addEventListener('click', (e) => { const el = e.target.closest('.skull'); if (el) open(pieces[+el.dataset.i]); });
    document.getElementById('look-close').addEventListener('click', () => dialog.close());
    document.getElementById('look-prev').addEventListener('click', () => current && current.index > 0 && showBig(pieces[current.index - 1]));
    document.getElementById('look-next').addEventListener('click', () => current && current.index < pieces.length - 1 && showBig(pieces[current.index + 1]));
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });   // a click on the dark around it
    dialog.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') document.getElementById('look-prev').click();
        if (e.key === 'ArrowRight') document.getElementById('look-next').click();
    });
    dialog.addEventListener('close', () => { live(null); if (current && current.el) current.el.focus({ preventScroll: true }); current = null; });
    document.getElementById('look-close').setAttribute('aria-label', W.close);
    document.getElementById('look-prev').setAttribute('aria-label', W.prev);
    document.getElementById('look-next').setAttribute('aria-label', W.next);

    /* ---------- start ---------- */
    try { indexedDB.deleteDatabase('akira-ossuary'); } catch (e) { /* the pictures the first version of this page kept: no longer needed */ }
    stageAll(); layout(); labels();
    let lastW = wall.clientWidth;
    if ('ResizeObserver' in window) new ResizeObserver(() => { const w = wall.clientWidth; if (Math.abs(w - lastW) > 1) { lastW = w; layout(); } }).observe(wall);
    // then the real block height (one small request, again every ten minutes): the pile moves on when a step of 48 blocks has passed
    async function refreshTip() {
        let h = 0;
        for (const u of ['https://mempool.space/api/blocks/tip/height', 'https://ordinals.com/r/blockheight']) {
            try { h = parseInt(await (await fetch(u, { cache: 'no-store' })).text(), 10); if (h > 0) break; } catch (e) { /* the next one */ }
        }
        const before = TIP ? tipQ() : null;
        if (h > 0) { TIP = h; TIP_EST = false; }
        else if (M.anchor) TIP = M.anchor.height + Math.floor((Date.now() / 1000 - M.anchor.time) / 600);
        if (!TIP) return;
        stageAll(); labels();
        if (tipQ() !== before) redraw();
    }
    refreshTip();
    setInterval(refreshTip, 10 * 60 * 1000);
})();
