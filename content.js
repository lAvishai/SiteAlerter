/**
 * content.js
 * - Watches URL changes (including SPA navigation) and shows a floating panel
 *   when the URL contains any saved keyword.
 * - Reads rules from chrome.storage.sync under key "rules".
 *   Each rule: { keyword: string, color: string, name: string }
 */

(() => {
  const PANEL_ID = "___kwp_panel";
  const TEXT_ID = "___kwp_text";
  const CLOSE_ID = "___kwp_close";

  let rules = [];
  let lastUrl = location.href;

  // Create panel once
  function ensurePanel() {
    if (document.getElementById(PANEL_ID)) return;
    const panel = document.createElement("div");
    panel.id = PANEL_ID;

    const text = document.createElement("span");
    text.id = TEXT_ID;

    const closeBtn = document.createElement("button");
    closeBtn.id = CLOSE_ID;
    closeBtn.innerHTML = "×";
    closeBtn.addEventListener("click", () => setPanelVisible(false));

    panel.appendChild(text);
    panel.appendChild(closeBtn);
    document.documentElement.appendChild(panel);
  }

  function setPanelVisible(visible) {
    const panel = document.getElementById(PANEL_ID);
    if (!panel) return;
    if (visible) panel.classList.add("kwp-visible");
    else panel.classList.remove("kwp-visible");
  }

  function updatePanel(name, color) {
    ensurePanel();
    const panel = document.getElementById(PANEL_ID);
    const text = document.getElementById(TEXT_ID);
    text.textContent = name || "";
    panel.style.background = color || "#222";
    // Decide text color based on bg luminance for readability
    try {
      const c = (color || "#222").replace("#","");
      const r = parseInt(c.substring(0,2),16) || 34;
      const g = parseInt(c.substring(2,4),16) || 34;
      const b = parseInt(c.substring(4,6),16) || 34;
      const luminance = (0.299*r + 0.587*g + 0.114*b)/255;
      panel.style.color = luminance > 0.6 ? "#000" : "#fff";
    } catch(e) {
      panel.style.color = "#fff";
    }
  }

  function findFirstMatch(url) {
    if (!rules || !rules.length) return null;
    const lowerUrl = (url || "").toLowerCase();
    for (const r of rules) {
      if (!r || !r.keyword) continue;

      const kws = String(r.keyword || "")
        .split(",")
        .map(k => k.trim().toLowerCase())
        .filter(Boolean);

      for (const kw of kws) {
        if (lowerUrl.includes(kw)) {
          return r;
        }
      }
    }
    return null;
  }

  function handleUrlChange(url) {
    const match = findFirstMatch(url);
    if (match) {
      updatePanel(match.name || "Matched", match.color || "#222");
      setPanelVisible(true);
    } else {
      setPanelVisible(false);
    }
  }

  // SPA-friendly URL detection
  function hookHistory() {
    const _pushState = history.pushState;
    const _replaceState = history.replaceState;
    history.pushState = function () {
      const ret = _pushState.apply(this, arguments);
      window.dispatchEvent(new Event("kwp-url-change"));
      return ret;
    };
    history.replaceState = function () {
      const ret = _replaceState.apply(this, arguments);
      window.dispatchEvent(new Event("kwp-url-change"));
      return ret;
    };
    window.addEventListener("popstate", () => window.dispatchEvent(new Event("kwp-url-change")));
    window.addEventListener("hashchange", () => window.dispatchEvent(new Event("kwp-url-change")));
  }

  function startPolling() {
    setInterval(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        window.dispatchEvent(new Event("kwp-url-change"));
      }
    }, 500);
  }

  function applyPositionToPanel(position) {
    const panel = document.getElementById(PANEL_ID);
    if (!panel) return;

    const vert = (position && position.vert) ? position.vert : 'top';
    const horz = (position && position.horz) ? position.horz : 'center';

    // Reset all positioning properties
    panel.style.top = null;
    panel.style.bottom = null;
    panel.style.left = null;
    panel.style.right = null;
    panel.style.transform = null;

    // Set vertical position
    if (vert === 'top') {
      panel.style.top = '16px';
    } else {
      panel.style.bottom = '16px';
    }

    // Set horizontal position
    if (horz === 'left') {
      panel.style.left = '16px';
    } else if (horz === 'right') {
      panel.style.right = '16px';
    } else {
      // For center, calculate position after panel is rendered
      requestAnimationFrame(() => {
        const width = panel.offsetWidth;
        panel.style.left = `calc(50% - ${width/2}px)`;
      });
    }
  }

  function loadRulesFromStorage() {
    chrome.storage.sync.get({ rules: [], position: { vert: 'top', horz: 'center' } }, ({ rules: saved, position }) => {
      rules = Array.isArray(saved) ? saved : [];
      applyPositionToPanel(position);
      handleUrlChange(location.href);
    });
  }

  function listenStorageChanges() {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "sync") {
        if (changes.rules) {
          rules = Array.isArray(changes.rules.newValue) ? changes.rules.newValue : [];
          handleUrlChange(location.href);
        }
        if (changes.position) {
          const pos = changes.position.newValue || { vert: 'top', horz: 'center' };
          applyPositionToPanel(pos);
          handleUrlChange(location.href);
        }
      }
    });
  }

  function init() {
    ensurePanel();
    hookHistory();
    startPolling();
    loadRulesFromStorage();
    listenStorageChanges();
    window.addEventListener("kwp-url-change", () => {
      handleUrlChange(location.href);
    });
  }

  // Kick off
  init();
})();
