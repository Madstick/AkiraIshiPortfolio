/* The real piece, running from Bitcoin, in place of the picture at the top of a work page.
   Everything here is about keeping the page smooth, down to a cheap phone:
   - only one piece runs, only while it is on screen and the tab is in front (it is unloaded otherwise);
   - heavy works (data-heavy) start by themselves only on a strong computer; elsewhere they wait for a tap;
     nothing starts by itself with reduced motion or data saver on;
   - the piece is drawn at a capped number of pixels and scaled up to fill the frame (a phone at 3x would
     otherwise draw nine times the pixels): fewer pixels on weak devices and for heavy works;
   - while it runs, the page's own frame rate is watched: if it drops, the piece is drawn smaller again,
     and as a last resort it is paused, with the picture back and a button to run it anyway.
   The picture stays underneath the whole time (and is all there is without JavaScript). */
(function () {
    'use strict';
    var frame = document.querySelector('.hero-frame[data-live]');
    if (!frame || !window.requestAnimationFrame) return;
    var SRC = 'https://ordinals.com/content/' + frame.getAttribute('data-live');
    var heavy = frame.getAttribute('data-heavy') === '1';
    var title = frame.getAttribute('data-title') || 'The piece';
    var mm = function (q) { return window.matchMedia && window.matchMedia(q).matches; };
    var conn = navigator.connection || {};
    var reduced = mm('(prefers-reduced-motion: reduce)');
    var saveData = !!conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '');
    var coarse = mm('(pointer: coarse)');
    var cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
    var strong = !coarse && cores >= 8 && mem >= 8;
    var weak = coarse || cores <= 4 || mem <= 4;
    var auto = !reduced && !saveData && (heavy ? strong : !weak);
    // pixels the piece may draw (its canvas, device pixels included)
    var BUDGET = heavy ? (strong ? 1.2e6 : weak ? 3.2e5 : 6e5) : (strong ? 2.2e6 : weak ? 6e5 : 1.2e6);
    var MIN_S = 0.3;

    // ---- the controls, over the picture
    var ui = document.createElement('div'); ui.className = 'live-ui';
    var go = document.createElement('button'); go.type = 'button'; go.className = 'live-go';
    go.innerHTML = '<span class="dot" aria-hidden="true"></span><span class="t">Run it live, from Bitcoin</span>';
    var tag = document.createElement('span'); tag.className = 'live-tag'; tag.hidden = true;
    tag.innerHTML = '<span class="dot" aria-hidden="true"></span>Live · on Bitcoin';
    var stop = document.createElement('button'); stop.type = 'button'; stop.className = 'live-stop'; stop.hidden = true; stop.textContent = 'Stop';
    var touch = document.createElement('button'); touch.type = 'button'; touch.className = 'live-touch'; touch.hidden = true; touch.textContent = 'Tap to interact';
    var note = document.createElement('span'); note.className = 'live-note'; note.hidden = true; note.setAttribute('role', 'status');
    ui.appendChild(go); ui.appendChild(tag); ui.appendChild(stop); ui.appendChild(touch); ui.appendChild(note);
    // under the frame, never over the piece (many works have their own buttons at the edges)
    frame.parentNode.classList.add('has-live-ui');
    frame.parentNode.insertBefore(ui, frame.nextSibling);
    frame.classList.add('has-live');
    var fitUi = function () { ui.style.width = Math.round(frame.getBoundingClientRect().width) + 'px'; };
    fitUi();

    var iframe = null, s = 1, wanted = false, forced = false, visible = false, offTimer = 0, watch = 0;
    var poster = frame.querySelector('video, img');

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
        if (iframe) return;
        wanted = true; note.hidden = true;
        s = scaleFor();
        iframe = document.createElement('iframe');
        iframe.className = 'live-frame';
        iframe.title = title + ', live from its inscription on Bitcoin';
        iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock');
        iframe.setAttribute('allow', 'autoplay; fullscreen');
        iframe.setAttribute('referrerpolicy', 'no-referrer');
        iframe.setAttribute('scrolling', 'no');
        if (coarse) frame.classList.add('shielded');   // on touch screens the page keeps scrolling until "tap to interact"
        size();
        iframe.addEventListener('load', function () {
            if (!iframe) return;
            setTimeout(function () {
                if (!iframe) return;
                frame.classList.add('live-on');
                if (poster && poster.pause) poster.pause();
                watchFps();
            }, 450);
            // many works size their canvas once at start (often to a fixed size times the screen density) and only
            // follow their window on a resize: nudge it, so they settle at the smaller size drawn here
            [700, 3000].forEach(function (ms) { setTimeout(nudge, ms); });
        });
        iframe.src = SRC;
        frame.appendChild(iframe);
        go.hidden = true; tag.hidden = false; stop.hidden = false; touch.hidden = !coarse;
    }
    function unload() {
        cancelAnimationFrame(watch); watch = 0;
        if (iframe) { iframe.src = 'about:blank'; iframe.remove(); iframe = null; }
        frame.classList.remove('live-on', 'shielded');
        if (poster && poster.play && poster.tagName === 'VIDEO') { var p = poster.play(); if (p && p.catch) p.catch(function () {}); }
        go.hidden = false; tag.hidden = true; stop.hidden = true; touch.hidden = true;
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
    // by itself where it is cheap enough: once the page has settled
    if (auto) {
        wanted = true;
        var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 900); };
        idle(function () { if (wanted && visible && !document.hidden) start(); }, { timeout: 2500 });
    }
})();
