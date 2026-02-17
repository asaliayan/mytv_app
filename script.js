/**
 * myTV — script.js
 * Vanilla JS, no frameworks, no global pollution
 */

(function () {
  "use strict";

  /* ── Channel data ───────────────────────── */

  // Default fallback channels (used if parsing local channel file fails)
  let CHANNELS = [
    { name: "Sky Sport", src: "//streamcrichd.com/update/skys2.php" },
    { name: "PTV", src: "//streamcrichd.com/update/ptv.php" },
    { name: "Star Sport", src: "//streamcrichd.com/update/star.php" },
    {
      name: "Willow Cricket HD",
      src: "//streamcrichd.com/update/willowcricket.php",
    },
    {
      name: "SuperSports Cricket",
      src: "//streamcrichd.com/update/sscricket.php",
    },
    {
      name: "Willow Cricket Extra",
      src: "//streamcrichd.com/update/willowextra.php",
    },
  ];

  const CHANNEL_LIST_FILE = "channel list.txt";

  function parseChannelsFromText(text) {
    const list = [];

    // Try to match a pattern of: optional title line(s) followed by an <iframe ...> block
    const regex =
      /([\s\S]*?)<iframe[^>]*src=["']([^"']+)["'][^>]*>\s*<\/iframe>/gi;
    let match;

    // First attempt: capture preceding text as name + iframe src
    while ((match = regex.exec(text)) !== null) {
      const before = match[1] || "";
      const src = match[2] || "";

      // Extract last non-empty line from the 'before' chunk as the channel name
      const lines = before
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const name = lines.length ? lines[lines.length - 1] : src;

      list.push({ name: name, src: src });
    }

    // If nothing matched, fallback to extracting iframe src attributes only
    if (!list.length) {
      const doc = document.createElement("div");
      doc.innerHTML = text;
      const iframes = doc.querySelectorAll("iframe");
      iframes.forEach(function (f, i) {
        const src = f.getAttribute("src") || "";
        const name = f.getAttribute("title") || "Channel " + (i + 1);
        list.push({ name: name, src: src });
      });
    }

    return list;
  }

  function loadChannelsFromFile() {
    return fetch(encodeURI(CHANNEL_LIST_FILE))
      .then(function (res) {
        if (!res.ok) throw new Error("Failed to fetch channel list");
        return res.text();
      })
      .then(function (text) {
        const parsed = parseChannelsFromText(text);
        if (parsed.length) {
          CHANNELS = parsed;
        }
      })
      .catch(function () {
        // Ignore fetch/parse errors and keep default CHANNELS
      });
  }

  /* ── DOM references ─────────────────────── */

  const playerShell = document.getElementById("playerShell");
  const placeholder = document.getElementById("playerPlaceholder");
  const spinnerWrap = document.getElementById("spinnerWrap");
  const channelList = document.getElementById("channelList");
  const nowPlaying = document.getElementById("nowPlaying");
  const fullscreenBtn = document.getElementById("fullscreenBtn");
  const iframeBlocker = document.getElementById("iframeBlocker");
  const interactionToggle = document.getElementById("interactionToggle");

  /* ── State ──────────────────────────────── */

  let activeIndex = -1;
  let interactionEnabled = false; // when true, clicks reach iframe

  /* ── Build channel list ─────────────────── */

  function buildChannelList() {
    const fragment = document.createDocumentFragment();

    CHANNELS.forEach(function (channel, index) {
      const li = document.createElement("li");
      li.className = "channel-item";
      li.setAttribute("role", "listitem");

      const btn = document.createElement("button");
      btn.className = "channel-btn";
      btn.setAttribute("type", "button");
      btn.dataset.index = index;
      btn.setAttribute("aria-label", "Watch " + channel.name);

      btn.innerHTML =
        '<span class="channel-dot" aria-hidden="true"></span>' +
        '<span class="channel-name">' +
        escapeHtml(channel.name) +
        "</span>" +
        '<span class="channel-live" aria-hidden="true">LIVE</span>';

      li.appendChild(btn);
      fragment.appendChild(li);
    });

    channelList.appendChild(fragment);
  }

  /* ── Load a channel ─────────────────────── */

  function loadChannel(index) {
    if (index === activeIndex) return;

    const channel = CHANNELS[index];
    if (!channel) return;

    activeIndex = index;

    // Update active state on buttons
    updateActiveButton(index);

    // Show spinner, hide placeholder
    placeholder.classList.add("hidden");
    showSpinner(true);

    // Destroy existing iframe
    destroyIframe();

    // Build new iframe
    const iframe = document.createElement("iframe");
    iframe.src = channel.src;
    iframe.loading = "lazy";
    iframe.setAttribute("allowfullscreen", "");
    iframe.setAttribute("allow", "fullscreen; encrypted-media");
    iframe.setAttribute("scrolling", "no");
    iframe.setAttribute("frameborder", "0");
    iframe.setAttribute("aria-label", "Live stream: " + channel.name);

    iframe.addEventListener("load", function () {
      showSpinner(false);
    });

    playerShell.appendChild(iframe);

    // Update now playing label
    nowPlaying.textContent = channel.name;
  }

  /* ── Destroy iframe ─────────────────────── */

  function destroyIframe() {
    const existing = playerShell.querySelector("iframe");
    if (existing) {
      // Blank src first to stop any active stream
      existing.src = "about:blank";
      existing.remove();
    }
  }

  /* ── Spinner helper ─────────────────────── */

  function showSpinner(visible) {
    if (visible) {
      spinnerWrap.classList.add("visible");
    } else {
      spinnerWrap.classList.remove("visible");
    }
  }

  /* ── Active button highlight ─────────────── */

  function updateActiveButton(index) {
    const buttons = channelList.querySelectorAll(".channel-btn");
    buttons.forEach(function (btn, i) {
      btn.classList.toggle("active", i === index);
    });
  }

  /* ── Event delegation on channel list ────── */

  function onChannelClick(event) {
    const btn = event.target.closest(".channel-btn");
    if (!btn) return;

    const index = parseInt(btn.dataset.index, 10);
    if (!isNaN(index)) {
      loadChannel(index);
    }
  }

  /* ── Interaction toggle (prevent clicks reaching iframe) ───── */

  function setInteraction(enabled) {
    interactionEnabled = !!enabled;
    if (!iframeBlocker || !interactionToggle) return;

    if (interactionEnabled) {
      iframeBlocker.classList.add("hidden");
      interactionToggle.setAttribute("aria-pressed", "true");
      interactionToggle.textContent = "Disable interaction";
    } else {
      iframeBlocker.classList.remove("hidden");
      interactionToggle.setAttribute("aria-pressed", "false");
      interactionToggle.textContent = "Enable interaction";
    }
  }

  function toggleInteraction() {
    setInteraction(!interactionEnabled);
  }

  /* ── Fullscreen ──────────────────────────── */

  function toggleFullscreen() {
    const target = playerShell;

    if (!document.fullscreenElement) {
      if (target.requestFullscreen) {
        target.requestFullscreen();
      } else if (target.webkitRequestFullscreen) {
        target.webkitRequestFullscreen();
      }
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    }
  }

  /* ── HTML escape utility ─────────────────── */

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  }

  /* ── Init ────────────────────────────────── */

  function init() {
    // Try to load channels from the local `channel list.txt` file first,
    // then build the UI list. Falls back to the built-in `CHANNELS` on failure.
    loadChannelsFromFile().then(function () {
      buildChannelList();
      channelList.addEventListener("click", onChannelClick);
      fullscreenBtn.addEventListener("click", toggleFullscreen);
      // Wire up interaction toggle and default to disabled (block clicks)
      if (interactionToggle) {
        interactionToggle.addEventListener("click", toggleInteraction);
      }

      setInteraction(false);
    });
  }

  init();
})();
