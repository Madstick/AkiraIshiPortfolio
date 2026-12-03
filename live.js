/* The picture at the top of a work page, and what can take its place:
   - the real piece, running from Bitcoin (data-live), in place of the picture;
   - the viewer (data-pool): arrows and a Random button that step through the work's pieces (data/pools/<slug>.json,
     or for the Ossuary every piece in ossuary/minted.js), each live where it can run, or as a picture.
   Everything here is about keeping the page smooth, down to a cheap phone:
   - only one piece runs, only while it is on screen and the tab is in front (it is unloaded otherwise);
   - heavy works (data-heavy, or a heavy pool) start by themselves only on a strong computer; elsewhere they wait for
     a tap; nothing starts by itself with reduced motion or data saver on; a piece picked with the arrows starts at once;
   - the piece is drawn at a capped number of pixels and scaled up to fill the frame (a phone at 3x would
     otherwise draw nine times the pixels): fewer pixels on weak devices and for heavy works;
   - while it runs, the page's own frame rate is watched: if it drops, the piece is drawn smaller again,
     and as a last resort it is paused, with a button to run it anyway.
   The picture stays underneath the whole time (and is all there is without JavaScript). */
(function () {
    'use strict';
    var frame = document.querySelector('.hero-frame[data-live], .hero-frame[data-pool]');
    if (!frame || !window.requestAnimationFrame) return;
    var title = frame.getAttribute('data-title') || 'The piece';
    var liveId = frame.getAttribute('data-live');
    var mm = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
    var conn = navigator.connection || {};
    var reduced = mm('(prefers-reduced-motion: reduce)');
    var saveData = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
    var coarse = mm('(pointer: coarse)');
    var cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
    var strong = !coarse && cores >= 8 && mem >= 8;
    var weak = coarse || cores <= 4 || mem <= 4;
    var MIN_S = 0.3;
    // pixels a piece may draw (its canvas, device pixels included)
    var budget = function (heavy) { return heavy ? (strong ? 1.2e6 : weak ? 3.2e5 : 6e5) : (strong ? 2.2e6 : weak ? 6e5 : 1.2e6); };

    // the pieces: the one shown at first, then the pool (loaded on the first use of the arrows)
    var first = {
        live: liveId ? 'https://ordinals.com/content/' + liveId : null,
        heavy: frame.getAttribute('data-heavy') === '1',
        href: frame.getAttribute('data-href') || (liveId ? 'https://ordinals.com/inscription/' + liveId : ''),
        name: title
    };
    var poolUrl = frame.getAttribute('data-pool'), poolN = +(frame.getAttribute('data-pool-n') || 0);
    var pool = null, poolP = null, cur = -1;   // cur: -1 the first piece, else its place in the pool

    // ---- the controls, under the frame, never over the piece (many works have their own buttons at the edges)
    var el = function (tag, cls, html) { var e = document.createElement(tag); e.className = cls; if (html != null) e.innerHTML = html; return e; };
    var ui = el('div', 'live-ui');
    var go = el('button', 'live-go', '<span class="dot" aria-hidden="true"></span><span class="t">Run it live</span>'); go.type = 'button';
    var tag = el('span', 'live-tag', '<span class="dot" aria-hidden="true"></span><span class="t">Live</span>'); tag.hidden = true;
    var stop = el('button', 'live-stop', 'Stop'); stop.type = 'button'; stop.hidden = true;
    var touch = el('button', 'live-touch', 'Tap to interact'); touch.type = 'button'; touch.hidden = true;
    var note = el('span', 'live-note'); note.hidden = true; note.setAttribute('role', 'status');
    ui.appendChild(go); ui.appendChild(tag); ui.appendChild(stop); ui.appendChild(touch); ui.appendChild(note);
    var vw = null, prev, next, rnd, count, cap;
    if (poolUrl && poolN > 0) {
        vw = el('div', 'vw-bar');
        prev = el('button', 'vw-btn', '&larr;'); prev.type = 'button'; prev.setAttribute('aria-label', 'Previous piece');
        count = el('span', 'vw-count'); count.setAttribute('aria-live', 'polite');
        next = el('button', 'vw-btn', '&rarr;'); next.type = 'button'; next.setAttribute('aria-label', 'Next piece');
        rnd = el('button', 'vw-btn vw-rnd', 'Random piece'); rnd.type = 'button';
        cap = el('a', 'vw-cap'); cap.target = '_blank'; cap.rel = 'noopener';
        vw.appendChild(prev); vw.appendChild(count); vw.appendChild(next); vw.appendChild(rnd); vw.appendChild(cap);
        ui.appendChild(vw);
    }
    frame.parentNode.classList.add('has-live-ui');
    frame.parentNode.insertBefore(ui, frame.nextSibling);
    frame.classList.add('has-live');
    var fitUi = function () { ui.style.width = Math.round(frame.getBoundingClientRect().width) + 'px'; };
    fitUi();

    var poster = frame.querySelector('video, img');
    var still = el('img', 'vw-img'); still.alt = ''; still.decoding = 'async'; still.hidden = true; frame.appendChild(still);
    var wait = el('span', 'vw-wait', 'Loading the piece'); wait.hidden = true; frame.appendChild(wait);

    var iframe = null, s = 1, wanted = false, forced = false, visible = false, offTimer = 0, watch = 0;
    var item = first, SRC = first.live, BUDGET = budget(first.heavy);

    function scaleFor() {
        var r = frame.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 3);
        var px = r.width * r.height * dpr * dpr;
        return Math.max(MIN_S, Math.min(1, Math.sqrt(BUDGET / Math.max(1, px))));
    }
    function size() {
        if (!iframe) return;
        var r = frame.getBoundingClientRect();
        iframe.style.width = Math.round(r.width * s) + 'px';
        iframe.style.height = Math.round(r.height * s) + 'px';
        iframe.style.transform = 'scale(' + (1 / s) + ')';
    }
    function nudge() {
        if (!iframe) return;
        var w = parseFloat(iframe.style.width);
        iframe.style.width = (w - 1) + 'px';
        requestAnimationFrame(function () { requestAnimationFrame(function () { if (iframe) size(); }); });
    }
    function start() {
        if (iframe || !SRC) return;
        wanted = true; note.hidden = true;
        s = scaleFor();
        var me = iframe = document.createElement('iframe');
        iframe.className = 'live-frame';
        iframe.title = item.name + ', live';
        iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock');
        iframe.setAttribute('allow', 'autoplay; fullscreen');
        iframe.setAttribute('referrerpolicy', 'no-referrer');
        iframe.setAttribute('scrolling', 'no');
        if (coarse) frame.classList.add('shielded');   // on touch screens the page keeps scrolling until "tap to interact"
        size();
        if (cur >= 0) wait.hidden = false;
        iframe.addEventListener('load', function () {
            if (iframe !== me) return;
            setTimeout(function () {
                if (iframe !== me) return;
                frame.classList.add('live-on'); wait.hidden = true;
                if (poster && poster.pause) poster.pause();
                watchFps();
            }, 450);
            // many works size their canvas once at start (often to a fixed size times the screen density) and only
            // follow their window on a resize: nudge it, so they settle at the smaller size drawn here
            [700, 3000].forEach(function (ms) { setTimeout(function () { if (iframe === me) nudge(); }, ms); });
        });
        iframe.src = SRC;
        frame.appendChild(iframe);
        go.hidden = true; tag.hidden = false; stop.hidden = false; touch.hidden = !coarse;
    }
    function unload() {
        cancelAnimationFrame(watch); watch = 0;
        if (iframe) { iframe.src = 'about:blank'; iframe.remove(); iframe = null; }
        frame.classList.remove('live-on', 'shielded'); wait.hidden = true;
        if (cur < 0 && poster && poster.play && poster.tagName === 'VIDEO') { var p = poster.play(); if (p && p.catch) p.catch(function () {}); }
        go.hidden = !SRC; tag.hidden = true; stop.hidden = true; touch.hidden = true;
    }
    function halt(msg) { wanted = false; unload(); if (msg) { note.textContent = msg; note.hidden = false; } }

    // ---- the frame-rate watch: smaller, then paused, if the page cannot keep up
    function watchFps() {
        var last = 0, t0 = performance.now(), sum = 0, n = 0, bad = 0;
        function tick(now) {
            watch = requestAnimationFrame(tick);
            var dt = last ? now - last : 0; last = now;
            // a long gap is the browser throttling a page out of sight, not the piece: start the count again
            if (dt > 1000 || document.hidden) { sum = 0; n = 0; t0 = now - 2500; return; }
            if (dt) { sum += dt; n++; }
            if (now - t0 < 2500 || sum < 1500 || n < 4) return;   // let it settle after loading, then judge every ~1.5 s
            var fps = 1000 * n / sum; sum = 0; n = 0;
            if (forced) return;
            if (fps < 40) {
                if (s > MIN_S + 0.01) { s = Math.max(MIN_S, s * 0.75); size(); t0 = now; }
                else if (++bad >= 2) halt('Paused to keep the page smooth.');
            } else bad = 0;
        }
        watch = requestAnimationFrame(tick);
    }

    // ---- the viewer: another piece in the same frame
    function loadPool() {
        if (poolP) return poolP;
        if (poolUrl === 'ossuary') {
            poolP = new Promise(function (res, rej) {
                if (window.OSSUARY_MINTED) return res(window.OSSUARY_MINTED);
                var sc = document.createElement('script'); sc.src = '/ossuary/minted.js';
                sc.onload = function () { res(window.OSSUARY_MINTED || []); }; sc.onerror = rej; document.head.appendChild(sc);
            }).then(function (list) {
                return { heavy: false, items: list.map(function (m, i) {
                    return { name: 'The Ossuary #' + (m.n || i + 1), href: 'https://ordinals.com/inscription/' + m.id, live: 'https://ordinals.com/content/' + m.id };
                }) };
            });
        } else poolP = fetch(poolUrl).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
        poolP = poolP.then(function (p) { pool = p; poolN = p.items.length; return p; }, function (e) { poolP = null; throw e; });
        return poolP;
    }
    // where it runs, in the controls' words
    function where() {
        var btc = /ordinals\.com/.test(SRC || '');
        go.querySelector('.t').textContent = btc ? 'Run it live, from Bitcoin' : 'Run it live';
        tag.querySelector('.t').textContent = btc ? 'Live · on Bitcoin' : 'Live';
    }
    function label() {
        where();
        if (!vw) return;
        count.textContent = cur < 0 ? poolN + ' pieces' : (cur + 1) + ' / ' + poolN;
        cap.textContent = item.href ? item.name + ' ↗' : item.name;
        if (item.href) cap.href = item.href; else cap.removeAttribute('href');
    }
    function show(i) {
        var it = i < 0 ? first : pool.items[i];
        halt('');
        cur = i; item = it; SRC = it.live || null;
        BUDGET = budget(i < 0 ? first.heavy : !!pool.heavy);
        frame.classList.toggle('vw-away', i >= 0);
        if (i >= 0 && poster && poster.pause) poster.pause();
        if (it.img) { still.src = it.img; still.alt = it.name; still.hidden = false; }
        else { still.hidden = true; still.removeAttribute('src'); }
        go.hidden = !SRC;
        label();
        if (SRC && i >= 0) { forced = false; start(); }   // picked by hand: it runs at once
        else if (i < 0) { unload(); }
    }
    function step(d) {
        loadPool().then(function () {
            var n = pool.items.length; if (!n) return;
            show(cur < 0 ? (d > 0 ? 0 : n - 1) : (cur + d + n) % n);
        }, function () { note.textContent = 'The pieces could not be loaded.'; note.hidden = false; });
    }
    if (vw) {
        prev.addEventListener('click', function () { step(-1); });
        next.addEventListener('click', function () { step(1); });
        rnd.addEventListener('click', function () {
            loadPool().then(function () {
                var n = pool.items.length; if (!n) return;
                var k = Math.floor(Math.random() * n); if (n > 1 && k === cur) k = (k + 1) % n;
                show(k);
            }, function () { note.textContent = 'The pieces could not be loaded.'; note.hidden = false; });
        });
        label();
    }
    go.hidden = !SRC; where();

    go.addEventListener('click', function () { forced = !note.hidden; start(); });
    stop.addEventListener('click', function () { halt(''); });
    touch.addEventListener('click', function () {
        var on = frame.classList.toggle('shielded');
        touch.textContent = on ? 'Tap to interact' : 'Done';
    });
    // only while it is on screen, and the tab in front
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) {
            visible = es[0].isIntersecting;
            clearTimeout(offTimer);
            if (visible) { if (wanted && !iframe && !document.hidden) start(); }
            else if (iframe) offTimer = setTimeout(function () { var w = wanted; unload(); wanted = w; }, 1200);
        }, { threshold: 0.05 }).observe(frame);
    } else visible = true;
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) { if (iframe) { var w = wanted; unload(); wanted = w; } }
        else if (wanted && visible && !iframe) start();
    });
    var rz = 0;
    window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { fitUi(); if (iframe) { s = Math.min(s, scaleFor()); size(); } }, 250); });
    // the first piece, by itself where it is cheap enough: once the page has settled
    if (SRC && !reduced && !saveData && (first.heavy ? strong : !weak)) {
        wanted = true;
        var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 900); };
        idle(function () { if (wanted && visible && !document.hidden && cur < 0) start(); }, { timeout: 2500 });
    }
})();
