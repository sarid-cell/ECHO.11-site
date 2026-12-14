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
   200 + beat Hz right, sine, level 0.2, 1.5 s fade in, 0.9 s fade out. */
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
    error: 'הצליל לא נטען. אפשר לנסות שוב, או לפתוח את עמוד הסשן המלא.'
} : {
    play: function (b) { return 'Play ' + b.name + ' on this page'; },
    pause: function (b) { return 'Pause ' + b.name; },
    loading: 'Loading the sound…',
    active: 'Playing',
    paused: 'Paused',
    done: 'Session complete',
    error: 'The sound did not load. Try again, or open the full session page.'
};

var LEVEL = 0.2, FADE_IN = 1.5, FADE_OUT = 0.9;
var players = [];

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
    this.started = false;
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

Player.prototype.dims = function (extra) {
    var d = { hz: this.hz ? String(this.hz) : this.id, id: this.id, placement: 'inline', page: location.pathname };
    for (var k in extra) d[k] = extra[k];
    return d;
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
    if (this.src) this.playFile(handle && handle.audio);
    else this.playTones(handle && handle.ctx);
    this.playing = true;
    if (hub()) hub().claim(this.hub);
    if (!this.started) { this.started = true; ev('frequency_start', this.dims()); }
    clearInterval(this.tick);
    this.tick = setInterval(function () { self.onTick(); }, 500);
    this.render();
};

Player.prototype.playTones = function (ctx) {
    var C = window.AudioContext || window.webkitAudioContext;
    if (!this.ctx) {
        this.ctx = ctx || new C();
        var c = this.ctx, merger = c.createChannelMerger(2);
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
    };
    if (c2.state === 'suspended' && c2.resume) c2.resume().then(go, go); else go();
};

Player.prototype.playFile = function (audio) {
    var self = this;
    if (!this.audio) {
        this.audio = audio || new Audio(this.src);
        this.audio.preload = 'none';
        this.audio.addEventListener('waiting', function () { if (self.playing) self.setState(T.loading); });
        this.audio.addEventListener('playing', function () { if (self.playing) self.setState(T.active); });
        this.audio.addEventListener('ended', function () { self.finish(); });
        this.audio.addEventListener('pause', function () {
            if (self.playing && !self.audio.ended) self.pause('interrupted');
        });
        this.audio.addEventListener('error', function () {
            if (self.playing) self.pause('error');
            self.setState(T.error);
        });
    }
    this.setState(T.loading);
    if (this.audio.error) this.audio.load();
    if (this.audio.paused) {
        var p = this.audio.play();
        if (p && p.catch) p.catch(function () { if (self.playing) self.pause('blocked'); });
    } else {
        this.setState(T.active);
    }
};

Player.prototype.pause = function (reason) {
    if (!this.playing) return;
    this.played = this.elapsed();
    this.playing = false;
    clearInterval(this.tick);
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
    if (reason !== 'error') this.setState(T.paused);
    ev('frequency_stop', this.dims({ seconds_played: Math.round(this.played), reason: reason, transport_type: 'beacon' }));
    this.render();
    if (hub()) hub().update();
};

Player.prototype.onTick = function () {
    if (this.elapsed() >= this.total) { this.finish(); return; }
    this.render();
};

Player.prototype.finish = function () {
    if (this.playing) this.pause('complete');
    this.played = 0;
    if (this.audio) { try { this.audio.currentTime = 0; } catch (e) {} }
    this.setState(T.done);
    ev('frequency_complete', this.dims());
    this.render();
    if (hub()) hub().release(this.hub);
};

var boxes = document.querySelectorAll('.ilisten');
for (var i = 0; i < boxes.length; i++) players.push(new Player(boxes[i]));

window.addEventListener('pagehide', function () {
    players.forEach(function (p) { if (p.playing) p.pause('pagehide'); });
});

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
