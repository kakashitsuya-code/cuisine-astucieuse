// Petites interactions du site : flèches des rangées, filtres, tri et recherche.
// Tout fonctionne dans le navigateur, sans serveur ni cookie.
(function () {
  // ---------- Rangées défilantes ----------
  document.querySelectorAll(".row-scroller").forEach(function (box) {
    var row = box.querySelector(".row");
    var prev = box.querySelector(".row-prev");
    var next = box.querySelector(".row-next");
    prev.addEventListener("click", function () {
      row.scrollBy({ left: -row.clientWidth * 0.8, behavior: "smooth" });
    });
    next.addEventListener("click", function () {
      row.scrollBy({ left: row.clientWidth * 0.8, behavior: "smooth" });
    });
    // On cache la flèche inutile au début et à la fin de la rangée.
    function arrows() {
      prev.hidden = row.scrollLeft < 10;
      next.hidden = row.scrollLeft + row.clientWidth >= row.scrollWidth - 10;
    }
    row.addEventListener("scroll", arrows, { passive: true });
    window.addEventListener("resize", arrows);
    arrows();
  });

  // ---------- Filtres, tri et recherche ----------
  var listing = document.querySelector(".listing");
  if (!listing) return;
  var grid = listing.querySelector(".grid");
  var cards = Array.prototype.slice.call(grid.querySelectorAll(".card"));
  var form = listing.querySelector(".filter-form");
  var sort = listing.querySelector(".sort");
  var count = listing.querySelector(".count");
  var empty = listing.querySelector(".empty");

  // Recherche : sans accents ni majuscules, tous les mots doivent correspondre.
  var norm = function (s) {
    return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  };
  var params = new URLSearchParams(location.search);
  var query = listing.hasAttribute("data-search") ? (params.get("q") || "").trim() : "";
  var words = norm(query).split(/\s+/).filter(Boolean);
  if (query) {
    var title = document.querySelector(".search-title");
    if (title) title.textContent = "Résultats pour « " + query + " »";
    var input = document.querySelector(".search input");
    if (input) input.value = query;
  }
  cards.forEach(function (c) {
    c._text = norm(c.textContent);
  });

  function checked(name) {
    return Array.prototype.slice.call(form.querySelectorAll('input[name="' + name + '"]:checked')).map(function (i) {
      return i.value;
    });
  }

  function apply() {
    var prix = checked("prix"), note = checked("note"), cat = checked("cat");
    var minNote = note.length ? Math.min.apply(null, note.map(Number)) : 0;
    var visible = cards.filter(function (c) {
      var p = Number(c.dataset.price), s = Number(c.dataset.score);
      var okPrix = !prix.length || prix.some(function (r) {
        var b = r.split("-").map(Number);
        return p >= b[0] && p < b[1];
      });
      var okCat = !cat.length || cat.indexOf(c.dataset.cat) !== -1;
      var okText = words.every(function (w) { return c._text.indexOf(w) !== -1; });
      return okPrix && s >= minNote && okCat && okText;
    });
    var mode = sort.value;
    visible.sort(function (a, b) {
      if (mode === "prix-asc") return a.dataset.price - b.dataset.price;
      if (mode === "prix-desc") return b.dataset.price - a.dataset.price;
      if (mode === "nom") return a.dataset.name.localeCompare(b.dataset.name, "fr");
      return b.dataset.score - a.dataset.score;
    });
    cards.forEach(function (c) { c.hidden = true; });
    visible.forEach(function (c) { c.hidden = false; grid.appendChild(c); });
    count.textContent = visible.length + (visible.length > 1 ? " produits" : " produit");
    empty.hidden = visible.length > 0;
  }

  form.addEventListener("change", apply);
  sort.addEventListener("change", apply);
  apply();
})();
