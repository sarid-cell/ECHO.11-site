/* ECHO.11 — theme: Light, Dark or System (the default).
   The first paint is resolved by the inline bootstrap in each page's
   <head> (stored 'light' / 'dark', otherwise the system preference).
   This script adds the rest:
     - EchoTheme.set('light' | 'dark' | 'system'), used by the menu control
     - persistence (localStorage 'echo11_theme'; 'system' clears the choice)
     - live tracking of the system setting while the mode is System
     - the browser chrome colour (meta theme-color)
   Changing the theme only swaps CSS variables on <html>: nothing is
   re-rendered, so audio that is playing keeps playing. */
(function () {
  'use strict';

  var KEY = 'echo11_theme';
  var root = document.documentElement;
  var mq = window.matchMedia('(prefers-color-scheme: dark)');

  function mode() {
    var v = null;
    try { v = localStorage.getItem(KEY); } catch (e) {}
    return v === 'light' || v === 'dark' ? v : 'system';
  }
  function resolve(m) { return m === 'system' ? (mq.matches ? 'dark' : 'light') : m; }

  function apply(theme, fade) {
    if (fade && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.classList.add('theme-fade');
      setTimeout(function () { root.classList.remove('theme-fade'); }, 1100);
    }
    root.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = theme === 'dark' ? '#0E1013' : '#F7F7F7';
  }

  function set(m) {
    if (m !== 'light' && m !== 'dark') m = 'system';
    try {
      if (m === 'system') localStorage.removeItem(KEY); else localStorage.setItem(KEY, m);
    } catch (e) {}
    apply(resolve(m), true);
    sync();
  }

  // every control with data-theme-set reflects the current mode
  function sync() {
    var m = mode();
    var btns = document.querySelectorAll('[data-theme-set]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-theme-set') === m ? 'true' : 'false');
    }
  }

  window.EchoTheme = { set: set, mode: mode, sync: sync };

  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-theme-set]');
    if (b) set(b.getAttribute('data-theme-set'));
  });

  // legacy sun/moon button (hidden in the capsule header, kept for any
  // page layout that still shows it): flips between explicit light/dark
  var headerRight = document.querySelector('.header-right');
  if (headerRight && !headerRight.querySelector('.quiet-toggle')) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'quiet-toggle';
    btn.setAttribute('aria-label', 'Switch between light and dark theme');
    btn.innerHTML =
      '<svg class="icon-moon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' +
      '<path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z"/></svg>' +
      '<svg class="icon-sun" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' +
      '<path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z"/></svg>';
    headerRight.insertBefore(btn, headerRight.firstChild);
    btn.addEventListener('click', function () {
      set(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });
  }

  // System mode follows the OS live (e.g. sunset switch on a phone)
  function onSystem() { if (mode() === 'system') apply(resolve('system'), true); }
  if (mq.addEventListener) mq.addEventListener('change', onSystem);
  else if (mq.addListener) mq.addListener(onSystem);

  // another tab changed the setting
  window.addEventListener('storage', function (e) {
    if (e.key === KEY) { apply(resolve(mode()), false); sync(); }
  });

  apply(resolve(mode()), false);
  sync();
})();
