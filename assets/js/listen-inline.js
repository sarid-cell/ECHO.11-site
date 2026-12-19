/* ECHO.11 inline "Listen" player for the band pages.

   This file is NOT loaded with the page. A few lines of inline script on
   each page wait for the first press of a .ilisten-btn, unlock audio
   inside that click (an AudioContext, or an <audio> element for the
   sleep file), park the handle on window.__ilq, and only then fetch this
   script. Nothing downloads and nothing plays before that press.

   Markup (one block per page, more are fine):
     <div class="ilisten" data-id="10hz" data-hz="10" data-l="200" data-r="210" data-min="11">  live binaural
     <div class="ilisten" data-id="sleep" data-src="/assets/audio/sleep-30.m4a" data-min="30">     pre-rendered file
       <button class="ilisten-btn" aria-pressed="false">…</button>
       … .ilisten-time  .ilisten-state  .ilisten-bar > span
     </div>

   Same tones as the full session pages (session.js): 200 Hz left and
   200 + beat Hz right, sine, level 0.2, 1.5 s fade in, 0.9 s fade out.

   Analytics match session.js (parameters from EchoTrack in site-header.js):
   frequency_start once the sound really plays, frequency_progress at 25, 50,
   75 and 90% of real listening time, frequency_stop when a started listen is
   paused or cut off (never at a natural end), frequency_complete once at the
   end, and frequency_error when the sound fails before it ever started. */
(function () {
'use strict';
if (window.EchoListen) return;

var HE = (document.documentElement.lang || '').indexOf('he') === 0;
var T = HE ? {
    play: function (b) { return 'הפעלת ' + b.name + ' בעמוד הזה'; },
    pause: function (b) { return 'השהיית ' + b.name; },
    loading: 'טוענים את הצליל…',
    active: 'מתנגן',
    paused: 'מושהה',
    done: 'הסשן הסתיים',
    blocked: 'הדפדפן לא התחיל את הצליל. לוחצים שוב.',
    error: 'הצליל לא נטען. אפשר לנסות שוב, או לפתוח את עמוד הסשן המלא.'
} : {
    play: function (b) { return 'Play ' + b.name + ' on this page'; },
    pause: function (b) { return 'Pause ' + b.name; },
    loading: 'Loading the sound…',
    active: 'Playing',
    paused: 'Paused',
    done: 'Session complete',
    blocked: 'The browser didn’t start the sound. Press play again.',
    error: 'The sound did not load. Try again, or open the full session page.'
};

var LEVEL = 0.2, FADE_IN = 1.5, FADE_OUT = 0.9;
var PROGRESS_PCT = [25, 50, 75, 90];
var players = [];
// where on the site this row sits, for player_location
var LOCATION = /^\/(he\/)?(index\.html)?$/.test(location.pathname) ? 'homepage' : 'article';

function ev(name, params) {
    if (typeof gtag === 'function') gtag('event', name, params || {});
}
function fmt(s) {
    s = Math.max(0, Math.ceil(s));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
}

function Player(box) {
    this.box = box;
    this.btn = box.querySelector('.ilisten-btn');
    this.timeEl = box.querySelector('.ilisten-time');
    this.stateEl = box.querySelector('.ilisten-state');
    this.barEl = box.querySelector('.ilisten-bar span');
    this.id = box.getAttribute('data-id') || 'session';
    this.src = box.getAttribute('data-src') || '';
    this.hz = parseFloat(box.getAttribute('data-hz')) || 0;
    this.left = parseFloat(box.getAttribute('data-l')) || 200;
    this.right = parseFloat(box.getAttribute('data-r')) || (this.left + this.hz);
    this.total = (parseFloat(box.getAttribute('data-min')) || 11) * 60;
    this.name = box.getAttribute('data-name') || (this.hz ? this.hz + ' Hz' : this.id);
    this.playing = false;
    this.started = false;   // sound really began in this listening session (frequency_start sent)
    this.awaiting = false;  // Play pressed, start not confirmed yet
    this.fired = [];        // progress milestones already sent
    this.ran = false;       // the audio context has run at least once
    this.played = 0;      // seconds already played before the current segment
    this.segStart = 0;    // clock value when the current segment started
    this.tick = null;
    this.ctx = null; this.gains = null; this.oscs = null;
    this.audio = null;
    var self = this;
    // how this player shows in the capsule (see EchoAudio in site-header.js)
    // the capsule shows a short session name, not the sentence-style data-name
    var SHORT = { '10hz': '10 Hz \u00b7 Calm', '40hz': '40 Hz \u00b7 Focus', 'sleep': 'Sleep',
        '10hz-he': '10 \u05d4\u05e8\u05e5 \u00b7 \u05e8\u05d5\u05d2\u05e2', '40hz-he': '40 \u05d4\u05e8\u05e5 \u00b7 \u05e8\u05d9\u05db\u05d5\u05d6', 'sleep-he': '\u05e9\u05d9\u05e0\u05d4' };
    this.hub = {
        name: SHORT[this.id] || this.name,
        isPlaying: function () { return self.playing; },
        remaining: function () { return self.total - self.elapsed(); },
        pause: function (reason) { self.pause(reason || 'pause'); },
        resume: function () { if (!self.playing) self.play(); }
    };
    this.btn.addEventListener('click', function () { self.toggle(); });
    this.render();
}
function hub() { return window.EchoAudio || null; }

Player.prototype.info = function () {
    return { id: this.id, hz: this.hz, total: this.total, location: LOCATION };
};
Player.prototype.dims = function (extra) {
    if (window.EchoTrack) return window.EchoTrack.dims(this.info(), extra);
    var d = { hz: this.hz ? String(this.hz) : this.id, id: this.id, placement: 'inline', page: location.pathname };
    for (var k in extra) if (extra[k] !== undefined) d[k] = extra[k];
    return d;
};
Player.prototype.pct = function () { return Math.min(100, Math.floor(this.elapsed() / this.total * 100)); };
// the sound is really playing: report the start once per listening session
Player.prototype.confirm = function () {
    if (!this.awaiting || !this.playing) return;
    this.awaiting = false;
    this.started = true;
    clearTimeout(this.blockT);
    ev('frequency_start', this.dims());
    if (window.EchoTrack) window.EchoTrack.started(this.info());
};
// the sound failed or was refused before it started: not a listen
Player.prototype.fail = function (reason, type) {
    if (this.awaiting) {
        this.awaiting = false;
        ev('frequency_error', this.dims({
            stop_reason: window.EchoTrack ? window.EchoTrack.stopReason(reason) : reason,
            playback_error_type: type }));
    }
    if (this.playing) this.pause(reason, type);
};

Player.prototype.elapsed = function () {
    if (this.src) return this.audio ? this.audio.currentTime : 0;
    if (!this.playing || !this.ctx) return this.played;
    return this.played + (this.ctx.currentTime - this.segStart);
};

Player.prototype.render = function () {
    var left = this.total - this.elapsed();
    if (this.timeEl) this.timeEl.textContent = fmt(left);
    if (this.barEl) this.barEl.style.transform = 'scaleX(' + Math.min(1, this.elapsed() / this.total).toFixed(4) + ')';
    this.btn.setAttribute('aria-pressed', String(this.playing));
    this.btn.setAttribute('aria-label', this.playing ? T.pause(this) : T.play(this));
    this.box.classList.toggle('is-playing', this.playing);
};

Player.prototype.setState = function (text) {
    if (this.stateEl) this.stateEl.textContent = text ? ' · ' + text : '';
};

Player.prototype.toggle = function (handle) {
    if (this.playing) this.pause('pause'); else this.play(handle);
};

Player.prototype.play = function (handle) {
    var self = this;
    players.forEach(function (p) { if (p !== self && p.playing) p.pause('other'); });
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    if (!this.started) { this.awaiting = true; this.fired = []; }
    this.playing = true;
    if (this.src) this.playFile(handle && handle.audio);
    else this.playTones(handle && handle.ctx);
    if (!this.playing) return; // failed at once
    if (hub()) hub().claim(this.hub);
    clearInterval(this.tick);
    this.tick = setInterval(function () { self.onTick(); }, 500);
    this.render();
};

Player.prototype.playTones = function (ctx) {
    var C = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx && !ctx && !C) { this.fail('error', 'web_audio_unsupported'); this.setState(T.error); return; }
    if (!this.ctx) {
        this.ctx = ctx || new C();
        var c = this.ctx, merger = c.createChannelMerger(2), me = this;
        // the system can stop the sound (iOS screen lock, a call, Bluetooth
        // dropping): show it as paused instead of "Playing" in silence
        c.onstatechange = function () {
            if (c.state === 'running') { me.ran = true; if (me.playing) me.confirm(); return; }
            if (me.ran && me.playing && c.state !== 'closed') me.pause('interrupted');
        };
        merger.connect(c.destination);
        var gl = c.createGain(), gr = c.createGain();
        var ol = c.createOscillator(), or = c.createOscillator();
        ol.type = or.type = 'sine';
        ol.frequency.value = this.left; or.frequency.value = this.right;
        gl.gain.value = gr.gain.value = 0.0001;
        ol.connect(gl); gl.connect(merger, 0, 0);
        or.connect(gr); gr.connect(merger, 0, 1);
        ol.start(); or.start();
        this.gains = [gl, gr]; this.oscs = [ol, or];
    }
    clearTimeout(this.suspendT);
    var self = this, c2 = this.ctx;
    this.segStart = c2.currentTime; // frozen while suspended, so the timer cannot jump
    var go = function () {
        var t0 = c2.currentTime;
        self.segStart = t0;
        self.gains.forEach(function (g) {
            g.gain.cancelScheduledValues(t0);
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.exponentialRampToValueAtTime(LEVEL, t0 + FADE_IN);
        });
        self.setState(T.active);
        if (c2.state === 'running') { self.ran = true; self.confirm(); }
    };
    if (c2.state !== 'running' && c2.resume) c2.resume().then(go, go); else go();
    // a context the browser never lets run is silence, not a listen
    clearTimeout(this.blockT);
    this.blockT = setTimeout(function () {
        if (self.playing && c2.state !== 'running') { self.fail('blocked', 'audio_context_' + c2.state); self.setState(T.blocked); }
    }, 3000);
};

Player.prototype.playFile = function (audio) {
    var self = this;
    if (!this.audio) {
        this.audio = audio || new Audio(this.src);
        this.audio.preload = 'none';
        this.audio.addEventListener('waiting', function () { if (self.playing) self.setState(T.loading); });
        this.audio.addEventListener('playing', function () { if (self.playing) { self.confirm(); self.setState(T.active); } });
        // the press that loaded this script may have started the file already,
        // before these listeners existed: the first moving second confirms it
        this.audio.addEventListener('timeupdate', function () { if (self.playing && self.audio.currentTime > 0) self.confirm(); });
        this.audio.addEventListener('ended', function () { self.finish(); });
        this.audio.addEventListener('pause', function () {
            if (self.playing && !self.audio.ended) self.pause('interrupted');
        });
        this.audio.addEventListener('error', function () {
            var code = self.audio.error && self.audio.error.code;
            var type = ({ 1: 'aborted', 2: 'network', 3: 'decode', 4: 'source_not_supported' })[code] || 'unknown';
            if (self.playing) self.fail('error', type);
            self.setState(T.error);
        });
    }
    this.setState(T.loading);
    if (this.audio.error) this.audio.load();
    if (this.audio.paused) {
        var p = this.audio.play();
        if (p && p.catch) p.catch(function (err) {
            if (!self.playing) return; // our own pause interrupted it
            var blocked = err && err.name === 'NotAllowedError';
            self.fail(blocked ? 'blocked' : 'error', blocked ? 'not_allowed' : 'play_rejected');
            self.setState(blocked ? T.blocked : T.error);
        });
    } else {
        this.setState(T.active);
        if (this.audio.currentTime > 0) this.confirm();
    }
};

Player.prototype.pause = function (reason, errorType) {
    if (!this.playing) return;
    this.played = this.elapsed();
    this.playing = false;
    clearInterval(this.tick);
    clearTimeout(this.blockT);
    if (this.src) {
        if (this.audio && !this.audio.paused) this.audio.pause();
    } else if (this.ctx) {
        var c = this.ctx, t0 = c.currentTime;
        this.gains.forEach(function (g) {
            g.gain.cancelScheduledValues(t0);
            g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), t0);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + FADE_OUT);
        });
        // suspend after the fade so a paused tab costs no CPU
        var self = this;
        this.suspendT = setTimeout(function () { if (!self.playing && c.state === 'running' && c.suspend) c.suspend(); }, FADE_OUT * 1000 + 100);
    }
    if (reason !== 'error' && reason !== 'blocked') this.setState(T.paused);
    // a natural end is a completion, not a stop; a listen that never started is no stop either
    if (reason !== 'complete' && this.started) {
        ev('frequency_stop', this.dims({
            stop_reason: window.EchoTrack ? window.EchoTrack.stopReason(reason) : reason,
            playback_error_type: errorType,
            listened_seconds: Math.round(this.played),
            progress_percent: this.pct(),
            seconds_played: Math.round(this.played),
            reason: reason,
            transport_type: 'beacon'
        }));
    }
    this.render();
    if (hub()) hub().update();
};

Player.prototype.onTick = function () {
    var t = this.elapsed();
    if (this.started) {
        for (var i = 0; i < PROGRESS_PCT.length; i++) {
            var p = PROGRESS_PCT[i];
            if (t >= this.total * p / 100 && this.fired.indexOf(p) === -1) {
                this.fired.push(p);
                ev('frequency_progress', this.dims({ progress_percent: p, listened_seconds: Math.round(t) }));
            }
        }
    }
    if (t >= this.total) { this.finish(); return; }
    this.render();
};

Player.prototype.finish = function () {
    // 'ended' and the timer can both arrive here: complete once per listening session
    if (!this.started) return;
    var listened = Math.round(this.elapsed());
    if (this.playing) this.pause('complete');
    this.started = false; this.awaiting = false; this.fired = [];
    this.played = 0;
    if (this.audio) { try { this.audio.currentTime = 0; } catch (e) {} }
    this.setState(T.done);
    ev('frequency_complete', this.dims({ listened_seconds: listened, progress_percent: 100 }));
    this.render();
    if (hub()) hub().release(this.hub);
};

var boxes = document.querySelectorAll('.ilisten');
for (var i = 0; i < boxes.length; i++) players.push(new Player(boxes[i]));

window.addEventListener('pagehide', function () {
    players.forEach(function (p) { if (p.playing) p.pause('pagehide'); });
});
// back on the page: a browser can stop the sound while the page is hidden
// without an event; a silent block is shown as paused, never as playing
function reconcile() {
    if (document.visibilityState === 'hidden') return;
    players.forEach(function (p) {
        if (!p.playing) return;
        var silent = p.src ? (p.audio && p.audio.paused && !p.audio.ended)
                           : (p.ctx && p.ran && p.ctx.state !== 'running');
        if (silent) p.pause('interrupted');
    });
}
document.addEventListener('visibilitychange', reconcile);
window.addEventListener('pageshow', reconcile);
window.addEventListener('focus', reconcile);

window.EchoListen = { players: players };

// the press that loaded this script: start that block with the audio it unlocked
var q = window.__ilq;
window.__ilq = null;
if (q && q.box) {
    q.box.classList.remove('is-loading');
    for (var j = 0; j < players.length; j++) {
        if (players[j].box === q.box) { players[j].play(q); break; }
    }
}
})();
