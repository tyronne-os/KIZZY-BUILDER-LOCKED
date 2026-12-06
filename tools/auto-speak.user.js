// ==UserScript==
// @name         Kizzy Auto-Speak
// @namespace    kizzy-autospeak
// @version      1.1
// @description  Auto-clicks the Read Aloud button the moment Claude posts a new response
// @match        https://claude.ai/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  // How long after the last DOM change before we consider a message "done" (ms)
  const SETTLE_MS = 1200;
  // Don't re-fire if we already clicked for this message
  let lastClickedNode = null;
  let settleTimer = null;

  function findSpeakButton(root) {
    // Claude's TTS button: aria-label contains "read" or "speak" or has a speaker SVG
    const candidates = root.querySelectorAll(
      'button[aria-label], button[title]'
    );
    for (const btn of candidates) {
      const label = (btn.getAttribute('aria-label') || btn.getAttribute('title') || '').toLowerCase();
      if (label.includes('read aloud') || label.includes('speak') || label.includes('listen') || label.includes('audio')) {
        return btn;
      }
    }
    // Fallback: look for a button that is a sibling of the last assistant message
    return null;
  }

  function getLastAssistantMessage() {
    // Claude wraps assistant turns in a data-is-streaming / role attribute
    const turns = document.querySelectorAll(
      '[data-testid="assistant-message"], .assistant-message, [class*="AssistantMessage"], [class*="claude-message"]'
    );
    if (turns.length === 0) return null;
    return turns[turns.length - 1];
  }

  function tryClick() {
    const msg = getLastAssistantMessage();
    if (!msg || msg === lastClickedNode) return;

    // Look inside the message container first, then walk up to the turn wrapper
    let searchRoot = msg;
    for (let i = 0; i < 4; i++) {
      const btn = findSpeakButton(searchRoot);
      if (btn) {
        btn.click();
        lastClickedNode = msg;
        console.log('[Kizzy Auto-Speak] clicked speak button');
        return;
      }
      searchRoot = searchRoot.parentElement;
      if (!searchRoot) break;
    }

    // Broader fallback: grab the last speak/read button on the page
    const all = [...document.querySelectorAll('button[aria-label], button[title]')].filter(b => {
      const label = (b.getAttribute('aria-label') || b.getAttribute('title') || '').toLowerCase();
      return label.includes('read aloud') || label.includes('speak') || label.includes('listen');
    });
    if (all.length > 0) {
      all[all.length - 1].click();
      lastClickedNode = msg;
      console.log('[Kizzy Auto-Speak] clicked speak button (fallback)');
    }
  }

  // Watch for DOM mutations; fire tryClick after the response settles
  const observer = new MutationObserver(() => {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(tryClick, SETTLE_MS);
  });

  observer.observe(document.body, { childList: true, subtree: true });

  console.log('[Kizzy Auto-Speak] active on', location.hostname);
})();
