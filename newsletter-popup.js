// ============================================================
// Offset Travel – pop-up εγγραφής στο newsletter (μόνο για την αρχική σελίδα)
// Προσθέστε στο index.html, ακριβώς πριν το κλείσιμο του body, μια γραμμή script με src="newsletter-popup.js" και defer.
// ============================================================
(function () {
  "use strict";

  var CONFIG = {
    // URL της υπηρεσίας που θα λαμβάνει τις εγγραφές (Formspree, Brevo, MailerLite, Mailchimp κ.ά.).
    // Όσο είναι κενό, η φόρμα ΔΕΝ αποθηκεύει emails και εμφανίζει μήνυμα δοκιμαστικής λειτουργίας.
    endpoint: "",
    storageKey: "offset_newsletter_v1",
    snoozeDays: 30,        // μετά από «Όχι, ευχαριστώ»/κλείσιμο δεν ξαναεμφανίζεται για τόσες ημέρες
    delayMs: 4000,         // εμφάνιση μετά από 4 δευτερόλεπτα...
    scrollTrigger: 0.4,    // ...ή όταν ο επισκέπτης κατεβεί στο 40% της σελίδας
    exitIntent: true,      // ...ή (μόνο σε υπολογιστή) όταν πάει να φύγει από τη σελίδα
    privacyUrl: "privacy.html",
    cookieBannerSelectors: ["#cookie-banner", ".cookie-banner", "#cookie-consent", ".cookie-consent", "#cookieConsent"]
  };

  var memoryState = null;
  var shown = false;
  var timers = [];

  // ---------------- αποθήκευση κατάστασης (localStorage με ασφαλή εναλλακτική) ----------------
  function readState() {
    try {
      var raw = window.localStorage.getItem(CONFIG.storageKey);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return memoryState; }
  }
  function writeState(status) {
    var s = { status: status, ts: Date.now() };
    memoryState = s;
    try { window.localStorage.setItem(CONFIG.storageKey, JSON.stringify(s)); } catch (e) { /* ιδιωτική περιήγηση */ }
  }
  function clearState() {
    memoryState = null;
    try { window.localStorage.removeItem(CONFIG.storageKey); window.sessionStorage.removeItem(CONFIG.storageKey); } catch (e) {}
  }
  function shownThisSession() {
    try { return window.sessionStorage.getItem(CONFIG.storageKey) === "1"; } catch (e) { return false; }
  }
  function markShownThisSession() {
    try { window.sessionStorage.setItem(CONFIG.storageKey, "1"); } catch (e) {}
  }

  function shouldShow() {
    var params = new URLSearchParams(window.location.search);
    var p = params.get("popup");
    if (p === "reset") { clearState(); return false; }   // για δοκιμές: ?popup=reset
    if (p === "1") return true;                           // για δοκιμές: ?popup=1 (εμφάνιση πάντα)
    var s = readState();
    if (s && s.status === "subscribed") return false;
    if (s && s.status === "dismissed" && Date.now() - s.ts < CONFIG.snoozeDays * 86400000) return false;
    if (shownThisSession()) return false;
    return true;
  }

  // ---------------- στυλ ----------------
  function injectStyles() {
    if (document.getElementById("ofp-styles")) return;
    var css = [
      ".ofp-overlay{position:fixed;inset:0;background:rgba(15,24,43,.0);-webkit-backdrop-filter:blur(0);backdrop-filter:blur(0);display:flex;align-items:center;justify-content:center;padding:16px;z-index:10000;opacity:0;transition:opacity .6s cubic-bezier(.22,.61,.36,1),background-color .6s ease,backdrop-filter .6s ease,-webkit-backdrop-filter .6s ease}",
      ".ofp-overlay.ofp-in{opacity:1;background:rgba(15,24,43,.58);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}",
      ".ofp-modal{position:relative;background:#fff;border-radius:12px;max-width:460px;width:100%;max-height:92vh;overflow:auto;padding:34px 30px 26px;box-shadow:0 24px 60px rgba(0,0,0,.35);font-family:'Inter',sans-serif;color:#1c2321;outline:none;opacity:0;transform:translateY(32px) scale(.96);transition:opacity .5s ease .1s,transform .75s cubic-bezier(.16,1,.3,1) .1s;will-change:transform,opacity}",
      ".ofp-overlay.ofp-in .ofp-modal{opacity:1;transform:none}",
      ".ofp-badge,.ofp-title,.ofp-text,.ofp-form{opacity:0;transform:translateY(10px);transition:opacity .55s ease,transform .7s cubic-bezier(.16,1,.3,1)}",
      ".ofp-overlay.ofp-in .ofp-badge,.ofp-overlay.ofp-in .ofp-title,.ofp-overlay.ofp-in .ofp-text,.ofp-overlay.ofp-in .ofp-form{opacity:1;transform:none}",
      ".ofp-overlay.ofp-in .ofp-badge{transition-delay:.3s}.ofp-overlay.ofp-in .ofp-title{transition-delay:.38s}.ofp-overlay.ofp-in .ofp-text{transition-delay:.46s}.ofp-overlay.ofp-in .ofp-form{transition-delay:.54s}",
      ".ofp-overlay.ofp-out{opacity:0;background:rgba(15,24,43,0);-webkit-backdrop-filter:blur(0);backdrop-filter:blur(0);transition-duration:.35s}",
      ".ofp-overlay.ofp-out .ofp-modal{opacity:0;transform:translateY(14px) scale(.985);transition:opacity .28s ease,transform .35s ease;transition-delay:0s}",
      ".ofp-close{position:absolute;top:10px;right:12px;width:36px;height:36px;border:0;background:transparent;font-size:26px;line-height:1;color:#6b7280;cursor:pointer;border-radius:50%}",
      ".ofp-close:hover,.ofp-close:focus-visible{background:#f3f4f6;color:#1b2a4a;outline:none}",
      ".ofp-badge{display:inline-block;background:var(--accent,#c48b5f);color:#fff;font-size:.72rem;font-weight:600;letter-spacing:.06em;padding:4px 10px;border-radius:12px;margin-bottom:12px}",
      ".ofp-title{font-family:var(--font-heading,'Playfair Display',serif);color:var(--primary,#1b2a4a);font-size:1.55rem;line-height:1.25;margin:0 0 10px}",
      ".ofp-text{font-size:.95rem;line-height:1.55;color:#4b5563;margin:0 0 18px}",
      ".ofp-field{margin-bottom:12px}",
      ".ofp-field label{display:block;font-size:.82rem;font-weight:600;margin-bottom:5px;color:#1b2a4a}",
      ".ofp-field input[type=email],.ofp-field input[type=text]{width:100%;padding:12px;border:1px solid #e2dfd7;border-radius:6px;font-size:.95rem;box-sizing:border-box}",
      ".ofp-field input:focus{outline:none;border-color:var(--accent,#c48b5f)}",
      ".ofp-check{display:flex;gap:10px;align-items:flex-start;font-size:.8rem;line-height:1.45;color:#4b5563;margin:4px 0 16px}",
      ".ofp-check input{width:auto!important;padding:0!important;margin:3px 0 0!important;flex:0 0 auto}",
      ".ofp-check a{color:var(--primary,#1b2a4a);text-decoration:underline}",
      ".ofp-submit{width:100%;padding:13px;border:0;border-radius:6px;background:var(--primary,#1b2a4a);color:#fff;font-weight:600;font-size:1rem;cursor:pointer}",
      ".ofp-submit:hover{filter:brightness(1.12)}",
      ".ofp-submit[disabled]{opacity:.6;cursor:default}",
      ".ofp-later{display:block;margin:12px auto 0;border:0;background:none;color:#6b7280;font-size:.85rem;text-decoration:underline;cursor:pointer}",
      ".ofp-msg{margin-top:12px;font-size:.88rem;font-weight:500;min-height:1.2em}",
      "@media (prefers-reduced-motion:reduce){.ofp-overlay,.ofp-modal,.ofp-badge,.ofp-title,.ofp-text,.ofp-form{transition:none!important;transform:none!important}}"
    ].join("\n");
    var st = document.createElement("style");
    st.id = "ofp-styles";
    st.textContent = css;
    document.head.appendChild(st);
  }

  // ---------------- δημιουργία παραθύρου ----------------
  var overlay, modal, lastFocus;

  function build() {
    injectStyles();
    overlay = document.createElement("div");
    overlay.className = "ofp-overlay";
    overlay.innerHTML =
      '<div class="ofp-modal" role="dialog" aria-modal="true" aria-labelledby="ofp-title" aria-describedby="ofp-text">' +
        '<button type="button" class="ofp-close" aria-label="Κλείσιμο">&times;</button>' +
        '<span class="ofp-badge">EARLY BIRD</span>' +
        '<h2 class="ofp-title" id="ofp-title">Μην χάσετε την επόμενη προσφορά</h2>' +
        '<p class="ofp-text" id="ofp-text">Εγγραφείτε στο newsletter της Offset Travel και λάβετε πρώτοι early bird προσφορές, νέους προορισμούς και ταξιδιωτικές ιδέες. Χωρίς spam — μπορείτε να διαγραφείτε όποτε θέλετε.</p>' +
        '<form class="ofp-form" novalidate>' +
          '<div class="ofp-field"><label for="ofp-name">Όνομα (προαιρετικό)</label><input type="text" id="ofp-name" name="name" autocomplete="given-name"></div>' +
          '<div class="ofp-field"><label for="ofp-email">Email *</label><input type="email" id="ofp-email" name="email" autocomplete="email" required placeholder="maria@example.com"></div>' +
          '<label class="ofp-check"><input type="checkbox" id="ofp-consent" name="consent"><span id="ofp-consent-text">Συμφωνώ να λαμβάνω ενημερωτικά email και προσφορές από την Offset Travel. Μπορώ να ανακαλέσω τη συγκατάθεσή μου οποιαδήποτε στιγμή. Δείτε την <a href="' + CONFIG.privacyUrl + '" target="_blank" rel="noopener">Πολιτική Απορρήτου</a>.</span></label>' +
          '<button type="submit" class="ofp-submit">Εγγραφή</button>' +
          '<button type="button" class="ofp-later">Όχι, ευχαριστώ</button>' +
          '<div class="ofp-msg" role="status" aria-live="polite"></div>' +
        '</form>' +
      '</div>';
    document.body.appendChild(overlay);
    modal = overlay.querySelector(".ofp-modal");

    overlay.addEventListener("click", function (e) { if (e.target === overlay) dismiss(); });
    overlay.querySelector(".ofp-close").addEventListener("click", dismiss);
    overlay.querySelector(".ofp-later").addEventListener("click", dismiss);
    overlay.querySelector(".ofp-form").addEventListener("submit", onSubmit);
    document.addEventListener("keydown", onKey, true);
  }

  function focusables() {
    return Array.prototype.slice.call(modal.querySelectorAll("a[href],button:not([disabled]),input:not([disabled])"));
  }
  function onKey(e) {
    if (!overlay) return;
    if (e.key === "Escape") { dismiss(); return; }
    if (e.key !== "Tab") return;
    var f = focusables();
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function open() {
    if (shown) return;
    shown = true;
    markShownThisSession();
    lastFocus = document.activeElement;
    build();
    lockScroll();
    void overlay.offsetWidth;   // αναγκάζει αρχικό σχεδιασμό ώστε το animation να παίζει πάντα
    requestAnimationFrame(function () { if (overlay) overlay.classList.add("ofp-in"); });
    // Εστίαση στο παράθυρο (όχι στο email), ώστε να μην ανοίγει απότομα το πληκτρολόγιο στο κινητό
    modal.setAttribute("tabindex", "-1");
    try { modal.focus({ preventScroll: true }); } catch (e) {}
  }

  var prevBodyOverflow = "", prevBodyPad = "";
  function lockScroll() {
    var gap = window.innerWidth - document.documentElement.clientWidth;
    prevBodyOverflow = document.body.style.overflow; prevBodyPad = document.body.style.paddingRight;
    document.body.style.overflow = "hidden";
    if (gap > 0) document.body.style.paddingRight = gap + "px";   // χωρίς «πήδημα» της σελίδας όταν εξαφανίζεται η μπάρα κύλισης
  }
  function unlockScroll() {
    document.body.style.overflow = prevBodyOverflow; document.body.style.paddingRight = prevBodyPad;
  }

  function close() {
    if (!overlay) return;
    var o = overlay;
    overlay = null; modal = null;
    document.removeEventListener("keydown", onKey, true);
    o.classList.remove("ofp-in");
    o.classList.add("ofp-out");
    unlockScroll();
    setTimeout(function () {
      if (o.parentNode) o.parentNode.removeChild(o);
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
    }, 380);
  }

  function dismiss() {
    var s = readState();
    if (!(s && s.status === "subscribed")) writeState("dismissed");
    close();
  }

  // ---------------- υποβολή ----------------
  function onSubmit(e) {
    e.preventDefault();
    var msg = overlay.querySelector(".ofp-msg");
    var email = document.getElementById("ofp-email").value.trim();
    var name = document.getElementById("ofp-name").value.trim();
    var consent = document.getElementById("ofp-consent").checked;
    var btn = overlay.querySelector(".ofp-submit");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.style.color = "#c62828"; msg.textContent = "Συμπληρώστε ένα έγκυρο email."; return; }
    if (!consent) { msg.style.color = "#c62828"; msg.textContent = "Για να εγγραφείτε πρέπει να συμφωνήσετε με τη λήψη ενημερωτικών email."; return; }

    if (!CONFIG.endpoint) {
      msg.style.color = "#b45309";
      msg.textContent = "Δοκιμαστική λειτουργία: δεν έχει οριστεί endpoint στο newsletter-popup.js — το email δεν αποθηκεύτηκε.";
      if (window.console) console.warn("newsletter-popup: CONFIG.endpoint is empty – nothing was sent.");
      return;
    }

    btn.disabled = true; msg.style.color = "#374151"; msg.textContent = "Αποστολή...";
    var consentText = document.getElementById("ofp-consent-text").textContent;
    fetch(CONFIG.endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ email: email, name: name, consent: true, consent_text: consentText, source: "popup-homepage", page: window.location.href, timestamp: new Date().toISOString() })
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      writeState("subscribed");
      msg.style.color = "#16a34a";
      msg.textContent = "Ευχαριστούμε! Θα λάβετε σύντομα email για επιβεβαίωση της εγγραφής.";
      setTimeout(close, 3500);
    }).catch(function () {
      btn.disabled = false; msg.style.color = "#c62828";
      msg.textContent = "Δεν ήταν δυνατή η εγγραφή. Δοκιμάστε ξανά σε λίγο.";
    });
  }

  // ---------------- πότε εμφανίζεται ----------------
  function bannerVisible() {
    for (var i = 0; i < CONFIG.cookieBannerSelectors.length; i++) {
      var el = document.querySelector(CONFIG.cookieBannerSelectors[i]);
      if (el && el.offsetParent !== null) return true;
    }
    return false;
  }
  function userIsTyping() {
    var a = document.activeElement;
    return a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT");
  }

  // Εμφανίζει το παράθυρο αν δεν υπάρχει banner cookies ανοιχτό και ο επισκέπτης δεν γράφει σε φόρμα
  function tryOpen(attempt) {
    attempt = attempt || 0;
    if (shown) return;
    if ((bannerVisible() || userIsTyping()) && attempt < 90) {
      timers.push(setTimeout(function () { tryOpen(attempt + 1); }, 1000));
      return;
    }
    stopTriggers();
    open();
  }

  function stopTriggers() {
    timers.forEach(clearTimeout); timers = []; clearTimeout(scrollTimer);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("mouseout", onExit);
  }
  var scrollTimer;
  function onScroll() {
    var doc = document.documentElement;
    var scrolled = (window.pageYOffset || doc.scrollTop) / Math.max(1, (doc.scrollHeight - window.innerHeight));
    if (scrolled >= CONFIG.scrollTrigger) {            // εμφάνιση όταν σταματήσει η κύλιση, όχι ενώ κυλά
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(tryOpen, 700);
    }
  }
  function onExit(e) {
    if (!e.relatedTarget && e.clientY <= 0) tryOpen();
  }

  function init() {
    if (!shouldShow()) return;
    var forced = new URLSearchParams(window.location.search).get("popup") === "1";
    timers.push(setTimeout(tryOpen, forced ? 1000 : CONFIG.delayMs));   // με ?popup=1 εμφανίζεται μετά από 1 δευτερόλεπτο, για δοκιμή
    window.addEventListener("scroll", onScroll, { passive: true });
    var desktop = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (CONFIG.exitIntent && desktop) document.addEventListener("mouseout", onExit);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
