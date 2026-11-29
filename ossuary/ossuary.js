/* The Ossuary, the wall: every piece minted, as it is right now.

   Nothing here imitates the work. Each still is painted by the inscription's own code (fetched once from
   ordinals.com), run in a hidden frame with the piece's id as its seed and the real block clock, then caught as one
   picture and put in its niche. The pictures are kept in this browser (IndexedDB) until the piece changes state,
   so a second visit is instant. The state itself (alive, the turn, the flesh, bone...) is computed here with the
   same formulas as the inscription, so the wall can say where each one is before its picture is ready. */
(function () {
    'use strict';

    /* ---------- the work's own constants and formulas (copied from the inscription, so they agree) ---------- */
    const CODE_URL = 'https://ordinals.com/content/ae0af2358c4ece4cdedd703a2348dd92cfb1ea8568def2c41a2e85dfcf1457c4i0';
    const SEED_LINE = 'pathSeed=window.location.pathname.split("/").pop()||""';
    const SLOTS = 666;
    const DAY = 144, YEAR = 365 * DAY, HOUR_B = DAY / 24;
    const EPOCHS = [
        { name: 'ALIVE', note: 'IT DOES NOT KNOW YET' },
        { name: 'THE TURN', note: 'SOMETHING HAS STOPPED' },
        { name: 'THE FLESH', note: 'WHAT YOU SAW WAS ONLY SKIN' },
        { name: 'BONE', note: 'WHAT WAS THERE ALL ALONG' },
        { name: 'THE BONE GOES', note: 'EVEN THIS' },
        { name: 'REMAINS', note: 'WHAT IS LEFT STAYS' }];

    function xmur3(t) { let n = 1779033703 ^ t.length; for (let e = 0; e < t.length; e++) n = Math.imul(n ^ t.charCodeAt(e), 3432918353), n = n << 13 | n >>> 19; return () => (n = Math.imul(n ^ n >>> 16, 2246822507), n = Math.imul(n ^ n >>> 13, 3266489909), (n ^= n >>> 16) >>> 0); }
    function sfc32(t, n, e, a) { return () => { let o = (t >>>= 0) + (n >>>= 0) | 0; return t = n ^ n >>> 9, n = (e >>>= 0) + (e << 3) | 0, o = o + (a = (a >>>= 0) + 1 | 0) | 0, e = (e = e << 21 | e >>> 11) + o | 0, (o >>> 0) / 4294967296; }; }
    function makeRng(t) { const n = xmur3(t); return sfc32(n(), n(), n(), n()); }
    const clamp = (t, n, e) => t < n ? n : t > e ? e : t, lerp = (t, n, e) => t + (n - t) * e;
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
        return { pf, ps, e: a < F.hour ? 0 : pf < TURN ? 1 : pf < 1 ? 2 : ps < 0.04 ? 3 : ps < 1 ? 4 : 5 };
    }

    /* ---------- words (English, French) ---------- */
    let lang = 'en';
    try { lang = (localStorage.getItem('akira-lang') || navigator.language || 'en').slice(0, 2) === 'fr' ? 'fr' : 'en'; } catch (e) { /* private mode */ }
    document.documentElement.lang = lang;
    const W = {
        en: {
            taken: (n) => n + ' of ' + SLOTS + ' places taken', block: (h) => 'Bitcoin block ' + h.toLocaleString('en'),
            day: (d) => d < 1 ? 'Minted today' : 'Day ' + d + ' since its mint', minted: 'Minted in block', number: 'Inscription',
            link: 'See the inscription on ordinals.com', state: 'State', painting: 'Being painted…', failed: 'Could not be painted here',
            empty: (i) => 'Place ' + i + ', empty', close: 'Close', prev: 'Previous', next: 'Next', traits: 'Traits', offline: 'block clock unavailable',
        },
        fr: {
            taken: (n) => n + ' places occupées sur ' + SLOTS, block: (h) => 'Bloc Bitcoin ' + h.toLocaleString('fr'),
            day: (d) => d < 1 ? 'Frappée aujourd’hui' : 'Jour ' + d + ' depuis sa frappe', minted: 'Frappée au bloc', number: 'Inscription',
            link: 'Voir l’inscription sur ordinals.com', state: 'État', painting: 'En cours de peinture…', failed: 'Impossible de la peindre ici',
            empty: (i) => 'Place ' + i + ', vide', close: 'Fermer', prev: 'Précédente', next: 'Suivante', traits: 'Traits', offline: 'horloge des blocs indisponible',
        },
    }[lang];
    document.querySelectorAll('[data-en]').forEach((el) => { if (lang === 'fr' && el.dataset.fr) el.textContent = el.dataset.fr; });

    /* ---------- the chain ---------- */
    async function getText(url) {
        const r = await fetch(url, { cache: 'no-store' });
        if (!r.ok) throw new Error(url + ' ' + r.status);
        return r.text();
    }
    async function tipHeight() {
        for (const u of ['https://ordinals.com/r/blockheight', 'https://mempool.space/api/blocks/tip/height']) {
            try { const h = parseInt(await getText(u), 10); if (h > 0) return h; } catch (e) { /* the next one */ }
        }
        return null;
    }
    async function fillMissing(p) {
        if (p.height && p.number && p.n) return;
        try {
            const j = await (await fetch('https://ordinals.com/r/inscription/' + p.id, { headers: { Accept: 'application/json' } })).json();
            p.height = p.height || j.height; p.number = p.number || j.number;
        } catch (e) { /* shown without them */ }
    }

    /* ---------- the stills, kept in this browser ---------- */
    const DB_NAME = 'akira-ossuary', STORE = 'stills', VERSION = 'v2';
    let dbp = null;
    function db() {
        if (dbp) return dbp;
        dbp = new Promise((res) => {
            try {
                const rq = indexedDB.open(DB_NAME, 1);
                rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
                rq.onsuccess = () => res(rq.result);
                rq.onerror = () => res(null);
            } catch (e) { res(null); }
        });
        return dbp;
    }
    async function cacheGet(key) {
        const d = await db(); if (!d) return null;
        return new Promise((res) => { try { const rq = d.transaction(STORE).objectStore(STORE).get(key); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => res(null); } catch (e) { res(null); } });
    }
    async function cachePut(id, key, value) {
        const d = await db(); if (!d) return;
        try {
            const st = d.transaction(STORE, 'readwrite').objectStore(STORE);
            st.openCursor().onsuccess = (ev) => {   // a piece keeps one picture: the old states go
                const c = ev.target.result; if (!c) { st.put(value, key); return; }
                if (String(c.key).startsWith(id + '|') && c.key !== key) c.delete();
                c.continue();
            };
        } catch (e) { /* not kept, painted again next time */ }
    }
    // the picture changes when the state does; inside the slow stages, every six hours of blocks
    function stillKey(p) {
        const e = p.stage.e, slice = e === 0 || e === 5 ? '' : Math.floor(p.age / (DAY / 4));
        return p.id + '|' + VERSION + '|' + e + '|' + slice;
    }

    /* ---------- painting one piece with the inscription's own code ---------- */
    let codeP = null;
    const code = () => codeP || (codeP = getText(CODE_URL));

    async function paint(p, tip) {
        const src = await code();
        if (src.indexOf(SEED_LINE) < 0) throw new Error('unexpected code');
        // Inside the frame: the piece is told its own id, the tip and its mint block come from the page (one request
        // for the whole wall, not two per piece), and it keeps its signature in the console to itself.
        const shim = '<base href="https://ordinals.com/"><script>(function(){var T=' + tip + ',G=' + (p.height || 0) +
            ',f=window.fetch.bind(window);console.log=function(){};window.fetch=function(u,o){var s=String(u&&u.url||u);' +
            'if(/\\/blockheight$/.test(s))return Promise.resolve(new Response(String(T),{headers:{"content-type":"text/plain"}}));' +
            'if(G&&/\\/inscription\\//.test(s))return Promise.resolve(new Response(JSON.stringify({height:G}),{headers:{"content-type":"application/json"}}));' +
            'return f(u,o);};})();<\/script>';
        const html = src.replace(SEED_LINE, 'pathSeed=' + JSON.stringify(p.id)).replace(/<head>/i, '<head>' + shim);
        const frame = document.createElement('iframe');
        frame.className = 'oss-render';
        frame.setAttribute('aria-hidden', 'true');
        frame.tabIndex = -1;
        frame.srcdoc = html;
        document.body.appendChild(frame);
        try {
            return await new Promise((resolve, reject) => {
                const t0 = performance.now();
                let readyAt = 0, shown = false;
                const tick = () => {
                    const w = frame.contentWindow, O = w && w.OSSUARY;
                    if (O) {
                        if (!shown) {   // a still: no rain, no readout, no riddle, no idle movement
                            shown = true;
                            ['rain', 'readout', 'riddle', 'sigil', 'glitch', 'idles'].forEach((k) => { try { O.setShow(k, false); } catch (e) { /* older build */ } });
                        }
                        const ch = O.chain, r = O.render;
                        const e = ch.booted ? stageAt(O.fate, Math.max(0, ch.tip - ch.genesis)).e : -1;
                        const need = e >= 3 ? r.skull : e === 2 ? r.face && r.skull : e >= 0 && r.face;
                        if (ch.booted && ch.genesisFrom === 'inscription' && need && !readyAt) readyAt = performance.now();
                        if (readyAt && typeof w.frame === 'function') {
                            // Its own frame, driven from here a second and a half's worth: the picture does not wait on
                            // the browser animating a frame no one can see (a background tab, an unseen iframe never would).
                            let t = w.performance.now();
                            for (let k = 0; k < 48; k++) { t += 40; w.frame(t); }
                            const canvas = w.flatten();
                            // what it was given (the moving parts, its age and idle, are left out: the wall shows those)
                            const traits = [];
                            (O.traits() || []).forEach((x) => {
                                if (/^(AGE|NOW|IDLE|BORN):/.test(x)) return;
                                if (/^: /.test(x) && traits.length) traits[traits.length - 1] += '  ' + x.slice(2);   // marks, second line
                                else traits.push(x);
                            });
                            canvas.toBlob((blob) => blob ? resolve({ blob, traits }) : reject(new Error('no picture')), 'image/webp', 0.86);
                            return;
                        }
                    }
                    if (performance.now() - t0 > 45000) { reject(new Error('timed out')); return; }
                    setTimeout(tick, 200);
                };
                tick();
            });
        } finally {
            frame.remove();   // its workers and its loop go with it
        }
    }

    /* ---------- the wall ---------- */
    const wall = document.getElementById('wall');
    const scroller = document.getElementById('wall-scroll');
    const pieces = (window.OSSUARY_MINTED || []).slice(0, SLOTS).map((p, i) => Object.assign({ n: i + 1 }, p, { index: i }));
    const niches = [];

    function buildWall() {
        const frag = document.createDocumentFragment();
        for (let i = 0; i < SLOTS; i++) {
            const p = pieces[i];
            const el = document.createElement(p ? 'button' : 'div');
            el.className = 'niche' + (p ? ' taken is-painting' : '');
            if (p) {
                el.type = 'button';
                el.dataset.i = i;
                el.innerHTML = '<span class="niche-no">' + p.n + '</span>';
                el.setAttribute('aria-label', 'The Ossuary #' + p.n);
                p.el = el;
            } else {
                el.setAttribute('aria-hidden', 'true');
                el.title = W.empty(i + 1);
            }
            niches.push(el);
            frag.appendChild(el);
        }
        wall.appendChild(frag);
        // the pile starts at the bottom: show the bottom first
        requestAnimationFrame(() => { scroller.scrollTop = scroller.scrollHeight; });
    }

    function setStill(p, url) {
        p.url = url;
        p.el.classList.remove('is-painting', 'is-failed');
        let img = p.el.querySelector('img');
        if (!img) { img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; p.el.prepend(img); }
        img.src = url;
        if (current === p) showBig(p);
    }

    function label(p) {
        p.el.dataset.state = p.stage ? p.stage.e : '';
        p.el.setAttribute('aria-label', 'The Ossuary #' + p.n + (p.stage ? ', ' + EPOCHS[p.stage.e].name : ''));
        p.el.title = 'The Ossuary #' + p.n + (p.stage ? ' · ' + EPOCHS[p.stage.e].name : '');
    }

    // one piece painted at a time (each one already uses several workers), the ones on screen first
    const queue = [];
    let busy = false;
    function want(p) { if (!p.queued && !p.url && p.stage) { p.queued = true; queue.push(p); pump(); } }
    async function pump() {
        if (busy) return;
        const p = queue.shift();
        if (!p) return;
        busy = true;
        try {
            const key = stillKey(p);
            let hit = await cacheGet(key);
            if (!hit) {
                hit = await paint(p, TIP);
                cachePut(p.id, key, hit);
            }
            p.traits = hit.traits;
            setStill(p, URL.createObjectURL(hit.blob));
        } catch (e) {
            p.el.classList.remove('is-painting');
            p.el.classList.add('is-failed');
            p.failed = true;
        }
        busy = false;
        pump();
    }

    /* ---------- the counts above the wall ---------- */
    function legend() {
        const counts = EPOCHS.map(() => 0);
        pieces.forEach((p) => { if (p.stage) counts[p.stage.e]++; });
        document.getElementById('legend').innerHTML = EPOCHS.map((ep, e) => counts[e]
            ? '<li data-state="' + e + '"><b>' + counts[e] + '</b> ' + ep.name + '</li>' : '').join('');
    }

    /* ---------- looking closer ---------- */
    const dialog = document.getElementById('look');
    const big = document.getElementById('look-img');
    let current = null;

    function showBig(p) {
        current = p;
        const st = p.stage;
        big.classList.toggle('is-painting', !p.url);
        if (p.url) big.src = p.url; else big.removeAttribute('src');
        big.alt = 'The Ossuary #' + p.n + (st ? ', ' + EPOCHS[st.e].name : '');
        document.getElementById('look-title').textContent = 'The Ossuary #' + p.n;
        document.getElementById('look-state').textContent = st ? EPOCHS[st.e].name : '';
        document.getElementById('look-note').textContent = st ? EPOCHS[st.e].note : '';
        document.getElementById('look-state').dataset.state = st ? st.e : '';
        document.getElementById('look-age').textContent = st ? W.day(Math.floor(p.age / DAY)) : '';
        const facts = [];
        if (p.height) facts.push('<div><dt>' + W.minted + '</dt><dd>' + p.height.toLocaleString(lang) + '</dd></div>');
        if (p.number) facts.push('<div><dt>' + W.number + '</dt><dd>#' + p.number.toLocaleString(lang) + '</dd></div>');
        document.getElementById('look-facts').innerHTML = facts.join('');
        const tr = document.getElementById('look-traits');
        tr.innerHTML = (p.traits || []).map((t) => {
            const s = t.replace(/[<>&]/g, ''), i = s.indexOf(': ');
            return i > 0 ? '<li><span>' + s.slice(0, i) + '</span>' + s.slice(i + 2) + '</li>' : '<li>' + s + '</li>';
        }).join('');
        tr.hidden = !(p.traits && p.traits.length);
        document.getElementById('look-wait').textContent = p.url ? '' : p.failed ? W.failed : W.painting;
        const a = document.getElementById('look-link');
        a.href = 'https://ordinals.com/inscription/' + p.id;
        a.textContent = W.link + ' →';
        document.getElementById('look-prev').disabled = p.index === 0;
        document.getElementById('look-next').disabled = p.index === pieces.length - 1;
        want(p);
    }

    function open(p) {
        const from = p.el.getBoundingClientRect();
        showBig(p);
        if (!dialog.open) dialog.showModal();
        // it grows out of its niche
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches && big.animate) {
            const to = big.getBoundingClientRect();
            if (to.width) {
                big.animate([
                    { transform: 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px) scale(' + (from.width / to.width) + ')', opacity: 0.4 },
                    { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)', transformOrigin: '0 0' });
            }
        }
    }

    wall.addEventListener('click', (e) => {
        const el = e.target.closest('.niche.taken');
        if (el) open(pieces[+el.dataset.i]);
    });
    document.getElementById('look-close').addEventListener('click', () => dialog.close());
    document.getElementById('look-prev').addEventListener('click', () => current && current.index > 0 && showBig(pieces[current.index - 1]));
    document.getElementById('look-next').addEventListener('click', () => current && current.index < pieces.length - 1 && showBig(pieces[current.index + 1]));
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });   // a click on the dark around it
    dialog.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') document.getElementById('look-prev').click();
        if (e.key === 'ArrowRight') document.getElementById('look-next').click();
    });
    dialog.addEventListener('close', () => { if (current && current.el) current.el.focus({ preventScroll: true }); current = null; });
    document.getElementById('look-close').setAttribute('aria-label', W.close);
    document.getElementById('look-prev').setAttribute('aria-label', W.prev);
    document.getElementById('look-next').setAttribute('aria-label', W.next);

    /* ---------- start ---------- */
    let TIP = null;
    async function start() {
        buildWall();
        document.getElementById('count').textContent = W.taken(pieces.length);
        TIP = await tipHeight();
        await Promise.all(pieces.map(fillMissing));
        document.getElementById('tip').textContent = TIP ? W.block(TIP) : W.offline;
        pieces.forEach((p) => {
            if (TIP && p.height) {
                p.age = Math.max(0, TIP - p.height);
                p.stage = stageAt(fateOf(p.id), p.age);
            }
            label(p);
        });
        legend();
        if (!TIP) { pieces.forEach((p) => p.el.classList.replace('is-painting', 'is-failed')); return; }
        // the bottom rows are what shows first: they are painted straight away, in mint order;
        // the rest as they come into view
        pieces.slice(0, 54).forEach(want);
        if ('IntersectionObserver' in window) {
            const io = new IntersectionObserver((entries) => entries.forEach((en) => {
                if (en.isIntersecting) { want(pieces[+en.target.dataset.i]); io.unobserve(en.target); }
            }), { root: scroller, rootMargin: '300px 0px' });
            pieces.forEach((p) => io.observe(p.el));
        } else pieces.forEach(want);
    }
    start();
})();
