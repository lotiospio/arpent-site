/* Animations : apparitions au défilement et chiffres qui défilent. Rien ne se passe si le visiteur demande moins de mouvement. */
(function(){
  if (!window.matchMedia || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  document.documentElement.classList.add("js-anim");
  function marque(sel, cls, groupe){
    document.querySelectorAll(sel).forEach(function(el, i){
      el.classList.add(cls);
      if (groupe){ var k = Array.prototype.indexOf.call(el.parentNode.children, el); el.style.setProperty("--i", k % 6); }
    });
  }
  function prep(){
    marque("main h2, section h2, .lead, .band-p", "rv");
    marque(".atouts li, .rail .card, .arts .art, .zl li, .band li, .faq details, .reseaux .qr", "rv", true);
    marque(".carte-fig, .chantier [role=tablist], .liv-calc", "rv-g");
    var io = new IntersectionObserver(function(es){
      es.forEach(function(e){ if (e.isIntersecting){ e.target.classList.add("vu"); io.unobserve(e.target); } });
    }, {rootMargin: "0px 0px -8% 0px", threshold: .12});
    document.querySelectorAll(".rv, .rv-g").forEach(function(el){
      if (el.closest(".dv")) { el.classList.remove("rv", "rv-g"); return; }
      io.observe(el);
    });
    // Prix : les montants défilent quand ils apparaissent ou changent
    function compte(el){
      var t = el.textContent, m = t.match(/(\d[\d\s  ]*)/); if (!m) return;
      var fin = +m[1].replace(/\D/g, ""), d = performance.now(), dur = 700;
      if (!fin || el.dataset.cpt == fin) return; el.dataset.cpt = fin;
      (function f(now){
        var p = Math.min(1, (now - d) / dur), v = Math.round(fin * (1 - Math.pow(1 - p, 3)));
        el.textContent = t.replace(m[1], v.toLocaleString("fr-FR") + (/\s$/.test(m[1]) ? m[1].slice(-1) : ""));
        if (p < 1) requestAnimationFrame(f); else el.textContent = t;
      })(d);
    }
    var pio = new IntersectionObserver(function(es){ es.forEach(function(e){ if (e.isIntersecting){ compte(e.target); pio.unobserve(e.target); } }); }, {threshold: .6});
    document.querySelectorAll(".card .pr b, .reco-pr b").forEach(function(el){ pio.observe(el); });
    var lz = document.getElementById("lz-panel");
    if (lz) new MutationObserver(function(){ lz.querySelectorAll(".lz-px b").forEach(function(b){ delete b.dataset.cpt; compte(b); }); }).observe(lz, {childList: true});
    // Devis : le total rebondit à chaque changement
    document.querySelectorAll("[data-total]").forEach(function(el){
      var avant = el.textContent;
      new MutationObserver(function(){ if (el.textContent !== avant){ avant = el.textContent; el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); } }).observe(el, {childList: true, characterData: true, subtree: true});
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", prep); else prep();
})();
