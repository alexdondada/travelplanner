// ============================================================
// Offset Travel – τιμές Early Bird (πραγματική προσφορά με ημερομηνία λήξης)
//
// Πώς δουλεύει:
//  • Η τιμή που είναι γραμμένη στο HTML κάθε σελίδας/κάρτας είναι η τιμή EARLY BIRD.
//  • Εδώ ορίζετε για κάθε ταξίδι την ΚΑΝΟΝΙΚΗ τιμή (regular) και την τελευταία ημέρα της προσφοράς (until).
//  • Μέχρι την ημερομηνία λήξης η σελίδα δείχνει διαγραμμένη την κανονική τιμή, την τιμή early bird και το ποσοστό έκπτωσης.
//  • ΜΕΤΑ την ημερομηνία λήξης η σελίδα δείχνει αυτόματα ΜΟΝΟ την κανονική τιμή. Δηλαδή η υψηλότερη τιμή ισχύει πραγματικά.
//
// Χρησιμοποιήστε το μόνο αν θα χρεώνετε όντως την κανονική τιμή μετά τη λήξη. Αν δεν θέλετε προσφορά για κάποιο ταξίδι,
// σβήστε τη γραμμή του ή βάλτε regular: null.
// ============================================================
(function () {
  "use strict";

  var EARLY_BIRD = {
    // κλειδί = διαδρομή της σελίδας ταξιδιού
    "trips/finland/lapland":       { regular: 2340, until: "2026-12-31" },
    "trips/newyork/nyc":           { regular: 2580, until: "2027-01-15" },
    "trips/thailand/phuket":       { regular: 1870, until: "2027-01-15" },
    "trips/brazil/rio":            { regular: 1870, until: "2027-01-31" },
    "trips/amalfi/amalfi":         { regular: 1710, until: "2027-02-15" },
    "trips/greekislands/santorini":{ regular: 1870, until: "2027-02-28" },
    "trips/peru/cusco":            { regular: 2460, until: "2027-03-31" },
    "trips/dubai/dxb":             { regular: 1990, until: "2027-04-30" },
    "trips/egypt/cairo":           { regular: 1160, until: "2027-04-30" }
  };

  function todayAthens() {
    // YYYY-MM-DD στην ώρα Ελλάδας
    return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Athens" });
  }
  function parsePrice(t) { var d = String(t).replace(/[^\d]/g, ""); return d ? parseInt(d, 10) : NaN; }
  function eur(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "€"; }
  function fmtDate(iso) { var p = iso.split("-"); return parseInt(p[2], 10) + "/" + parseInt(p[1], 10) + "/" + p[0]; }

  function injectStyles() {
    if (document.getElementById("eb-styles")) return;
    var st = document.createElement("style");
    st.id = "eb-styles";
    st.textContent =
      ".eb-old{color:#9ca3af;font-weight:400!important;font-size:.95rem!important;text-decoration:line-through;margin-right:6px}" +
      ".eb-badge{display:inline-block;background:#c62828;color:#fff;font-size:.72rem;font-weight:700;letter-spacing:.04em;padding:3px 9px;border-radius:12px;margin-right:6px;vertical-align:middle}" +
      ".eb-note{font-size:.78rem;color:#6b7280;margin-top:6px;margin-bottom:8px;line-height:1.45}";
    document.head.appendChild(st);
  }

  function apply() {
    var today = todayAthens();
    document.querySelectorAll("[data-eb]").forEach(function (el) {
      if (el.getAttribute("data-eb-done")) return;
      var cfg = EARLY_BIRD[el.getAttribute("data-eb")];
      if (!cfg || !cfg.regular) return;
      var priceEl = el.classList.contains("eb-price") ? el : el.querySelector("span");
      if (!priceEl) return;
      var early = parsePrice(priceEl.textContent);
      if (isNaN(early) || cfg.regular <= early) return;
      el.setAttribute("data-eb-done", "1");

      if (today > cfg.until) {                       // η προσφορά έληξε: ισχύει η κανονική τιμή
        priceEl.textContent = eur(cfg.regular);
        return;
      }
      injectStyles();
      var pct = Math.round((1 - early / cfg.regular) * 100);
      var row = el.classList.contains("eb-price") ? el.parentNode : el;
      var old = document.createElement("s");
      old.className = "eb-old";
      old.textContent = eur(cfg.regular);
      old.setAttribute("aria-label", "Κανονική τιμή " + eur(cfg.regular));
      row.insertBefore(old, row.firstChild);
      if (row !== el) row.style.flexWrap = "wrap";

      var note = document.createElement("div");
      note.className = "eb-note";
      note.innerHTML = '<span class="eb-badge">EARLY BIRD −' + pct + '%</span>' +
        "Προσφορά έως " + fmtDate(cfg.until) + ". Μετά την ημερομηνία αυτή ισχύει η κανονική τιμή " + eur(cfg.regular) + ".";
      row.insertAdjacentElement("afterend", note);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply);
  else apply();
})();
