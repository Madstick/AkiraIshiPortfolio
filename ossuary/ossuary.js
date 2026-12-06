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
    const SLOTS = 666, STEP = 48;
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
    const lang = 'en';   // the site is in English only
    const W = {
            taken: (n) => n + ' of ' + SLOTS + ' places taken', block: (h, est) => 'Bitcoin block ' + h.toLocaleString('en') + (est ? ' (estimated)' : ''),
            day: (d) => d < 1 ? 'Collected today' : 'Day ' + d + ' since it was collected', minted: 'Collected in block', number: 'Inscription',
            link: 'See the inscription on ordinals.com', close: 'Close', prev: 'Previous', next: 'Next', holder: 'First collected by', unknown: 'Unknown',
            missing: 'Not laid in the wall yet', place: (i) => 'Place ' + i, look: (n, s) => 'The Ossuary #' + n + ', ' + s + ': look closer',
            viewing: ' (in time)', now: 'Now', back: 'Back to now', play: 'Play the pile through time', pause: 'Pause',
            ago: (d) => d + ' ago', inn: (d) => 'in ' + d, units: [['minute', 'minutes'], ['hour', 'hours'], ['day', 'days'], ['month', 'months'], ['year', 'years']],
            past: ['was laid in the pile', 'turned: something has stopped', 'began to lose its face', 'is bone now', 'began to lose its bone', 'reached what is left'],
            next: ['is laid in the pile', 'turns', 'begins to lose its face', 'becomes bone', 'begins to lose its bone', 'reaches what is left'],
            seeAll: (n) => 'See the whole ossuary ↓ (' + n + ' pieces)', cutBack: 'Cut it back ↑',
            still: 'Nothing left to change. What is left stays.', range: 'Time: drag back to the first one collected, or into the future',
    };

    /* ---------- the pieces ---------- */
    const pieces = MINTED.slice(0, SLOTS).map((m, i) => {
        const d = M.pieces[m.id] || null;
        return { id: m.id, index: i, n: m.n || (d && d.n) || i + 1, height: m.height || (d && d.height), number: m.number ?? (d && d.number),
            model: d, fate: fateOf(m.id), holder: typeof m.holder === 'string' && /^[A-Za-z0-9_]{1,15}$/.test(m.holder.replace(/^@/, '')) ? m.holder.replace(/^@/, '') : null };
    });

    /* ---------- the clock: from the time, until the chain answers ---------- */
    let TIP = null, TIP_EST = true;
    if (M.anchor) TIP = M.anchor.height + Math.floor((Date.now() / 1000 - M.anchor.time) / 600);
    // VIEW: the block the time scrubber is on (null: now). HIDDEN: pieces still to fall in (shown once they land)
    let VIEW = null;
    const HIDDEN = new Set();
    const liveQ = () => Math.floor(TIP / STEP) * STEP;
    const tipQ = () => VIEW != null ? VIEW : liveQ();
    // the exact block on view: whether a piece is there yet goes by this (a piece minted a moment ago is there at once);
    // only how far each has decayed goes by the rounded block, three times a day
    const tipExact = () => VIEW != null ? VIEW : TIP;
    function stageAll() {
        const q = tipQ(), b = tipExact();
        pieces.forEach((p) => { p.unborn = !!p.height && b < p.height; p.age = p.height ? Math.max(0, q - p.height) : 0; p.stage = stageAt(p.fate, p.age); });
    }
    const shownNow = (p) => !p.unborn && !HIDDEN.has(p.index);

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
            else if (D[r + 1] && tS < T2) { val[k] = (D[r + 1] - 1) / 254; cov[k] = 2; }   // no flash where the bone just rotted (user: remove the spots of light)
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

    /* ---------- the crypt: the wall of bones (raymarched by the build), a few loose bones on the floor ---------- */
    let cryptP = null;
    function crypt() {
        if (cryptP) return cryptP;
        const wallP = new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = '/ossuary/models/wall.webp'; });
        const bonesP = loadImage('/ossuary/models/bones.png').then((im) => {
            const w = im.width, h = im.height, src = pixelsOf(im, w, h);   // grey + alpha, as RGBA
            const c = document.createElement('canvas'); c.width = w; c.height = h;
            const x = c.getContext('2d'), out = x.createImageData(w, h), d = out.data;
            for (let i = 0; i < src.length; i += 4) { const g = Math.pow(src[i] / 255, 1.1) * 0.8; d[i] = 255 * g; d[i + 1] = 255 * g * 0.98; d[i + 2] = 255 * g * 0.9; d[i + 3] = src[i + 3]; }
            x.putImageData(out, 0, 0);
            return c;
        });
        return (cryptP = Promise.all([wallP, bonesP]).then(([wallImg, bones]) => ({ wallImg, bones })));
    }

    /* ---------- the pile ----------
       Where each piece lies was worked out by the build (_build/ossuary_pile.mjs): each skull a few circles inside its
       outline, let fall in mint order near the middle of the crypt, knocking, rolling down the slope and leaning on what
       it rests on until it lies still, then frozen there. So the pile is a mound that slumps out to the walls, and nothing
       moves once laid. Units: u (the crypt is WIDTH u wide); pos = the frame's middle (x, y up from the floor) and its
       angle (counter-clockwise); circ = the circles, in u about the frame's middle. */
    const WIDTH = M.width || 10, FW = 1.3, FH = FW * BH / BW, FLOOR = 0.75, TOPM = 0.6;
    const TILEH = (M.wall ? M.wall.rows * M.wall.ch : 4.08);   // the wall picture repeats upward every TILEH u
    const laid = pieces.filter((p) => p.model && p.model.pos && p.model.circ);
    const raw = (p, lx, ly) => { const [x, y, a] = p.model.pos, c = Math.cos(a), s = Math.sin(a); return [x + lx * c - ly * s, y + lx * s + ly * c]; };
    // the mound is shown in the middle of the crypt (where the pieces fell is a little to one side or the other); once it
    // reaches the walls, it no longer moves
    let X0 = 1e9, X1 = -1e9;
    laid.forEach((p) => p.model.circ.forEach(([lx, ly, r]) => { const x = raw(p, lx, ly)[0]; X0 = Math.min(X0, x - r / 0.9); X1 = Math.max(X1, x + r / 0.9); }));
    const SHIFT = laid.length ? clamp(WIDTH / 2 - (X0 + X1) / 2, -X0, WIDTH - X1) : 0;
    const world = (p, lx, ly) => { const q = raw(p, lx, ly); q[0] += SHIFT; return q; };
    const PILE = { H: 0 };
    laid.forEach((p) => p.model.circ.forEach(([lx, ly, r]) => { PILE.H = Math.max(PILE.H, world(p, lx, ly)[1] + r / 0.9); }));
    // the wall shows only a little above the pile, and grows with it
    const WALLH = Math.max(2.2, PILE.H + 1.1);
    const HEIGHT = FLOOR + WALLH + TOPM;
    const yOf = (h) => HEIGHT - FLOOR - h;   // canvas y (u) of a height above the floor
    const BYHEIGHT = laid.slice().sort((a, b) => b.model.pos[1] - a.model.pos[1]);
    laid.forEach((p) => { p.cx = p.model.pos[0] + SHIFT; p.cy = yOf(p.model.pos[1]); p.ang = -p.model.pos[2]; });   // canvas: y down, so the angle turns the other way
    // the light each piece gives: the phosphor of its own palette
    const glowOf = (p) => { const c = (RAMPS[p.model.pal] || RAMPS.green)[150]; return c; };
    // a few long bones and ends lying on the floor, in front of the wall
    const FLOORB = [];
    {
        const R = makeRng('ossuary-wall~floor2');
        for (let n = 0; n < 9; n++) FLOORB.push({ x: R() * WIDTH, h: -0.12 - R() * 0.45, len: 1.5 + R() * 0.6, a: (R() - 0.5) * 0.35, i: Math.floor(R() * 2), f: R() < 0.5 });
        for (let n = 0; n < 12; n++) FLOORB.push({ end: true, x: R() * WIDTH, h: -0.1 - R() * 0.5, s: 0.4 + R() * 0.14, a: R() * 6.283, i: Math.floor(R() * 8) });
        FLOORB.sort((a, b) => b.h - a.h);
    }

    /* ---------- drawing ---------- */
    const scroller = document.getElementById('wall-scroll');
    const wall = document.getElementById('wall');
    let U = 0, TILES = [], DPR = 1;
    const TILE = 900;   // css px per canvas
    function drawTile(t) {
        const ctx = t.c.getContext('2d'), y0 = t.y0 / U, y1 = (t.y0 + t.h) / U, m = 1.2;
        const near = (y) => y > y0 - m && y < y1 + m, gen = t.gen = (t.gen || 0) + 1, shown = laid.filter(shownNow), byh = BYHEIGHT.filter(shownNow);
        Promise.all([crypt(), ...shown.filter((p) => near(p.cy)).map((p) => pictureOf(p).then((pic) => [p, pic]))]).then(([C, ...pics]) => {
            if (gen !== t.gen) return;   // a newer drawing of this tile is on its way
            const pic = new Map(pics.map(([p, pc]) => [p.index, pc]));
            ctx.setTransform(DPR, 0, 0, DPR, 0, -t.y0 * DPR);
            ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
            ctx.fillStyle = '#000'; ctx.fillRect(0, t.y0, t.w, t.h);
            ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
            // 1. the wall, course on course from below the floor up past its top
            for (let k = -1; k * TILEH < WALLH + 0.5; k++) {
                const top = yOf((k + 1) * TILEH) * U, h = TILEH * U;
                if (top > t.y0 + t.h || top + h < t.y0) continue;
                ctx.drawImage(C.wallImg, 0, top, t.w, h + 0.5);
            }
            // 2. the floor: packed earth, darker where it meets the wall, and loose bones on it
            const yf = yOf(0) * U, fg = ctx.createLinearGradient(0, yf - 0.15 * U, 0, (HEIGHT) * U);
            fg.addColorStop(0, 'rgba(10,11,9,0)'); fg.addColorStop(0.12, 'rgba(6,7,6,.96)'); fg.addColorStop(0.3, '#121410'); fg.addColorStop(1, '#070807');
            ctx.fillStyle = fg; ctx.fillRect(0, yf - 0.15 * U, t.w, FLOOR * U + 0.15 * U);
            for (const b of FLOORB) {
                ctx.save(); ctx.translate(b.x * U, yOf(b.h) * U); ctx.rotate(b.a);
                if (b.end) { const s = b.s * U; ctx.drawImage(C.bones, b.i * 64, 0, 64, 64, -s / 2, -s / 2, s, s); }
                else { const w = b.len * U, h = w / 4; if (b.f) ctx.scale(-1, 1); ctx.drawImage(C.bones, b.i * 256, 64, 256, 64, -w / 2, -h / 2, w, h); }
                ctx.restore();
            }
            // 3. the light: only what the skulls give off, green as their phosphor, and a little that comes from nowhere
            const lw = Math.ceil(t.w / 6), lh = Math.ceil(t.h / 6), L = document.createElement('canvas'); L.width = lw; L.height = lh;
            const lx = L.getContext('2d'), sc = lw / t.w;
            lx.fillStyle = 'rgb(30,33,30)'; lx.fillRect(0, 0, lw, lh);
            lx.globalCompositeOperation = 'lighter';
            for (const p of shown) {
                if (Math.abs(p.cy - (y0 + y1) / 2) > (y1 - y0) / 2 + 5) continue;
                const c = glowOf(p), x = p.cx * U * sc, y = (p.cy * U - t.y0) * sc;
                for (const [r, a] of [[3.4, 0.2], [1.5, 0.22]]) {   // a wide soft light and a closer one
                    const R = r * U * sc, g = lx.createRadialGradient(x, y, 0, x, y, R);
                    g.addColorStop(0, 'rgba(' + c + ',' + a + ')'); g.addColorStop(0.45, 'rgba(' + c + ',' + (a * 0.4) + ')'); g.addColorStop(1, 'rgba(' + c + ',0)');
                    lx.fillStyle = g; lx.fillRect(x - R, y - R, R * 2, R * 2);
                }
            }
            ctx.globalCompositeOperation = 'multiply';
            ctx.drawImage(L, 0, t.y0, t.w, t.h);
            ctx.globalCompositeOperation = 'source-over';
            // 4. above the wall, the dark; its top edge uneven, as a wall still being built
            const yt = yOf(WALLH) * U;
            ctx.fillStyle = '#000'; ctx.fillRect(0, t.y0, t.w, Math.max(0, yt - t.y0));
            const tg = ctx.createLinearGradient(0, yt, 0, yt + 1.3 * U);
            tg.addColorStop(0, 'rgba(0,0,0,1)'); tg.addColorStop(0.5, 'rgba(0,0,0,.55)'); tg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = tg; ctx.fillRect(0, yt - 1, t.w, 1.3 * U + 1);
            const RT = makeRng('ossuary-wall~top');
            for (let x = 0; x < WIDTH; x += 0.35) {
                const r = (0.35 + RT() * 0.55) * U, cx = (x + RT() * 0.3) * U, cy = yt + (RT() * 0.5) * U, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
                g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
            }
            // 5. the air over the pile, faintly lit
            ctx.globalCompositeOperation = 'screen';
            for (const p of shown) {
                if (!near(p.cy)) continue;
                const c = glowOf(p), x = p.cx * U, y = p.cy * U, R = 1.6 * U, g = ctx.createRadialGradient(x, y, 0, x, y, R);
                g.addColorStop(0, 'rgba(' + c + ',.07)'); g.addColorStop(1, 'rgba(' + c + ',0)');
                ctx.fillStyle = g; ctx.fillRect(x - R, y - R, R * 2, R * 2);
            }
            ctx.globalCompositeOperation = 'source-over';
            // 6. a shadow behind each piece, then the pieces: the higher ones first, so whatever lies lower is in front
            const hg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
            hg.addColorStop(0, 'rgba(0,0,0,.85)'); hg.addColorStop(0.7, 'rgba(0,0,0,.5)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
            for (const p of shown) {
                if (!near(p.cy)) continue;
                for (const [lx2, ly2, r] of p.model.circ) {
                    const [x, y] = world(p, lx2, ly2), R = r / 0.9 * 1.15 * U;
                    ctx.save(); ctx.translate(x * U + 0.03 * U, yOf(y) * U + 0.06 * U); ctx.scale(R, R); ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(0, 0, 1, 0, 6.283); ctx.fill(); ctx.restore();
                }
            }
            for (const p of byh) {
                const pc = pic.get(p.index); if (!pc) continue;
                const w = FW * U, h = FH * U;
                ctx.save(); ctx.translate(p.cx * U, p.cy * U); ctx.rotate(p.ang); ctx.drawImage(pc.canvas, -w / 2, -h / 2, w, h); ctx.restore();
            }
            t.drawn = true;
        });
    }
    let io = null;
    /* past 100 pieces the pile is cut: the frame shows its top (the summit, the newest), and a button opens it in full.
       Nothing scrolls inside the frame (it trapped the page's own scroll); when cut, the frame keeps the summit of the
       pile in view, whatever the time on the scrubber. */
    const CUT = laid.length > 100, CUT_U = 13;
    let FULL = false;
    function summit() { let t = 0; laid.forEach((p) => { if (shownNow(p)) p.model.circ.forEach(([lx, ly, r]) => { t = Math.max(t, world(p, lx, ly)[1] + r / 0.9); }); }); return t; }
    function anchor() {
        if (!CUT || FULL) { scroller.scrollTop = 0; return; }
        const max = scroller.scrollHeight - scroller.clientHeight;
        scroller.scrollTop = clamp(Math.round(yOf(summit() + 0.9) * U), 0, Math.max(0, max));
    }
    // the part of the frame the overlays (rain, embers) cover: all of it, or only what is on screen of a pile seen in full
    function overlayBox() {
        const h = scroller.clientHeight;
        if (h <= window.innerHeight) return { top: 0, h };
        const r = scroller.getBoundingClientRect(), vh = window.innerHeight;
        return { top: clamp(Math.round(-r.top), 0, h - vh), h: vh };
    }
    function layout() {
        const w = wall.clientWidth; if (!w) return;
        U = w / WIDTH; DPR = Math.min(2, window.devicePixelRatio || 1);
        scroller.style.height = CUT && !FULL ? Math.round(Math.min(CUT_U * U, window.innerHeight * 0.6)) + 'px' : '';   // (never taller than most of the screen: the slider and the chronicle stay in view)
        scroller.parentNode.classList.toggle('is-cut', CUT && !FULL);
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
        }), { rootMargin: '400px 0px' }) : null;   // (the viewport: what the frame clips is not drawn)
        TILES.forEach((t) => io ? io.observe(t.c) : drawTile(t));
        anchor();
    }
    function redraw() {
        anchor();
        const v = scroller.getBoundingClientRect(), top = Math.max(v.top, 0) - 400, bot = Math.min(v.bottom, window.innerHeight) + 400;
        TILES.forEach((t) => { t.drawn = false; const r = t.c.getBoundingClientRect(); if (r.bottom > top && r.top < bot) drawTile(t); });
    }

    function labels() {
        pieces.forEach((p) => {
            if (!p.el) return;
            p.el.hidden = !shownNow(p);
            const s = p.model ? EPOCHS[p.stage.e].name : W.missing;
            p.el.dataset.state = p.model ? p.stage.e : '';
            p.el.dataset.label = '#' + p.n + ' · ' + s;
            p.el.setAttribute('aria-label', W.look(p.n, s));
        });
        const counts = [0, 0, 0, 0, 0, 0];
        pieces.forEach((p) => { if (p.model && !p.unborn) counts[p.stage.e]++; });
        document.getElementById('legend').innerHTML = EPOCHS.map((ep, e) => counts[e] ? '<li data-state="' + e + '"><b>' + counts[e] + '</b> ' + ep.name + '</li>' : '').join('');
        document.getElementById('count').textContent = W.taken(pieces.filter((p) => !p.unborn).length);
        document.getElementById('tip').textContent = TIP ? (VIEW != null ? W.block(VIEW, false) + W.viewing : W.block(TIP, TIP_EST)) : '';
        if (window.__ossuaryChronicle) window.__ossuaryChronicle();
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
    /* where the close-up stands on the time line: now, the past, the future; and the piece's own last and next change */
    function lifeOf(p) {
        const h = p.height, F = p.fate;
        return [[h, 0], [h + F.hour, 1], [h + F.hour + F.turn, 2], [h + F.hour + F.flesh, 3], [h + F.hour + F.flesh + 0.04 * F.bone, 4], [h + F.hour + F.flesh + F.bone, 5]];
    }
    function showWhenFor(p) {
        const el = document.getElementById('look-when'), life = document.getElementById('look-life');
        if (!TIP || !p.height) { el.innerHTML = ''; life.innerHTML = ''; return; }
        const B = tipExact(), d = VIEW == null ? 0 : VIEW - liveQ();
        if (VIEW == null) {
            el.dataset.when = 'now';
            el.innerHTML = '<b>Now</b><span>' + W.block(TIP, TIP_EST) + '</span>';
        } else if (d < 0) {
            el.dataset.when = 'past';
            el.innerHTML = '<b>The past</b><span>' + W.ago(dur(d)) + ' · ' + W.block(VIEW, false) + '</span>' +
                '<small>As it was then. The live inscription only shows now: <button type="button" class="look-now">back to now</button></small>';
        } else {
            el.dataset.when = 'future';
            el.innerHTML = '<b>The future</b><span>' + W.inn(dur(d)) + ' · ' + W.block(VIEW, false) + '</span>' +
                '<small>As its seed says it will be. The live inscription only shows now: <button type="button" class="look-now">back to now</button></small>';
        }
        const ev = lifeOf(p), before = ev.filter((e) => e[0] <= B).pop(), next = ev.find((e) => e[0] > B), out = [];
        if (before) out.push('<li><span>' + 'Last' + '</span>' + W.past[before[1]] + ' · ' + W.ago(dur(B - before[0])) + '</li>');
        out.push(next ? '<li><span>Next</span>' + W.next[next[1]] + ' · ' + W.inn(dur(next[0] - B)) + '</li>' : '<li><span>Next</span>' + W.still + '</li>');
        life.innerHTML = out.join('');
        const nb = el.querySelector('.look-now');
        if (nb) nb.addEventListener('click', () => { const b2 = document.getElementById('time-now'); if (b2) b2.click(); requestAnimationFrame(() => requestAnimationFrame(() => current && showBig(current))); });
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
        facts.push('<div class="look-holder"><dt>' + W.holder + '</dt><dd>' + (p.holder
            ? '<a href="https://x.com/' + p.holder + '" target="_blank" rel="noopener">@' + p.holder + ' ↗</a>' : '<span class="look-unknown">' + W.unknown + '</span>') + '</dd></div>');
        document.getElementById('look-facts').innerHTML = facts.join('');
        const tr = document.getElementById('look-traits'), rows = ok ? p.model.traits : [];
        tr.innerHTML = rows.map((t) => '<li><span>' + t[0].replace(/[<>&]/g, '') + '</span>' + t[1].replace(/[<>&]/g, '') + '</li>').join('');
        tr.hidden = !rows.length;
        const a = document.getElementById('look-link');
        a.href = 'https://ordinals.com/inscription/' + p.id; a.textContent = W.link + ' →';
        document.getElementById('look-prev').disabled = p.index === 0;
        document.getElementById('look-next').disabled = p.index === pieces.length - 1;
        lookC.setAttribute('aria-label', 'The Ossuary #' + p.n + (ok ? ', ' + EPOCHS[st.e].name : ''));
        showWhenFor(p);
        // the live inscription runs on today's block: only when the time line is on now
        live(VIEW == null ? p : null);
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
    const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // the ambiance (fog, lantern, the glitch on links, the title and numbers at opening) can be turned off, and stays off
    let CALM = false;
    try { CALM = localStorage.getItem('akira-ossuary-calm') === '1'; } catch (e) { /* no storage: on */ }
    document.documentElement.classList.toggle('calm', CALM);
    (function calmToggle() {
        const b = document.getElementById('calm-toggle'); if (!b || REDUCED) return;
        const say = () => { b.textContent = CALM ? 'Ambiance: off' : 'Ambiance: on'; b.setAttribute('aria-pressed', CALM ? 'false' : 'true'); };
        b.hidden = false; say();
        b.addEventListener('click', () => {
            CALM = !CALM; say();
            document.documentElement.classList.toggle('calm', CALM);
            try { localStorage.setItem('akira-ossuary-calm', CALM ? '1' : '0'); } catch (e) { /* this visit only */ }
            document.dispatchEvent(new CustomEvent('ossuary:calm'));
        });
    })();
    // what falls onto the pile as the page opens: on each new visit (a new session, or after 12 hours away) the last
    // pieces fall in again, the most recent 30 at most; and any piece this browser has never seen always falls in.
    // A reload within the same visit replays nothing.
    try {
        const seen = new Set(JSON.parse(localStorage.getItem('akira-ossuary-seen') || '[]'));
        const last = +localStorage.getItem('akira-ossuary-fell') || 0, fresh = !sessionStorage.getItem('akira-ossuary-visit') || Date.now() - last > 12 * 3600e3;
        if (!REDUCED) {
            laid.forEach((p) => { if (!seen.has(p.id)) HIDDEN.add(p.index); });
            if (fresh) laid.slice(-30).forEach((p) => HIDDEN.add(p.index));
            if (HIDDEN.size) localStorage.setItem('akira-ossuary-fell', String(Date.now()));
        }
        sessionStorage.setItem('akira-ossuary-visit', '1');
        localStorage.setItem('akira-ossuary-seen', JSON.stringify(laid.map((p) => p.id)));
    } catch (e) { /* no storage: nothing falls */ }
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
        if (window.__ossuaryTime) window.__ossuaryTime();
    }
    refreshTip();
    setInterval(refreshTip, 10 * 60 * 1000);

    /* ---------- the rain: code falling over the crypt, as in the work ----------
       Made to cost nothing: one small canvas over the part of the wall in view (never the whole wall), at 1x on phones;
       the glyphs drawn once into an atlas, so a frame copies at most one glyph a column; the trails fade by themselves
       (each frame takes a little alpha off everything with one fill). About 20 frames a second; it stops when the wall
       is out of view, the tab is hidden or a close-up is open, and is not there at all for reduced motion. */
    (function rain() {
        if (REDUCED) return;
        const frame = scroller.parentNode, cv = document.createElement('canvas');
        cv.className = 'rain'; cv.setAttribute('aria-hidden', 'true');
        frame.appendChild(cv);
        const ctx = cv.getContext('2d');
        const small = () => Math.min(window.innerWidth, window.innerHeight) < 600;
        let W = 0, H = 0, D = 1, CS = 14, cols = [], atlas = null, A = 0;
        const R = RAMPS.green, rgb = (v) => 'rgb(' + R[Math.round(clamp(v, 0, 1) * 255)] + ')';
        function setup() {
            D = small() ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
            CS = small() ? 12 : 15;
            const B = overlayBox();
            W = scroller.clientWidth; H = B.h; if (!W || !H) return false;
            cv.style.top = B.top + 'px';
            cv.width = Math.round(W * D); cv.height = Math.round(H * D);
            cv.style.width = W + 'px'; cv.style.height = H + 'px';
            // the atlas: every glyph in three lights (the head, the trail, a dim one), drawn once
            A = Math.round(CS * D);
            atlas = document.createElement('canvas'); atlas.width = A * NK; atlas.height = A * 3;
            const x = atlas.getContext('2d');
            x.textAlign = 'center'; x.textBaseline = 'middle';
            x.font = Math.round(A * 0.86) + 'px "MS Gothic","Osaka-Mono","Noto Sans Mono CJK JP","Noto Sans JP","IBM Plex Mono",monospace';
            [0.97, 0.66, 0.42].forEach((v, row) => {
                x.fillStyle = rgb(v);
                if (row === 0) { x.shadowColor = rgb(0.8); x.shadowBlur = A * 0.4; } else x.shadowBlur = 0;
                for (let g = 0; g < NK; g++) { x.save(); x.translate(g * A + A / 2, row * A + A / 2); if (g < NKANA) x.scale(-1, 1); x.fillText(GLYPHS[g], 0, 0); x.restore(); }
            });
            const n = Math.ceil(W / CS), rows = Math.ceil(H / CS);
            cols = [];
            for (let c = 0; c < n; c++) cols.push(drop(rows, true));
            ctx.clearRect(0, 0, cv.width, cv.height);
            return true;
        }
        function drop(rows, init) {   // a drop: where its head is (in cells), how fast it falls (cells a second), when it last moved
            const fast = Math.random() < 0.08;   // on: a quarter of the time a column passes its turn, so there is less of it
            return { y: init ? Math.random() * rows * 1.4 - rows * 0.4 : -Math.random() * rows * 0.6, v: fast ? 14 + Math.random() * 9 : 3 + Math.random() * 6.5, last: -1, prev: -1, on: Math.random() < 0.75 };
        }
        let run = false, raf = 0, t0 = 0, lastDraw = 0;
        function tick(now) {
            raf = requestAnimationFrame(tick);
            if (now - lastDraw < 48) return;   // ~20 frames a second is plenty for rain
            const dt = Math.min(0.12, (now - (lastDraw || now)) / 1000); lastDraw = now;
            const rows = Math.ceil(H / CS);
            // everything a little fainter: the trails fade by themselves
            ctx.globalCompositeOperation = 'destination-out';
            ctx.fillStyle = 'rgba(0,0,0,' + (0.045 + 0.25 * dt).toFixed(3) + ')';   // (slower drops: the trails fade a little slower too, to keep their length)
            ctx.fillRect(0, 0, cv.width, cv.height);
            ctx.globalCompositeOperation = 'source-over';
            for (let c = 0; c < cols.length; c++) {
                const d = cols[c];
                d.y += d.v * dt;
                const cell = Math.floor(d.y);
                if (cell === d.last) continue;
                if (!d.on) { d.last = cell; if (cell - 2 > rows) cols[c] = drop(rows, false); continue; }
                const x = c * CS * D, a = A;
                // the cell it leaves keeps a trail glyph; the new one gets the bright head
                if (d.last >= 0 && d.last < rows) ctx.drawImage(atlas, Math.floor(Math.random() * NK) * a, (d.v > 13 ? 2 : 1) * a, a, a, x, d.last * CS * D, a, a);
                if (cell >= 0 && cell < rows) ctx.drawImage(atlas, Math.floor(Math.random() * NK) * a, 0, a, a, x, cell * CS * D, a, a);
                d.last = cell;
                if (cell - 2 > rows) cols[c] = drop(rows, false);
            }
            // now and then a glyph in a trail changes, as in the work
            if (Math.random() < 0.5) {
                const c = Math.floor(Math.random() * cols.length), r = Math.floor(Math.random() * rows), d = cols[c];
                if (d && d.on && r < d.last && d.last - r < 8) ctx.drawImage(atlas, Math.floor(Math.random() * NK) * A, 1 * A, A, A, c * CS * D, r * CS * D, A, A);
            }
        }
        let inView = true;
        const want = () => inView && !document.hidden && !dialog.open;
        function update() {
            if (want() && !run) { if (!W && !setup()) return; run = true; lastDraw = 0; raf = requestAnimationFrame(tick); }
            else if (!want() && run) { run = false; cancelAnimationFrame(raf); }
        }
        if ('IntersectionObserver' in window) new IntersectionObserver((es) => { inView = es[0].isIntersecting; update(); }).observe(scroller);
        document.addEventListener('visibilitychange', update);
        dialog.addEventListener('close', update);
        new MutationObserver(update).observe(dialog, { attributes: true, attributeFilter: ['open'] });
        if ('ResizeObserver' in window) new ResizeObserver(() => { if (Math.abs(scroller.clientWidth - W) > 1 || Math.abs(overlayBox().h - H) > 1) { W = 0; if (run) setup(); } }).observe(scroller);
        window.addEventListener('scroll', () => { cv.style.top = overlayBox().top + 'px'; }, { passive: true });
        setup(); update();
    })();

    /* ---------- time: a scrubber under the pile, and the chronicle of who changes when ----------
       Every piece's fate is drawn from its seed, so its whole future is known: the slider runs from the first mint
       (the left 40%: the past) to the end of the slowest one (the right 60%: the future, finer near now). The pile shown
       is the pile at that block: pieces not minted yet are not there, the others as they were, or will be. */
    const FIRST = laid.length ? Math.min(...laid.map((p) => p.height)) : 0;
    const ENDB = laid.length ? Math.max(...laid.map((p) => p.height + p.fate.hour + p.fate.flesh + p.fate.bone)) : 0;
    const NOWV = 400, range = document.getElementById('time-range'), when = document.getElementById('time-when');
    const playB = document.getElementById('time-play'), nowB = document.getElementById('time-now');
    function dur(blocks) {   // blocks as a time, about
        const m = Math.abs(blocks) * 10, U2 = W.units, f = (n, k) => '~' + n + ' ' + U2[k][n === 1 ? 0 : 1];
        if (m < 90) return f(Math.max(1, Math.round(m)), 0);
        if (m < 48 * 60) return f(Math.round(m / 60), 1);
        if (m < 60 * 1440) return f(Math.round(m / 1440), 2);
        if (m < 730 * 1440) return f(Math.round(m / 43830), 3);
        return f(+(m / 525960).toFixed(1), 4);
    }
    function blockOf(v) {
        const now = liveQ();
        if (v <= NOWV) return Math.round(FIRST + (now - FIRST) * (v / NOWV));
        const fut = clamp(ENDB - now, 30 * DAY, 12 * YEAR);
        return Math.round(now + fut * Math.pow((v - NOWV) / (1000 - NOWV), 2.2));
    }
    function showWhen() {
        if (!TIP) return;
        if (VIEW == null) { when.textContent = W.now + ' · ' + W.block(TIP, TIP_EST); nowB.hidden = true; return; }
        const d = VIEW - liveQ();
        when.textContent = (d < 0 ? W.ago(dur(d)) : W.inn(dur(d))) + ' · ' + W.block(VIEW, false);
        nowB.hidden = false;
    }
    let pending = false;
    function setView(v) {
        VIEW = Math.abs(v - NOWV) <= 6 || !TIP ? null : blockOf(v);
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => { pending = false; stageAll(); labels(); redraw(); showWhen(); });
    }
    range.setAttribute('aria-label', W.range);
    range.addEventListener('input', () => { stopPlay(); setView(+range.value); });
    nowB.textContent = W.back;
    nowB.addEventListener('click', () => { stopPlay(); range.value = NOWV; setView(NOWV); });
    let playing = 0;
    function stopPlay() { if (playing) { cancelAnimationFrame(playing); playing = 0; } playB.textContent = '▶'; playB.setAttribute('aria-label', W.play); }
    playB.addEventListener('click', () => {
        if (playing) { stopPlay(); return; }
        const from = +range.value >= 995 ? 0 : +range.value, t0 = performance.now(), len = 16000 * (1000 - from) / 1000;
        playB.textContent = '❚❚'; playB.setAttribute('aria-label', W.pause);
        let last = 0;
        const step = (now) => {
            const k = Math.min(1, (now - t0) / len);
            if (now - last > 66) { last = now; range.value = Math.round(from + (1000 - from) * k); setView(+range.value); }
            if (k < 1) playing = requestAnimationFrame(step); else stopPlay();
        };
        playing = requestAnimationFrame(step);
    });
    playB.setAttribute('aria-label', W.play);
    window.__ossuaryTime = showWhen;
    // past 100 pieces: see it all, or cut it back
    if (CUT) {
        const box = document.getElementById('cut'), btn = document.getElementById('cut-btn');
        const say = () => { btn.textContent = FULL ? W.cutBack : W.seeAll(laid.filter((p) => !p.unborn).length); btn.setAttribute('aria-expanded', FULL ? 'true' : 'false'); };
        box.hidden = false; say();
        btn.addEventListener('click', () => {
            FULL = !FULL; layout(); say();
            if (!FULL) scroller.parentNode.scrollIntoView({ block: 'start', behavior: 'smooth' });
        });
    }
    if (laid.length) { document.getElementById('time').hidden = false; showWhen(); }

    // the chronicle: what changes next, and what changed lately, at the block on view
    const EVENTS = [];
    laid.forEach((p) => {
        const h = p.height, F = p.fate;
        [[h, 0], [h + F.hour, 1], [h + F.hour + F.turn, 2], [h + F.hour + F.flesh, 3], [h + F.hour + F.flesh + 0.04 * F.bone, 4], [h + F.hour + F.flesh + F.bone, 5]]
            .forEach(([b, e]) => EVENTS.push({ b, e, p }));
    });
    EVENTS.sort((a, b) => a.b - b.b);
    const esc = (t) => String(t).replace(/[<>&]/g, '');
    function chronicle() {
        if (!TIP || !EVENTS.length) return;
        const T = tipExact(), next = EVENTS.find((ev) => ev.b > T);
        document.getElementById('next').innerHTML = next
            ? '<b>#' + next.p.n + '</b> ' + esc(W.next[next.e]) + ' <span>' + esc(W.inn(dur(next.b - T))) + '</span>'
            : esc(W.still);
        document.getElementById('recent').innerHTML = EVENTS.filter((ev) => ev.b <= T).slice(-5).reverse()
            .map((ev) => '<li data-state="' + ev.e + '"><b>#' + ev.p.n + '</b> ' + esc(W.past[ev.e]) + ' <span>' + esc(W.ago(dur(T - ev.b))) + '</span></li>').join('');
    }
    window.__ossuaryChronicle = chronicle;
    chronicle();

    /* ---------- life in the crypt: dust in the light, and new pieces falling in ----------
       One more small canvas over the wall in view, cleared each frame: about 20 frames a second, faster only while a
       piece is falling; paused like the rain, and none of it for reduced motion. */
    (function life() {
        if (REDUCED) return;
        const frame = scroller.parentNode, cv = document.createElement('canvas');
        cv.className = 'fx'; cv.setAttribute('aria-hidden', 'true');
        frame.insertBefore(cv, frame.querySelector('.rain'));
        const ctx = cv.getContext('2d');
        const small = () => Math.min(window.innerWidth, window.innerHeight) < 600;
        let Wd = 0, Hd = 0, D = 1;
        function setup() {
            D = small() ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
            const B = overlayBox();
            Wd = scroller.clientWidth; Hd = B.h; if (!Wd || !Hd) return false;
            cv.style.top = B.top + 'px';
            cv.width = Math.round(Wd * D); cv.height = Math.round(Hd * D);
            cv.style.width = Wd + 'px'; cv.style.height = Hd + 'px';
            return true;
        }
        // a mote, drawn once
        const sprite = (r, stops) => { const c = document.createElement('canvas'); c.width = c.height = r * 2; const x = c.getContext('2d'), g = x.createRadialGradient(r, r, 0, r, r, r); stops.forEach(([o, col]) => g.addColorStop(o, col)); x.fillStyle = g; x.fillRect(0, 0, r * 2, r * 2); return c; };
        const mote = sprite(8, [[0, 'rgba(220,255,225,.9)'], [0.4, 'rgba(150,255,170,.35)'], [1, 'rgba(95,245,138,0)']]);
        // dust, drifting up through the light over the pile
        const DUST = [];
        for (let i = 0; i < (small() ? 16 : 30); i++) DUST.push({ x: X0 + SHIFT - 0.8 + Math.random() * (X1 - X0 + 1.6), h: Math.random() * (PILE.H + 1.2), v: 0.04 + Math.random() * 0.08, ph: Math.random() * 6.3, s: 0.6 + Math.random() * 0.9, life: Math.random() });
        // the falls: each new piece drops from above the view onto its place, one after another
        const FALLS = [];
        function scheduleFalls(list) {
            const t0 = performance.now() + 500;
            const gap = Math.max(60, Math.min(320, 5200 / Math.max(1, list.length)));   // the whole fall-in stays under ~6 s
            list.forEach((p, i) => FALLS.push({ p, t0: t0 + i * gap, a0: p.ang + (Math.random() - 0.5) * 0.9, done: false }));
        }
        const FALL = 820;   // ms to fall
        let run = false, raf = 0, lastDraw = 0;
        function tick(now) {
            raf = requestAnimationFrame(tick);
            const falling = FALLS.some((f) => !f.done);
            if (!falling && now - lastDraw < 48) return;
            const dt = Math.min(0.12, (now - (lastDraw || now)) / 1000); lastDraw = now;
            const B = overlayBox(); if (Math.abs(B.h - Hd) > 1) setup();
            cv.style.top = B.top + 'px';
            const st = scroller.scrollTop + B.top, Uc = U * D;
            ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
            ctx.globalCompositeOperation = 'lighter';
            // (no more embers in the sockets: the artist took them out, 2026-12-02)
            // dust in the light
            for (const m of DUST) {
                m.h += m.v * dt; m.ph += dt * 0.7; m.life += dt * 0.06;
                if (m.h > PILE.H + 1.4 || m.life > 1) { m.h = Math.random() * 0.6; m.x = X0 + SHIFT - 0.8 + Math.random() * (X1 - X0 + 1.6); m.life = 0; }
                const X = (m.x + 0.15 * Math.sin(m.ph)) * Uc, Y = (yOf(m.h) * U - st) * D;
                if (Y < 0 || Y > cv.height) continue;
                ctx.globalAlpha = 0.35 * Math.sin(Math.PI * m.life);
                const r = m.s * 2.2 * D;
                ctx.drawImage(mote, X - r, Y - r, r * 2, r * 2);
            }
            ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
            // the falls
            for (const f of FALLS) {
                if (f.done || now < f.t0) continue;
                const p = f.p, pic = pictures.get(p.id); if (!pic) continue;
                const k = (now - f.t0) / FALL, yTop = st / U - FH;   // from just above the view
                let y, a;
                if (k < 1) { y = yTop + (p.cy - yTop) * k * k; a = f.a0 + (p.ang - f.a0) * (1 - (1 - k) * (1 - k)); }
                else if (k < 1.3) { y = p.cy - 0.07 * Math.sin(Math.PI * (k - 1) / 0.3); a = p.ang; }   // a small knock as it lands
                else {
                    f.done = true; HIDDEN.delete(p.index); labels(); redraw();
                    continue;
                }
                const w = FW * Uc, h = FH * Uc;
                ctx.save(); ctx.translate(p.cx * Uc, (y * U - st) * D); ctx.rotate(a); ctx.drawImage(pic.canvas, -w / 2, -h / 2, w, h); ctx.restore();
            }
        }
        let inView = true;
        const want = () => inView && !document.hidden && !dialog.open;
        function update() {
            if (want() && !run) { if (!Wd && !setup()) return; run = true; lastDraw = 0; raf = requestAnimationFrame(tick); }
            else if (!want() && run) { run = false; cancelAnimationFrame(raf); }
        }
        if ('IntersectionObserver' in window) new IntersectionObserver((es) => { inView = es[0].isIntersecting; update(); }).observe(scroller);
        document.addEventListener('visibilitychange', update);
        new MutationObserver(update).observe(dialog, { attributes: true, attributeFilter: ['open'] });
        if ('ResizeObserver' in window) new ResizeObserver(() => { if (Math.abs(scroller.clientWidth - Wd) > 1 || Math.abs(overlayBox().h - Hd) > 1) { Wd = 0; if (run) setup(); } }).observe(scroller);
        window.addEventListener('scroll', () => { cv.style.top = overlayBox().top + 'px'; }, { passive: true });
        setup(); update();
        // the new ones fall once their pictures are ready
        const fresh = laid.filter((p) => HIDDEN.has(p.index));
        if (fresh.length) Promise.all(fresh.map(pictureOf)).then(() => scheduleFalls(fresh));
    })();


    /* ---------- the fog: a light mist drifting low over the pile ----------
       One WebGL triangle and a few octaves of noise, drawn at a quarter (a fifth on phones) of the resolution and
       scaled up, about 24 frames a second, over the part of the crypt in view only. Paused like the rain; none for
       reduced motion, or without WebGL. */
    (function fog() {
        if (REDUCED) return;
        const frame = scroller.parentNode, cv = document.createElement('canvas');
        cv.className = 'fog'; cv.setAttribute('aria-hidden', 'true');
        frame.insertBefore(cv, frame.querySelector('.fx') || frame.querySelector('.rain'));
        let gl = null;
        try { gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); } catch (e) { /* no fog */ }
        if (!gl) { cv.remove(); return; }
        const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
        const FS = 'precision mediump float;uniform float t;uniform vec2 r;' +
            'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}' +
            'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
            'float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}' +
            'void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=uv*vec2(r.x/r.y,1.)*2.2;' +
            'float q=fbm(p+vec2(t*.03,-t*.008));float m=fbm(p*1.35+vec2(q*1.6+t*.02,q*.7-t*.012));' +
            'float low=smoothstep(1.,.0,uv.y);float a=smoothstep(.32,.82,m)*(.3+.7*low)*.34;' +
            'gl_FragColor=vec4(vec3(.62,.82,.68)*a,a);}';
        const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
        const prog = gl.createProgram();
        gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.remove(); return; }
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        const uT = gl.getUniformLocation(prog, 't'), uR = gl.getUniformLocation(prog, 'r');
        const small = () => Math.min(window.innerWidth, window.innerHeight) < 600;
        let Wd = 0, Hd = 0;
        function setup() {
            const B = overlayBox(), k = small() ? 5 : 4;
            Wd = scroller.clientWidth; Hd = B.h; if (!Wd || !Hd) return false;
            cv.width = Math.max(1, Math.round(Wd / k)); cv.height = Math.max(1, Math.round(Hd / k));
            cv.style.top = B.top + 'px'; cv.style.height = Hd + 'px';
            gl.viewport(0, 0, cv.width, cv.height);
            return true;
        }
        let run = false, raf = 0, last = 0, lost = false;
        function tick(now) {
            raf = requestAnimationFrame(tick);
            if (now - last < 41) return; last = now;   // ~24 frames a second: mist is slow
            gl.uniform1f(uT, now / 1000); gl.uniform2f(uR, cv.width, cv.height);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        let inView = true;
        const want = () => inView && !document.hidden && !dialog.open && !lost && !CALM;
        function update() {
            if (want() && !run) { if (!Wd && !setup()) return; run = true; raf = requestAnimationFrame(tick); cv.classList.add('on'); }
            else if (!want() && run) { run = false; cancelAnimationFrame(raf); }
        }
        cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; update(); cv.remove(); });
        document.addEventListener('ossuary:calm', () => { if (CALM) { cv.classList.remove('on'); setTimeout(update, 600); } else update(); });
        if ('IntersectionObserver' in window) new IntersectionObserver((es) => { inView = es[0].isIntersecting; update(); }).observe(scroller);
        document.addEventListener('visibilitychange', update);
        new MutationObserver(update).observe(dialog, { attributes: true, attributeFilter: ['open'] });
        if ('ResizeObserver' in window) new ResizeObserver(() => { if (Math.abs(scroller.clientWidth - Wd) > 1 || Math.abs(overlayBox().h - Hd) > 1) { Wd = 0; if (run) setup(); } }).observe(scroller);
        window.addEventListener('scroll', () => { const B = overlayBox(); cv.style.top = B.top + 'px'; if (Math.abs(B.h - Hd) > 1) setup(); }, { passive: true });
        setup(); update();
    })();

    /* ---------- the lantern: with a mouse over the crypt, a wide pool of light follows it, the rest falls darker ----------
       A CSS gradient on one element, moved at most once a frame; only for a real pointer that hovers (not on touch). */
    (function lantern() {
        if (REDUCED || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
        const frame = scroller.parentNode, el = document.createElement('div');
        el.className = 'lantern'; el.setAttribute('aria-hidden', 'true');
        frame.appendChild(el);
        let x = 0, y = 0, queued = false;
        const place = () => {
            queued = false;
            const B = overlayBox(), r = frame.getBoundingClientRect();
            el.style.top = B.top + 'px'; el.style.height = B.h + 'px';
            el.style.setProperty('--x', (x - r.left) + 'px'); el.style.setProperty('--y', (y - r.top - B.top) + 'px');
        };
        document.addEventListener('ossuary:calm', () => { if (CALM) frame.classList.remove('lit'); });
        frame.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || CALM) return; x = e.clientX; y = e.clientY; frame.classList.add('lit'); if (!queued) { queued = true; requestAnimationFrame(place); } });
        frame.addEventListener('pointerleave', () => frame.classList.remove('lit'));
    })();

    /* ---------- the title decodes out of code, when the page opens and when pointed at ---------- */
    (function decode() {
        const h1 = document.querySelector('.intro h1'); if (!h1 || REDUCED) return;
        const text = h1.textContent, POOL = [...KANA, ...'0123456789'];
        h1.setAttribute('aria-label', text);
        let busy = false;
        const play = () => {
            if (busy || CALM) return; busy = true;
            const t0 = performance.now(), len = 1300;
            const step = () => {
                const k = (performance.now() - t0) / len, done = Math.floor(k * text.length);
                h1.textContent = [...text].map((c, i) => c === ' ' || i < done ? c : POOL[Math.floor(Math.random() * POOL.length)]).join('');
                if (k < 1) requestAnimationFrame(step); else { h1.textContent = text; busy = false; }
            };
            step();
        };
        play();
        h1.addEventListener('mouseenter', play);
    })();

    /* ---------- the numbers roll up when the page opens: places taken, and the block ---------- */
    (function rollIn() {
        if (REDUCED || CALM) return;
        const count = document.getElementById('count'), tip = document.getElementById('tip'), t0 = performance.now(), len = 1500;
        const step = () => {
            const k = Math.min(1, (performance.now() - t0) / len), e = 1 - Math.pow(1 - k, 3);
            if (k < 1) {
                // the targets are read each frame: the real block height may arrive while it rolls
                count.textContent = W.taken(Math.round(pieces.filter((p) => !p.unborn).length * e));
                if (TIP && VIEW == null) tip.textContent = W.block(Math.round(TIP - 900 * (1 - e)), TIP_EST);
                requestAnimationFrame(step);
            } else labels();
        };
        requestAnimationFrame(step);
    })();


    /* ---------- the sound of the crypt: off until the visitor asks for it ----------
       Browsers only let sound start from a click: it comes on with the button, or with the first click anywhere on the
       page. Turned off with the button, it stays off while the page is open (clicks no longer bring it back); after a reload,
       a click turns it on again. It fades
       out and pauses the moment the page is no longer in front (another tab, another app, the page left), and comes
       back when it is.
       The file (ossuary/crypt.mp3) is the original track's own MP3 frames from 1.85 s to 56.2 s, cut without re-encoding
       anything. The loop is made here, once, when it loads: 2 s to 56 s, its last two seconds blended into its first
       (equal power), 52 s that the Web Audio API then loops without a gap. An <audio> element if Web Audio is not there. */
    (function sound() {
        const btn = document.getElementById('sound-toggle'); if (!btn) return;
        const SRC = '/ossuary/crypt.mp3', FROM = 1.848, A = 2, B = 56, XF = 2, VOL = 0.15;   // 15% of the file's own level
        let off = false;   // turned off by the visitor, for this page view only: after a reload, a click brings it back
        try { localStorage.removeItem('akira-ossuary-sound'); } catch (e) { /* (an older version kept it across visits) */ }
        let on = false, ctx = null, gain = null, node = null, buf = null, loading = null, el = null;
        const say = () => { btn.textContent = on ? 'Sound: on' : 'Sound: off'; btn.setAttribute('aria-pressed', on ? 'true' : 'false'); };
        btn.hidden = false; say();
        // the loop, from the decoded cut: A..B of the track, the last XF seconds blended into the first
        function loopOf(dec) {
            const sr = dec.sampleRate, s0 = Math.round((A - FROM) * sr), X = Math.round(XF * sr);
            const L = Math.min(Math.round((B - A) * sr), dec.length - s0), N = L - X;
            const out = ctx.createBuffer(dec.numberOfChannels, N, sr);
            for (let ch = 0; ch < dec.numberOfChannels; ch++) {
                const inp = dec.getChannelData(ch), o = out.getChannelData(ch);
                for (let i = 0; i < X; i++) { const t = i / X; o[i] = inp[s0 + i] * Math.sin(t * Math.PI / 2) + inp[s0 + N + i] * Math.cos(t * Math.PI / 2); }
                o.set(inp.subarray(s0 + X, s0 + N), X);
            }
            return out;
        }
        function element() {
            if (!el) { el = new Audio(SRC); el.loop = true; el.volume = VOL; }
            const p = el.play(); if (p && p.catch) p.catch(() => { /* not allowed yet */ });
        }
        async function play() {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) { element(); return; }
            // 'playback': larger audio buffers. The default is tuned for games and calls (tiny buffers), and with the fog, the
            // rain and the wall drawing at the same time it could run dry for an instant: crackles. A drone does not need the speed.
            if (!ctx) { try { ctx = new AC({ latencyHint: 'playback' }); } catch (e) { ctx = new AC(); } gain = ctx.createGain(); gain.gain.value = 0; gain.connect(ctx.destination); }
            if (ctx.state !== 'running') { try { await ctx.resume(); } catch (e) { /* later */ } }
            if (!buf) {
                try {
                    loading = loading || fetch(SRC).then((r) => r.arrayBuffer()).then((b) => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej))).then(loopOf);
                    buf = await loading;
                } catch (e) { element(); return; }
            }
            if (!on) return;   // turned off again while it loaded
            if (!node) {
                node = ctx.createBufferSource(); node.buffer = buf; node.loop = true;   // the whole buffer is the loop
                node.connect(gain); node.start();
            }
            gain.gain.cancelScheduledValues(ctx.currentTime);
            gain.gain.setTargetAtTime(VOL, ctx.currentTime, 0.7);   // it rises slowly
        }
        function hush(pause) {
            if (el) { if (pause || !on) el.pause(); }
            if (!ctx) return;
            gain.gain.cancelScheduledValues(ctx.currentTime);
            gain.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
            setTimeout(() => { if ((!on || document.hidden) && ctx.state === 'running') ctx.suspend(); }, 900);
        }
        function set(v, byButton) {
            on = v; say();
            if (byButton) off = !v;
            if (on && !document.hidden) play(); else hush(true);
        }
        btn.addEventListener('click', (e) => { e.stopPropagation(); set(!on, true); });
        // the first click anywhere on the page turns it on (unless the visitor turned it off)
        document.addEventListener('click', (e) => { if (btn.contains(e.target)) return; if (!on && !off) set(true, false); }, true);   // (the button handles its own clicks)
        // only while the page is in front
        document.addEventListener('visibilitychange', () => { if (document.hidden) hush(true); else if (on) { if (el && !ctx) element(); else play(); } });
        window.addEventListener('pagehide', () => hush(true));
    })();

})();
