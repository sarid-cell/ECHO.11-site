/* ECHO.11 frequency session engine — shared by every frequency page.
   Each page declares one config object before this script loads:

   window.ECHO_SESSION = {
     id: "10hz",                     // short slug for storage/analytics keys
     label: "The 11-Minute Reset",   // session name (Media Session title)
     band: "Alpha",                  // brainwave band name
     beatHz: 10,                     // perceived beat frequency
     leftHz: 200,                    // left-ear carrier tone (Hz)
     rightHz: 210,                   // right-ear carrier tone (Hz)
     durationMin: 11,                // session length in minutes
     loop: false,                    // initial state of the Loop toggle
     ogImage: "assets/images/10hz-og.jpg", // Media Session artwork (optional)
     strings: { ... }                // UI copy overrides (optional, see STRINGS)
   };

   A pre-rendered session sets `audioSrc` instead of the carrier tones:
   it plays through an <audio> element, which keeps going with the
   screen locked (a live Web Audio graph is suspended there), and the
   timer follows the file's own clock. `headphones: false` skips the
   headphone check, and `beatHz: null` marks a session with no beat.
   Analytics milestones are 25/50/75/90% of real listening time (see FUNNEL).

   Everything else (aria labels, timer, analytics dimensions) is derived.
   `strings` exists so a translated page can run this same engine rather
   than fork it; anything it leaves out falls back to the English below. */
(function () {
'use strict';
var cfg = Object.assign({
    id: 'session',
    label: 'ECHO.11 Session',
    band: '',
    beatHz: 10,
    leftHz: 200,
    rightHz: 210,
    durationMin: 11,
    loop: false,
    ogImage: '',
    audioSrc: '',
    headphones: true
}, window.ECHO_SESSION || {});
var FILE_MODE = !!cfg.audioSrc;
// analytics dimension: the beat frequency, or the session id when there is none
var HZ_DIM = cfg.beatHz != null ? String(cfg.beatHz) : cfg.id;

var HE = (document.documentElement.lang || '').indexOf('he') === 0;
var STRINGS = Object.assign({
    play:       'Play the '  + cfg.beatHz + 'Hz session',
    pause:      'Pause the ' + cfg.beatHz + 'Hz session',
    active:     'Session active',
    paused:     'Paused — press play to continue',
    complete:   'Session complete.',
    loading:    HE ? 'טוענים את הצליל…' : 'Loading the sound…',
    error:      HE ? 'הצליל לא נטען. כדאי לבדוק את החיבור וללחוץ שוב על נגן.' : 'The sound didn’t load. Check your connection and press play again.',
    blocked:    HE ? 'הדפדפן לא התחיל את הצליל. לוחצים שוב על נגן.' : 'The browser didn’t start the sound. Press play again.',
    cycles:     function (n) { return n + ' continuous cycles'; },
    sessionsToday: function (n) { return n + ' sessions today'; }
}, cfg.strings || {});
cfg.playLabel  = STRINGS.play;
cfg.pauseLabel = STRINGS.pause;

// Menu
const hamburger = document.getElementById('hamburger');
const sideMenu  = document.getElementById('sideMenu');
const menuOverlay = document.getElementById('menuOverlay');
function toggleMenu() {
    const isOpen = sideMenu.classList.contains('active');
    hamburger.classList.toggle('active');
    sideMenu.classList.toggle('active');
    menuOverlay.classList.toggle('active');
    hamburger.setAttribute('aria-expanded', !isOpen);
    sideMenu.setAttribute('aria-hidden', isOpen);
    if (isOpen) { sideMenu.setAttribute('inert', ''); } else { sideMenu.removeAttribute('inert'); }
    document.body.style.overflow = isOpen ? '' : 'hidden';
}
hamburger.addEventListener('click', toggleMenu);
menuOverlay.addEventListener('click', toggleMenu);
document.querySelectorAll('.menu-link').forEach(l => l.addEventListener('click', () => {
    if (sideMenu.classList.contains('active')) toggleMenu();
}));
document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && sideMenu.classList.contains('active')) toggleMenu();
});

// Clock — only on pages that still render one in the header
const clockEl = document.getElementById('clock');
if (clockEl) {
    const updateClock = () => {
        const now = new Date();
        clockEl.textContent = [now.getHours(),now.getMinutes(),now.getSeconds()]
            .map(n=>String(n).padStart(2,'0')).join(':');
    };
    setInterval(updateClock, 1000); updateClock();
}

// Cursor
const dot = document.querySelector('.cursor-dot');
if (dot && window.innerWidth > 768) {
    document.addEventListener('mousemove', e => {
        dot.style.left = e.clientX+'px'; dot.style.top = e.clientY+'px';
    });
    document.querySelectorAll('a,button').forEach(el => {
        el.addEventListener('mouseenter', ()=>dot.classList.add('hover'));
        el.addEventListener('mouseleave', ()=>dot.classList.remove('hover'));
    });
}

// Reveal
const obs = new IntersectionObserver(entries => {
    entries.forEach(e => { if(e.isIntersecting) e.target.classList.add('visible'); });
}, { threshold: 0.1 });
document.querySelectorAll('.reveal').forEach(el => obs.observe(el));
window.addEventListener('load', () => {
    document.querySelectorAll('.reveal').forEach(el => {
        if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('visible');
    });
});

// Fallback so off-screen sections aren't left at opacity:0 for crawlers/non-scrolling renders
// Off-screen sections switch on instantly (nobody is looking at them, and a
// half-faded block reads as low contrast to crawlers and audit tools); one
// already in view keeps its fade.
setTimeout(() => document.querySelectorAll('.reveal:not(.visible)').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.bottom > 0 && r.top < window.innerHeight) { el.classList.add('visible'); return; }
    el.style.transition = 'none';
    el.classList.add('visible');
    void el.offsetWidth; // apply now, then hand the transition back
    el.style.transition = '';
}), 2500);

// ── BINAURAL AUDIO ENGINE ──
let audioCtx, oscL, oscR, gainL, gainR, analyser, isPlaying = false;
const FADE_IN = 1.5, FADE_OUT = 0.9, LEVEL = 0.2;

// ── PRE-RENDERED AUDIO (file mode) ──
// Fades and the breathing swell are baked into the file, so pause and
// resume just stop and continue the element where it was.
let mediaEl = null;
function getMedia() {
    if (!mediaEl) {
        mediaEl = new Audio(cfg.audioSrc);
        mediaEl.preload = 'none';
        mediaEl.addEventListener('ended', () => { if (isPlaying) endSession(); });
        // the system paused the file (a call, headphones unplugged, another
        // app took the audio): show it as paused instead of "active" in silence.
        // A natural end also fires 'pause' first; 'ended' handles that one.
        mediaEl.addEventListener('pause', () => {
            if (isPlaying && !mediaEl.ended) pauseSession('interrupted');
        });
        // the file streams on demand: say so while it buffers, and say
        // plainly if it fails, instead of "active" over silence
        mediaEl.addEventListener('waiting', () => { if (isPlaying) setState(STRINGS.loading); });
        // 'playing' is the moment sound really starts: that is what counts as a start
        mediaEl.addEventListener('playing', () => { if (isPlaying) { confirmStart(); setState(STRINGS.active); } });
        mediaEl.addEventListener('error', () => {
            const code = mediaEl.error && mediaEl.error.code;
            const type = ({ 1: 'aborted', 2: 'network', 3: 'decode', 4: 'source_not_supported' })[code] || 'unknown';
            if (isPlaying) failPlayback('error', type);
            setState(STRINGS.error);
        });
    }
    return mediaEl;
}
function mediaSeconds() { return mediaEl ? Math.floor(mediaEl.currentTime) : 0; }

function startAudio() {
    // iOS Safari mutes Web Audio while the ring/silent switch is on;
    // the 'playback' session plays through it, like a music app does.
    // Feature-detected: older browsers simply skip it.
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    if (FILE_MODE) {
        const el = getMedia();
        if (el.error) el.load(); // retry a file that failed to load earlier
        // line the breathing halo up with the swell in the file (10 s cycle)
        document.documentElement.style.setProperty('--breath-delay', -(el.currentTime % 10) + 's');
        const p = el.play();
        // a rejected play() is a failed start, not a pause: say why, count it as an error
        if (p && p.catch) p.catch((err) => {
            if (!isPlaying) return; // our own pause interrupted it (AbortError)
            const blocked = err && err.name === 'NotAllowedError';
            failPlayback(blocked ? 'blocked' : 'error', blocked ? 'not_allowed' : 'play_rejected');
            setState(blocked ? STRINGS.blocked : STRINGS.error);
        });
        return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { failPlayback('error', 'web_audio_unsupported'); setState(STRINGS.error); return; }
    audioCtx = new AC();
    // The browser can suspend the graph mid-session (iOS screen lock, a call,
    // Bluetooth headphones dropping). Without this the timer kept counting in
    // silence; now the session pauses and one tap on Play continues it.
    const ctx = audioCtx;
    let ctxRan = ctx.state === 'running';
    ctx.onstatechange = () => {
        if (ctx.state === 'running') { ctxRan = ctx.echoRan = true; if (isPlaying && ctx === audioCtx) confirmStart(); return; }
        if (ctxRan && isPlaying && ctx === audioCtx && ctx.state !== 'closed') pauseSession('interrupted');
    };
    if (ctx.state === 'running') ctx.echoRan = true;
    if (ctx.state === 'running') setTimeout(() => { if (isPlaying && ctx === audioCtx) confirmStart(); }, 0);
    else {
        if (ctx.resume) ctx.resume().catch(() => {});
        // a context that never starts (blocked by the browser) is silence:
        // stop the "active" display instead of counting a listen
        setTimeout(() => {
            if (isPlaying && ctx === audioCtx && !ctxRan && ctx.state !== 'running') {
                failPlayback('blocked', 'audio_context_' + ctx.state);
                setState(STRINGS.blocked);
            }
        }, 3000);
    }
    const merger = audioCtx.createChannelMerger(2);
    merger.connect(audioCtx.destination);
    const t0 = audioCtx.currentTime;

    oscL = audioCtx.createOscillator(); oscL.type = 'sine';
    oscL.frequency.value = cfg.leftHz;
    gainL = audioCtx.createGain();
    gainL.gain.setValueAtTime(0.0001, t0);
    gainL.gain.exponentialRampToValueAtTime(LEVEL, t0 + FADE_IN);
    oscL.connect(gainL); gainL.connect(merger, 0, 0);

    oscR = audioCtx.createOscillator(); oscR.type = 'sine';
    oscR.frequency.value = cfg.rightHz; // left + beat Hz
    gainR = audioCtx.createGain();
    gainR.gain.setValueAtTime(0.0001, t0);
    gainR.gain.exponentialRampToValueAtTime(LEVEL, t0 + FADE_IN);
    oscR.connect(gainR); gainR.connect(merger, 0, 1);

    // analysis tap: both ears mixed to mono — the summed wave
    // physically contains the 10Hz beat the brain perceives
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    gainL.connect(analyser); gainR.connect(analyser);

    oscL.start(); oscR.start();
    startWave();
}

function stopAudio() {
    if (FILE_MODE) { if (mediaEl) mediaEl.pause(); return; }
    // fade out, then release — no hard click
    const ctx = audioCtx, l = oscL, r = oscR, gl = gainL, gr = gainR;
    oscL = oscR = audioCtx = gainL = gainR = analyser = null;
    stopWave();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    [gl, gr].forEach(g => {
        g.gain.cancelScheduledValues(t0);
        g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + FADE_OUT);
    });
    setTimeout(() => {
        try { l.stop(); r.stop(); ctx.close(); } catch (e) {}
    }, FADE_OUT * 1000 + 100);
}

// ── LIVE WAVEFORM ──
// Two thin rings around the timer, displaced by the real audio
// signal. The rAF loop only runs while a session plays; on pause
// the last frame freezes and the canvas fades out via CSS.
const waveCanvas = document.getElementById('waveCanvas');
const waveCtx = waveCanvas.getContext('2d');
const reducedMotionQ = window.matchMedia('(prefers-reduced-motion: reduce)');
let waveRaf = null, waveSamples = null, waveRot = 0;
const WAVE_POINTS = 180;

function startWave() {
    if (reducedMotionQ.matches || waveRaf !== null) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    waveCanvas.width  = waveCanvas.offsetWidth  * dpr;
    waveCanvas.height = waveCanvas.offsetHeight * dpr;
    waveSamples = new Float32Array(2048);
    waveRaf = requestAnimationFrame(drawWave);
}

function stopWave() {
    if (waveRaf !== null) { cancelAnimationFrame(waveRaf); waveRaf = null; }
}

function drawWave() {
    waveRaf = null;
    if (!analyser) return;
    analyser.getFloatTimeDomainData(waveSamples);

    const w = waveCanvas.width, h = waveCanvas.height;
    const cx = w / 2, cy = h / 2;
    // sit just outside the 200px timer ring (r=90 of 200 ≈ 0.45)
    const baseR = Math.min(w, h) * 0.36;
    const amp   = Math.min(w, h) * 0.055;
    const accent = getComputedStyle(waveCanvas).color;

    waveCtx.clearRect(0, 0, w, h);
    waveCtx.lineWidth = Math.min(window.devicePixelRatio || 1, 2);
    waveCtx.strokeStyle = accent;

    // two layers, counter-rotating slowly, for gentle depth
    for (let layer = 0; layer < 2; layer++) {
        const dir = layer === 0 ? 1 : -1;
        waveCtx.globalAlpha = layer === 0 ? 0.4 : 0.18;
        waveCtx.beginPath();
        for (let i = 0; i <= WAVE_POINTS; i++) {
            const frac  = (i % WAVE_POINTS) / WAVE_POINTS;
            const angle = frac * Math.PI * 2 + waveRot * dir;
            const s = waveSamples[Math.floor(frac * waveSamples.length)];
            const r = baseR + layer * amp * 0.5 + s * amp * 2;
            const x = cx + Math.cos(angle) * r;
            const y = cy + Math.sin(angle) * r;
            i === 0 ? waveCtx.moveTo(x, y) : waveCtx.lineTo(x, y);
        }
        waveCtx.closePath();
        waveCtx.stroke();
    }
    waveCtx.globalAlpha = 1;
    waveRot += 0.0007;
    waveRaf = requestAnimationFrame(drawWave);
}

// a live switch to reduced motion stops the loop mid-session
if (reducedMotionQ.addEventListener) {
    reducedMotionQ.addEventListener('change', () => {
        if (reducedMotionQ.matches) stopWave();
        else if (isPlaying) startWave();
    });
}

// ── TIMER ──
const TOTAL = cfg.durationMin * 60;
const CIRC  = 2 * Math.PI * 90; // r=90
let remaining = TOTAL, timerInt = null;
// live sessions time themselves on the AudioContext clock, which only
// advances while sound is actually rendered
let segStart = 0, segPlayed = 0, segRemaining = TOTAL;
function clockNow() { return audioCtx ? audioCtx.currentTime : performance.now() / 1000; }
const ring = document.getElementById('timerRing');
ring.style.strokeDasharray = CIRC;
ring.style.strokeDashoffset = 0;

function fmt(s) { return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`; }
function updateRing() { ring.style.strokeDashoffset = CIRC * (1 - (TOTAL-remaining)/TOTAL); }

const playBtn  = document.getElementById('playBtn');
const timerWrap = document.querySelector('.timer-wrap');
const iconPlay = document.getElementById('iconPlay');
const iconPause= document.getElementById('iconPause');
const stateEl  = document.getElementById('stateText');
const timerEl  = document.getElementById('timerDisplay');

// state text swaps with a soft cross-fade instead of snapping
function setState(text) {
    stateEl.style.opacity = '0';
    setTimeout(() => {
        stateEl.textContent = text;
        stateEl.style.opacity = '1';
    }, 500);
}

// focus mode: the page recedes while the session plays
function enterFocus() { document.body.classList.add('session-active'); }
function exitFocus()  { document.body.classList.remove('session-active'); }

// A listening session runs from the first press until it completes (or the
// page closes). sessionStarted: sound really began (frequency_start was sent).
// awaitingStart: Play was pressed and the start isn't confirmed yet.
let sessionStarted = false, awaitingStart = false, completeSent = false;

// ── FUNNEL EVENTS ──
// The player is the whole product, so the drop-off points are worth
// measuring: how many see the headphone gate, how many pass it, how
// far into the session people actually get, and where they leave.
// Progress is real listening time (the audio clock, or the file's own
// position), so paused time and a throttled background timer never count.
const PROGRESS_PCT = [25, 50, 75, 90];
let playedSeconds = 0;     // seconds of real playback this session
let progressFired = [];    // percent milestones already reported
let stopReported = false;  // one stop per interruption, reset on resume

function ev(name, params) {
    if (typeof gtag === 'function') gtag('event', name, params || {});
}
function pct() { return Math.min(100, Math.floor(playedSeconds / TOTAL * 100)); }
function evDims(extra) {
    // the same parameters as the inline players (listen-inline.js), so one report covers both
    const o = { id: cfg.id, hz: cfg.beatHz, total: TOTAL, location: 'session_page' };
    if (window.EchoTrack) return window.EchoTrack.dims(o, extra);
    return Object.assign({ hz: HZ_DIM, id: cfg.id, placement: 'session', page: location.pathname }, extra || {});
}
function confirmStart() {
    if (!awaitingStart) return;
    awaitingStart = false; sessionStarted = true;
    increment();
    ev('frequency_start', evDims());
    if (window.EchoTrack) window.EchoTrack.started({ id: cfg.id, hz: cfg.beatHz, total: TOTAL, location: 'session_page' });
}
function reportProgress() {
    if (!sessionStarted) return;
    PROGRESS_PCT.forEach(function (p) {
        if (playedSeconds >= TOTAL * p / 100 && progressFired.indexOf(p) === -1) {
            progressFired.push(p);
            ev('frequency_progress', evDims({ progress_percent: p, listened_seconds: playedSeconds }));
        }
    });
}
// Internal reasons: 'pause' (the listener paused), 'other' / 'other_tab'
// (another sound started), 'interrupted' (the system stopped the audio),
// 'error' (the sound failed), 'blocked' (the browser refused to start it),
// 'pagehide' (navigating away or closing). EchoTrack maps them to stop_reason.
// A natural end is never a stop: it sends frequency_complete instead.
// Switching tabs is not a stop either: the sound keeps playing.
// Beacon transport so the request survives the page going away.
function reportStop(reason, errorType) {
    if (stopReported || !sessionStarted) return;
    stopReported = true;
    ev('frequency_stop', evDims({
        stop_reason: window.EchoTrack ? window.EchoTrack.stopReason(reason) : reason,
        playback_error_type: errorType,
        listened_seconds: playedSeconds,
        progress_percent: pct(),
        seconds_played: playedSeconds,
        reason: reason,
        transport_type: 'beacon'
    }));
}
// the sound failed or was refused. Before a confirmed start it is not a
// listen at all, so it is reported as frequency_error, never as a start or stop.
function failPlayback(reason, errorType) {
    if (awaitingStart) {
        ev('frequency_error', evDims({
            stop_reason: window.EchoTrack ? window.EchoTrack.stopReason(reason) : reason,
            playback_error_type: errorType
        }));
        awaitingStart = false;
    }
    if (isPlaying) pauseSession(reason, errorType);
}

window.addEventListener('pagehide', () => {
    if (isPlaying) reportStop('pagehide');
});

// ── LOOP ──
// With Loop on, the countdown restarts seamlessly at 0 — the audio
// graph never stops, so there is no gap or click — and the Session
// Complete modal waits until the user presses Stop (the play button).
let loopOn = false, completedCycles = 0, pendingComplete = false;
const loopToggle = document.getElementById('loopToggle');
function setLoop(on) {
    loopOn = on;
    if (loopToggle) loopToggle.setAttribute('aria-pressed', String(on));
}
if (loopToggle) {
    loopToggle.addEventListener('click', () => setLoop(!loopOn));
}
setLoop(!!cfg.loop);

// how this session shows in the capsule (see EchoAudio in site-header.js)
const hubOwner = {
    name: cfg.label,
    isPlaying: () => isPlaying,
    remaining: () => remaining,
    pause: (reason) => { if (!isPlaying) return; if (pendingComplete) endSession(); else pauseSession(reason || 'pause'); },
    resume: () => { if (!isPlaying) beginSession(); }
};
function endSession() {
    clearInterval(timerInt); stopAudio();
    if (mediaEl) mediaEl.currentTime = 0;
    isPlaying = false;
    const wasStarted = sessionStarted;
    sessionStarted = false; awaitingStart = false;
    // natural end: the finishing cycle isn't yet in completedCycles.
    // loop Stop: it is, and the in-progress partial cycle doesn't count.
    const cycles = pendingComplete ? completedCycles : completedCycles + 1;
    completedCycles = 0; pendingComplete = false;
    exitFocus();
    iconPlay.style.display = 'block'; iconPause.style.display = 'none';
    playBtn.classList.remove('playing'); timerWrap.classList.remove('playing');
    playBtn.setAttribute('aria-label', cfg.playLabel);
    setState(STRINGS.complete);
    remaining = TOTAL; timerEl.textContent = fmt(TOTAL); updateRing();
    if (wasStarted && !completeSent) {
        completeSent = true;
        ev('frequency_complete', evDims({ listened_seconds: playedSeconds, progress_percent: 100, duration: TOTAL * cycles }));
    }
    const sessionsRow = document.querySelector('.sessions-row');
    const metaParts = [];
    if (cycles > 1) metaParts.push(STRINGS.cycles(cycles));
    if (!sessionsRow.hidden) metaParts.push(STRINGS.sessionsToday(document.getElementById('sessionsNum').textContent));
    document.getElementById('completeMeta').textContent = metaParts.join(' · ');
    openModal(completeModal);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'none';
    if (window.EchoAudio) window.EchoAudio.release(hubOwner);
}

function beginSession() {
    if (!sessionStarted) {
        // a fresh listening session, not a resume: counters start over, and the
        // start is reported once the sound is confirmed (confirmStart)
        playedSeconds = 0; progressFired = []; completeSent = false;
        awaitingStart = true;
    }
    stopReported = false;
    isPlaying = true;
    startAudio();
    if (!isPlaying) return; // failed at once (no Web Audio)
    timerInt = setInterval(() => {
        let el = 0;
        if (FILE_MODE) {
            // follow the file's clock: intervals are throttled while the
            // screen is off, and the countdown catches up on return
            playedSeconds = mediaSeconds();
            remaining = Math.max(0, TOTAL - playedSeconds);
        } else {
            // follow the audio clock, not the tick count: a throttled or
            // frozen timer catches up instead of drifting from what was heard
            el = Math.floor(clockNow() - segStart);
            playedSeconds = segPlayed + el;
            remaining = segRemaining - el;
        }
        reportProgress();
        if (remaining <= 0 && loopOn) {
            // seamless restart: audio keeps running, only the
            // countdown resets; the complete modal waits for Stop
            do { completedCycles++; remaining += TOTAL; } while (remaining <= 0);
            pendingComplete = true;
            if (!FILE_MODE) segRemaining = remaining + el;
        }
        timerEl.textContent = fmt(Math.max(0, remaining));
        updateRing();
        if (remaining <= 0) endSession();
    }, 1000);
    if (window.EchoAudio) window.EchoAudio.claim(hubOwner);
    iconPlay.style.display = 'none'; iconPause.style.display = 'block';
    playBtn.classList.add('playing'); timerWrap.classList.add('playing');
    playBtn.setAttribute('aria-label', cfg.pauseLabel);
    enterFocus();
    setState(FILE_MODE && mediaEl && mediaEl.readyState < 3 ? STRINGS.loading : STRINGS.active);
    // where this stretch of listening starts on the audio clock
    segStart = clockNow(); segPlayed = playedSeconds; segRemaining = remaining;
    if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: cfg.label,
            artist: 'ECHO.11',
            album: cfg.beatHz != null ? cfg.beatHz + 'Hz · ' + cfg.band : cfg.band,
            artwork: cfg.ogImage ? [{ src: cfg.ogImage, sizes: '1200x800', type: 'image/jpeg' }] : []
        });
        navigator.mediaSession.playbackState = 'playing';
    }
}

function pauseSession(reason, errorType) {
    clearInterval(timerInt);
    isPlaying = false;
    stopAudio();
    reportStop(reason || 'pause', errorType);
    exitFocus();
    iconPlay.style.display = 'block'; iconPause.style.display = 'none';
    playBtn.classList.remove('playing'); timerWrap.classList.remove('playing');
    playBtn.setAttribute('aria-label', cfg.playLabel);
    setState(STRINGS.paused);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
    if (window.EchoAudio) window.EchoAudio.update();
}

// Back on the page (screen unlocked, back from another tab or app, back/forward
// cache): a browser can stop the sound while the page is hidden without telling
// it. Check what is really playing, and show a silent session as paused.
function reconcilePlayback() {
    if (!isPlaying || document.visibilityState === 'hidden') return;
    const silent = FILE_MODE
        ? !!(mediaEl && mediaEl.paused && !mediaEl.ended)
        : !!(audioCtx && audioCtx.echoRan && audioCtx.state !== 'running');
    if (silent) pauseSession('interrupted');
}
document.addEventListener('visibilitychange', reconcilePlayback);
window.addEventListener('pageshow', reconcilePlayback);
window.addEventListener('focus', reconcilePlayback);

playBtn.addEventListener('click', () => {
    if (!isPlaying) {
        if (!cfg.headphones || hasAck()) {
            beginSession();
        } else {
            ev('gate_shown', evDims());
            openModal(headphoneModal);
        }
    } else if (pendingComplete) {
        // a looped session has already run at least one full cycle:
        // this press is the Stop the complete modal was waiting for
        endSession();
    } else {
        pauseSession();
    }
});

// Media Session — surfaces play/pause on the lock screen,
// notification shade, and Bluetooth headphone buttons, and helps
// supporting browsers keep the session alive while the tab isn't
// in the foreground (answers "can't do anything else while it
// plays" — this is what a real music/podcast app does too).
if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('play', () => {
        if (!isPlaying && (!cfg.headphones || hasAck())) beginSession();
    });
    navigator.mediaSession.setActionHandler('pause', () => {
        if (!isPlaying) return;
        if (pendingComplete) endSession(); else pauseSession();
    });
}

// Play button — glass porthole tilt + light sheen. Desktop
// fine-pointer only; touch gets the CSS idle drift instead
// (mirrors the book cover's 3D tilt on book.html).
(function () {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches &&
        matchMedia('(hover: hover) and (pointer: fine)').matches) {
        const MAX_DEG = 10;
        let raf = null, tx = 0, ty = 0, cx = 0, cy = 0;

        function frame() {
            cx += (tx - cx) * 0.16;
            cy += (ty - cy) * 0.16;
            playBtn.style.transform = 'rotateX(' + cy.toFixed(3) + 'deg) rotateY(' + cx.toFixed(3) + 'deg)';
            raf = (Math.abs(tx - cx) > 0.01 || Math.abs(ty - cy) > 0.01)
                ? requestAnimationFrame(frame) : null;
        }

        playBtn.addEventListener('pointermove', (e) => {
            const r = playBtn.getBoundingClientRect();
            const px = (e.clientX - r.left) / r.width;
            const py = (e.clientY - r.top) / r.height;
            tx = (px - 0.5) * MAX_DEG * 2;
            ty = -(py - 0.5) * MAX_DEG * 2;
            playBtn.classList.add('tracking');
            playBtn.style.setProperty('--shx', (px * 100).toFixed(1) + '%');
            playBtn.style.setProperty('--shy', (py * 100).toFixed(1) + '%');
            playBtn.style.setProperty('--sheen', 0.55);
            if (raf === null) raf = requestAnimationFrame(frame);
        });

        playBtn.addEventListener('pointerleave', () => {
            if (raf !== null) { cancelAnimationFrame(raf); raf = null; }
            tx = ty = cx = cy = 0;
            playBtn.classList.remove('tracking');
            playBtn.style.transform = '';
            playBtn.style.setProperty('--sheen', 0);
        });
    }
})();

// ── MODALS ──
const headphoneModal = document.getElementById('headphoneModal');
const completeModal  = document.getElementById('completeModal');
let lastFocusedEl = null;

function getFocusable(modal) {
    return Array.from(modal.querySelectorAll('button, a[href]')).filter(el => el.offsetParent !== null);
}
function openModal(modal) {
    lastFocusedEl = document.activeElement;
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
    const focusable = getFocusable(modal);
    if (focusable[0]) focusable[0].focus();
}
function closeModal(modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
    if (lastFocusedEl) lastFocusedEl.focus();
}

// the headphone note is shown once per tab; with storage blocked (strict
// privacy settings) it is remembered for this page only, and Play still works
let ackHere = false;
function hasAck() { if (ackHere) return true; try { return !!sessionStorage.getItem('echo11_headphone_ack'); } catch (e) { return false; } }
function saveAck() { ackHere = true; try { sessionStorage.setItem('echo11_headphone_ack', '1'); } catch (e) {} }

// single tap: the gate acknowledges and starts the session in one press
// (a session without the headphone check has no gate in its markup)
const headphoneConfirm = document.getElementById('headphoneConfirm');
if (headphoneConfirm) headphoneConfirm.addEventListener('click', () => {
    saveAck();
    ev('gate_confirmed', evDims());
    closeModal(headphoneModal);
    beginSession();
});
// optional second way through the gate: no headphones, play anyway.
// The modal already says the beat needs stereo; this just never blocks anyone.
const headphoneSkip = document.getElementById('headphoneSkip');
if (headphoneSkip) headphoneSkip.addEventListener('click', () => {
    saveAck();
    ev('gate_skipped', evDims());
    closeModal(headphoneModal);
    beginSession();
});
document.getElementById('completeClose').addEventListener('click', () => closeModal(completeModal));
const modals = [headphoneModal, completeModal].filter(Boolean);
modals.forEach(m => {
    m.addEventListener('click', e => { if (e.target === m) closeModal(m); });
});
document.addEventListener('keydown', e => {
    const activeModal = modals.find(m => m.classList.contains('active'));
    if (!activeModal) return;
    if (e.key === 'Escape') { closeModal(activeModal); return; }
    if (e.key !== 'Tab') return;
    const focusable = getFocusable(activeModal);
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

// ── SESSIONS COUNTER ──
const TODAY = new Date().toISOString().split('T')[0];

function readFreq() { try { return JSON.parse(localStorage.getItem('echo11_freq') || '{}') || {}; } catch (e) { return {}; } }
function localCount() {
    return readFreq()[TODAY] || 0;
}
function localIncrement() {
    const d = readFreq();
    d[TODAY] = (d[TODAY]||0) + 1;
    try { localStorage.setItem('echo11_freq', JSON.stringify(d)); } catch (e) {}
    return d[TODAY];
}

// counter retired: the Supabase project behind it no longer exists, so the
// sessions row stays hidden (renderCount(0) keeps it hidden)
async function getCount() { return 0; }

// zero (or a failed fetch) reads as "nobody is here" — the row starts
// hidden in the markup and only appears once a real count exists,
// so a dash is never rendered
function renderCount(n) {
    const row = document.querySelector('.sessions-row');
    if (n > 0) {
        document.getElementById('sessionsNum').textContent = n;
        row.hidden = false;
    } else {
        row.hidden = true;
    }
}

async function increment() { /* counter retired: the Supabase project no longer exists */ }

getCount().then(renderCount);
})();
