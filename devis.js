/* Devis plein écran ARPENT : plusieurs machines, quantités, estimation, envoi WhatsApp */
(function(){
  var WA = "594694292075";
  var M = [
    {id:"debro", nom:"Débroussailleuse STIHL FS 461 C", court:"Débroussailleuse", j:35, s:140, c:300, max:4, img:"img/m-debroussailleuse.webp"},
    {id:"tronco", nom:"Tronçonneuse STIHL MS 212", court:"Tronçonneuse", j:30, s:120, c:250, max:4, img:"img/m-tronconneuse.webp"},
    {id:"haie", nom:"Taille-haie STIHL", court:"Taille-haie", j:30, s:120, c:250, max:2, img:"img/m-taille-haie.webp"},
    {id:"souf", nom:"Souffleur à dos STIHL", court:"Souffleur", j:25, s:100, c:200, max:2, img:"img/m-souffleur.webp"},
    {id:"perche", nom:"Taille-haie sur perche STIHL HL 94 C", court:"Taille-haie sur perche", j:40, s:160, c:400, max:1, img:"img/m-taille-haie-perche.webp"},
    {id:"tondeuse", nom:"Tondeuse tractée STIHL RM 655 V", court:"Tondeuse tractée", j:40, s:160, c:400, max:1, img:"img/m-tondeuse-tractee.webp"},
    {id:"pompe", nom:"Pompe à eau STIHL WP 900", court:"Pompe à eau", j:45, s:180, c:400, max:1, img:"img/m-pompe-eau.webp"},
    {id:"tariere", nom:"Tarière STIHL BT 131 avec mèche", court:"Tarière", j:60, s:240, c:500, max:1, img:"img/m-tariere.webp"},
    {id:"motobineuse", nom:"Motobineuse STIHL MH 710", court:"Motobineuse", j:65, s:260, c:600, max:1, rem:true, img:"img/m-motobineuse.webp"},
    {id:"tracteur", nom:"Micro-tracteur Kubota B1750 seul", court:"Micro-tracteur", j:149, s:749, c:2000, max:1, rem:2, img:"img/m-tracteur.webp"},
    {id:"tracteurgyro", nom:"Micro-tracteur Kubota B1750 avec gyrobroyeur", court:"Tracteur et gyrobroyeur", j:199, s:999, c:2000, max:1, rem:2, img:"img/m-tracteur.webp"},
    {id:"kubota", nom:"Tondeuse autoportée Kubota T1560", court:"Tondeuse autoportée", j:110, s:440, c:1000, max:1, rem:true, img:"img/m-kubota-card.webp"}
  ];
  // Livraison aller-retour depuis Rémire-Montjoly : p = petit matériel, k = remorque (tondeuse autoportée), g = remorque du micro-tracteur ; prix fixe par commune
  var Z = [
    {id:"remire-montjoly", nom:"Rémire-Montjoly", p:10, k:80, g:100, t:"≈ 10 min"},
    {id:"cayenne", nom:"Cayenne", p:15, k:80, g:100, t:"≈ 15 min"},
    {id:"matoury", nom:"Matoury", p:20, k:80, g:100, t:"≈ 20 min"},
    {id:"macouria", nom:"Macouria", p:35, k:140, g:160, t:"≈ 35 à 40 min"},
    {id:"montsinery", nom:"Montsinéry-Tonnégrande", p:45, k:160, g:180, t:"≈ 45 min"},
    {id:"roura", nom:"Roura", p:null, k:140, g:160, t:"≈ 30 min"}
  ];
  // Le gyrobroyeur est une option du tracteur : une seule ligne « tracteur », la case choisit la formule facturée
  var gyro = false;
  function qty(id){ if (id === "tracteur") return gyro ? 0 : q.tracteur; if (id === "tracteurgyro") return gyro ? q.tracteur : 0; return q[id]; }
  // Remorques nécessaires : 1 = remorque (tondeuse autoportée), 2 = remorque du tracteur, 3 = les deux.
  // Tracteur et tondeuse autoportée ensemble = deux voyages, les deux tarifs s'additionnent ; le petit matériel voyage avec, sans supplément.
  function remorque(){ var r = 0; M.forEach(function(m){ if (m.rem && qty(m.id) > 0) r |= (m.rem === 2 ? 2 : 1); }); return r; }
  function tarifLiv(z, k){ return k ? ((k & 2) ? z.g : 0) + ((k & 1) ? z.k : 0) : (z.p === null ? null : z.p); }
  function nomRem(k){ return k === 3 ? "avec deux remorques (tracteur et remorque)" : k === 2 ? "avec grande remorque (tracteur)" : k ? "avec remorque" : ""; }
  function zone(nom){ return Z.filter(function(z){ return z.nom === nom; })[0]; }
  var q = {}; M.forEach(function(m){ q[m.id] = 0; });
  var eur = function(n){ return n.toLocaleString("fr-FR", n % 1 ? {minimumFractionDigits: 2, maximumFractionDigits: 2} : {}) + " €"; };
  var $ = function(s, r){ return (r||document).querySelector(s); };
  var $$ = function(s, r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); };

  function jours(){
    var du = $("#dv-du").value, au = $("#dv-au").value;
    if (!du || !au) return 0;
    return Math.round((new Date(au) - new Date(du)) / 864e5) + 1;
  }
  // Tarifs (30/12/2026, choix de Benjamin) : 2 jours -10 %, 3 jours -15 %, 4 jours et plus -20 %, plafonné au prix semaine ;
  // pack week-end (du vendredi ou samedi au lundi) = prix de 2 jours ; packs de machines -10 %. Mêmes règles dans
  // arpent-whatsapp (src/tarifs.js, src/espace.js), arpent-auto (calcul.py) et gestion/. À garder synchronisés.
  var K = [0, 1, .9, .85, .8, .8, .8];
  var PACKS = [
    {id:"jardin", nom:"Pack Jardin", ids:["debro","haie","souf"], txt:"Débroussailleuse + taille-haie + souffleur"},
    {id:"terrain", nom:"Pack Terrain", ids:["tracteurgyro","debro"], txt:"Micro-tracteur avec gyrobroyeur + débroussailleuse"},
    {id:"pelouse", nom:"Pack Pelouse", ids:["kubota","debro","souf"], txt:"Tondeuse autoportée + débroussailleuse + souffleur"},
    {id:"abattage", nom:"Pack Abattage", ids:["tronco","debro","souf"], txt:"Tronçonneuse + débroussailleuse + souffleur"}
  ];
  var r2 = function(x){ return Math.round(x*100)/100; };
  function weekend(du, n){ if (!du) return false; var d = new Date(du + "T12:00:00").getDay(); return (d === 5 && (n === 3 || n === 4)) || (d === 6 && (n === 2 || n === 3)); }
  function prix(m, n, du){
    var w = Math.floor(n/7), r = n % 7, p = w*m.s + (r ? Math.min(r2(r*m.j*K[r]), m.s) : 0);
    if (weekend(du, n)) p = Math.min(p, 2*m.j);
    return r2(p);
  }
  function detail(m, n, du){
    if (weekend(du, n) && 2*m.j <= prix(m, n)) return "pack week-end, prix de 2 jours";
    var w = Math.floor(n/7), r = n % 7, t = [];
    if (r && r2(r*m.j*K[r]) >= m.s){ w++; r = 0; }
    if (w) t.push(w + (w > 1 ? " semaines" : " semaine") + " à " + eur(m.s));
    if (r) t.push(r + (r > 1 ? " jours" : " jour") + " à " + eur(m.j) + (K[r] < 1 ? " −" + Math.round((1-K[r])*100) + " %" : ""));
    return t.join(" + ");
  }
  // Remises « pack » : -10 % sur une machine de chaque sorte du pack, autant de packs complets que possible (le plus rentable d'abord).
  function packs(qf, pu){
    var reste = {}, out = []; M.forEach(function(m){ reste[m.id] = qf(m.id); });
    for (;;){
      var best = null, bv = 0;
      PACKS.forEach(function(p){ if (p.ids.every(function(id){ return reste[id] > 0; })){ var v = p.ids.reduce(function(a, id){ return a + pu(id); }, 0) * .1; if (v > bv){ bv = v; best = p; } } });
      if (!best || bv <= 0) return out;
      best.ids.forEach(function(id){ reste[id]--; });
      out.push({nom: best.nom, montant: r2(bv)});
    }
  }
  function choisirPack(id, ajoutSeul){
    var p = PACKS.filter(function(x){ return x.id === id; })[0]; if (!p) return;
    var actif = !ajoutSeul && p.ids.every(function(i){ return qty(i) > 0; });
    if (actif){   // 2e appui : on retire le pack (une machine de chaque sorte)
      p.ids.forEach(function(i){ if (i === "tracteurgyro"){ q.tracteur = Math.max(0, q.tracteur - 1); if (!q.tracteur) gyro = false; } else q[i] = Math.max(0, q[i] - 1); });
      return;
    }
    p.ids.forEach(function(i){ if (i === "tracteurgyro"){ gyro = true; if (!q.tracteur) q.tracteur = 1; } else if (!q[i]) q[i] = 1; });
  }
  function toggleWeekend(){
    var du = $("#dv-du"), au = $("#dv-au");
    if (weekend(du.value, jours())){ du.value = ""; au.value = ""; return; }
    datesWeekend();
  }
  function datesWeekend(){
    var du = $("#dv-du"), au = $("#dv-au"), iso = function(d){ return d.toISOString().slice(0,10); };
    var t = new Date(); t.setMinutes(t.getMinutes() - t.getTimezoneOffset()); t.setDate(t.getDate() + 1);
    while (t.getDay() !== 5) t.setDate(t.getDate() + 1);
    du.value = iso(t); var l = new Date(t); l.setDate(l.getDate() + 3); au.value = iso(l); au.min = du.value;
  }
  function livraison(){
    if (val("retrait") !== "livraison") return null;
    var c = val("commune"), z = zone(c), k = remorque();
    if (!c) return null;
    return {z: c, k: k, prix: z ? tarifLiv(z, k) : null};
  }
  function val(name){ var el = document.querySelector('input[name="'+name+'"]:checked'); return el ? el.value : ""; }
  function vals(name){ return $$('input[name="'+name+'"]:checked').map(function(x){ return x.value; }); }

  function render(){
    var n = jours(), total = 0, caution = 0, nb = 0, lignes = [];
    M.forEach(function(m){
      $$('[data-qty="'+m.id+'"]').forEach(function(el){ el.textContent = q[m.id]; });
      $$('[data-row="'+m.id+'"]').forEach(function(el){ el.classList.toggle("on", q[m.id] > 0); });
      $$('[data-dec="'+m.id+'"]').forEach(function(b){ b.disabled = q[m.id] === 0; });
      $$('[data-inc="'+m.id+'"]').forEach(function(b){ b.disabled = q[m.id] >= m.max; });
      var k = qty(m.id);
      if (k) {
        nb += k; caution += k*m.c;
        var p = n ? r2(k*prix(m, n, $("#dv-du").value)) : 0; total += p;
        lignes.push({m:m, p:p});
      }
    });
    $$(".dv-gyro").forEach(function(o){ o.hidden = !q.tracteur; });
    var cg = $("#dv-gyro"); if (cg) cg.checked = gyro;
    $$("[data-nb]").forEach(function(el){ el.textContent = nb ? nb + (nb > 1 ? " machines" : " machine") : "Aucune machine"; });
    $$("[data-total]").forEach(function(el){ el.textContent = n && nb ? eur(total) : "—"; });
    $$("[data-duree]").forEach(function(el){ el.textContent = n > 0 ? n + (n > 1 ? " jours" : " jour") : "Choisissez les dates"; });
    $$("[data-caution]").forEach(function(el){ el.textContent = nb ? eur(caution) : "—"; });
    $$("[data-days]").forEach(function(b){ b.setAttribute("aria-pressed", String(+b.dataset.days === n)); });
    $$("[data-bar]").forEach(function(el){ el.classList.toggle("show", nb > 0); });
    var r = $("#dv-recap");
    if (r) r.innerHTML = lignes.map(function(l){
      return "<li><img src=\"" + l.m.img + "\" alt=\"\" width=\"48\" height=\"36\"><span><b>" + qty(l.m.id) + " × " + l.m.court + "</b>" + (n ? "<small>" + detail(l.m, n, $("#dv-du").value) + "</small>" : "") + "</span><b class=\"px\">" + (n ? eur(l.p) : "") + "</b></li>";
    }).join("") || "<li class=\"vide\">Ajoutez au moins une machine.</li>";
    var rp = n ? packs(qty, function(id){ var mm = M.filter(function(x){ return x.id === id; })[0]; return prix(mm, n, $("#dv-du").value); }) : [];
    rp.forEach(function(x){ total = r2(total - x.montant); if (r) r.insertAdjacentHTML("beforeend", "<li class=\"pack\"><span><b>" + x.nom + "</b><small>remise de 10 % sur le pack</small></span><b class=\"px\">−" + eur(x.montant) + "</b></li>"); });
    if (n && nb) $$("[data-total]").forEach(function(el){ el.textContent = eur(total); });
    var loc = total, liv = livraison();
    if (liv && r && nb){
      r.insertAdjacentHTML("beforeend", "<li class=\"liv\"><span><b>Livraison aller-retour</b><small>" + liv.z + (liv.k ? ", " + nomRem(liv.k) : "") + "</small></span><b class=\"px\">" + (liv.prix === null ? "sur devis" : eur(liv.prix)) + "</b></li>");
      if (n && liv.prix) total += liv.prix;
      $$("[data-total]").forEach(function(el){ el.textContent = n && nb ? eur(total) + (liv.prix === null ? " + livraison à chiffrer" : "") : "—"; });
    }
    var plein = 0; lignes.forEach(function(l){ plein += qty(l.m.id) * n * l.m.j; });
    // Remise de 2,5 % en réservant sur l'espace client : toujours en plus des réductions de durée et des packs (hors livraison)
    var enl = n && nb ? Math.round(loc * 97.5) / 100 : 0, gl = n && nb ? r2(loc - enl) : 0, red = n && plein > loc ? r2(plein - loc) : 0;
    $$("[data-enligne]").forEach(function(el){ el.textContent = n && nb ? eur(enl + (liv && liv.prix ? liv.prix : 0)) + (liv && liv.prix === null ? " + livraison" : "") : "—"; });
    $$("[data-enl-l]").forEach(function(el){ el.hidden = !(n && nb); });
    $$("[data-eco]").forEach(function(el){ var e = r2(red + gl); el.hidden = !e; el.innerHTML = e ? "<b>Vous économisez " + eur(e) + " en réservant en ligne</b><span>" + (red ? eur(red) + " de réductions (durée, packs) + " : "") + eur(gl) + " de remise en ligne (−2,5 %) sur votre espace client" + "</span>" : ""; });
    $$("[data-pack]").forEach(function(b){ var p = PACKS.filter(function(x){ return x.id === b.dataset.pack; })[0]; if (p) b.setAttribute("aria-pressed", String(p.ids.every(function(id){ return qty(id) > 0; }))); });
    $$("[data-we]").forEach(function(b){ b.setAttribute("aria-pressed", String(weekend($("#dv-du").value, n))); });
    var lp = $("#dv-livr-prix");
    if (lp){ var c = val("commune"), z = zone(c), k = remorque();
      lp.textContent = val("retrait") !== "livraison" ? "" : !c ? "Choisissez la commune ci-dessus pour voir le prix." : !z || tarifLiv(z, k) === null ? c + " : prix sur devis." : c + " : " + eur(tarifLiv(z, k)) + " aller-retour" + (k === 3 ? ", deux remorques : " + eur(z.g) + " pour le tracteur + " + eur(z.k) + " pour la remorque." : k === 2 ? ", grande remorque du tracteur comprise." : k ? ", remorque comprise." : "."); }
    var st = {m: nb > 0, d: n > 0, c: !!(val("commune") && val("creneau") && vals("travaux").length), n: !!(($("#dv-nom")||{}).value||"").trim()};
    $$("[data-st]").forEach(function(li){ li.classList.toggle("ok", st[li.dataset.st]); });
  }

  document.addEventListener("click", function(e){
    var b = e.target.closest("[data-inc],[data-dec],[data-open],[data-close],[data-days],[data-pack],[data-we]");
    if (!b) return;
    if (b.hasAttribute("data-pack") || b.hasAttribute("data-we")){
      e.preventDefault();
      if (b.dataset.pack) choisirPack(b.dataset.pack, !b.closest("#devis"));
      if (b.hasAttribute("data-we")){ if (b.closest("#devis")) toggleWeekend(); else datesWeekend(); }
      if (!b.closest("#devis")) open(); else render();
      return;
    }
    if (b.dataset.days){
      var du = $("#dv-du"), au = $("#dv-au"), iso = function(d){ return d.toISOString().slice(0,10); };
      if (!du.value){ var t = new Date(); t.setMinutes(t.getMinutes() - t.getTimezoneOffset()); t.setDate(t.getDate()+1); du.value = iso(t); }
      var e2 = new Date(du.value); e2.setDate(e2.getDate() + (+b.dataset.days) - 1); au.value = iso(e2); au.min = du.value;
      render(); return;
    }
    if (b.dataset.inc){ var m = M.filter(function(x){return x.id===b.dataset.inc;})[0]; q[m.id] = Math.min(m.max, q[m.id]+1); render(); }
    else if (b.dataset.dec){ q[b.dataset.dec] = Math.max(0, q[b.dataset.dec]-1); render(); }
    else if (b.hasAttribute("data-open")){ e.preventDefault(); var oid = b.dataset.open;
      if (oid === "tracteurgyro"){ gyro = true; oid = "tracteur"; } else if (oid === "tracteur") gyro = false;
      if (oid && q[oid] === 0) q[oid] = 1;
      if (b.dataset.zone){ var cz = document.querySelector('input[name="commune"][value="' + b.dataset.zone + '"]'); if (cz) cz.checked = true; var lz = document.querySelector('input[name="retrait"][value="livraison"]'); if (lz) lz.checked = true; }
      open(); }
    else if (b.hasAttribute("data-close")){ close(); }
  });

  var dlg, last;
  function open(){
    dlg = $("#devis"); last = document.activeElement;
    render();
    dlg.hidden = false; document.documentElement.classList.add("lock");
    requestAnimationFrame(function(){ dlg.classList.add("in"); });
    if (location.hash !== "#devis") history.pushState(null, "", "#devis");
    setTimeout(function(){ ($("[data-focus]", dlg) || dlg).focus(); }, 60);
  }
  function close(fromPop){
    if (!dlg || dlg.hidden) return;
    dlg.classList.remove("in"); document.documentElement.classList.remove("lock");
    setTimeout(function(){ dlg.hidden = true; }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 320);
    if (!fromPop && location.hash === "#devis") history.back();
    if (last) last.focus();
  }
  window.addEventListener("popstate", function(){ if (location.hash !== "#devis") close(true); });
  document.addEventListener("keydown", function(e){
    if (!dlg || dlg.hidden) return;
    if (e.key === "Escape") close();
    if (e.key === "Tab"){
      var f = $$("button:not([disabled]),input:not([disabled]),textarea,a[href]", dlg).filter(function(x){return x.offsetParent;});
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]){ e.preventDefault(); f[f.length-1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length-1]){ e.preventDefault(); f[0].focus(); }
    }
  });

  document.addEventListener("change", function(e){ if (e.target.id === "dv-gyro"){ gyro = e.target.checked; render(); } }, true);

  document.addEventListener("DOMContentLoaded", function(){
    var du = $("#dv-du"), au = $("#dv-au");
    var t = new Date(); t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
    du.min = au.min = t.toISOString().slice(0,10);
    du.addEventListener("change", function(){ au.min = du.value; if (!au.value || au.value < du.value) au.value = du.value; render(); });
    au.addEventListener("change", render);
    $("#dv-form").addEventListener("change", function(e){ var g = e.target.closest(".dv-bad"); if (g) g.classList.remove("dv-bad"); render(); });
    $("#dv-form").addEventListener("input", function(e){ if (e.target.classList.contains("dv-bad") && e.target.value.trim()) e.target.classList.remove("dv-bad"); });
    $("#dv-nom").addEventListener("input", render);
    function duree(n){
      var w = Math.floor(n/7), r = n % 7, t = n + (n > 1 ? " jours" : " jour");
      if (w && r) t += " (" + w + (w > 1 ? " semaines" : " semaine") + " et " + r + (r > 1 ? " jours" : " jour") + ")";
      else if (w) t += " (" + w + (w > 1 ? " semaines" : " semaine") + ")";
      return t;
    }
    function jourFr(v){ var d = new Date(v + "T12:00:00"); return d.toLocaleDateString("fr-FR", {weekday:"long", day:"numeric", month:"long", year:"numeric"}); }
    function demande(){
      var err = $("#dv-err"), nom = $("#dv-nom").value.trim();
      var sel = M.filter(function(m){ return qty(m.id); });
      $$(".dv-bad").forEach(function(x){ x.classList.remove("dv-bad"); });
      function manque(msg, el, foc){ err.textContent = msg; if (el){ el.classList.add("dv-bad"); el.scrollIntoView({block:"center", behavior:"smooth"}); } if (foc) setTimeout(function(){ foc.focus({preventScroll:true}); }, 300); return null; }
      if (!sel.length) return manque("Ajoutez au moins une machine.", $(".dv-list"));
      if (!du.value || !au.value) return manque("Indiquez les dates de location.", (du.value ? au : du), du.value ? au : du);
      if (!val("commune")) return manque("Choisissez la commune du chantier.", $('[aria-label="Commune du chantier"]'), $('input[name="commune"]'));
      if (!val("creneau")) return manque("Choisissez un créneau.", $('[aria-label="Créneau souhaité"]'), $('input[name="creneau"]'));
      if (!vals("travaux").length) return manque("Cochez au moins un type de travaux.", $("#dv-trav"), $('input[name="travaux"]'));
      if (!nom) return manque("Indiquez votre nom.", $("#dv-nom"), $("#dv-nom"));
      err.textContent = "";
      var n = jours(), total = 0, caution = 0;
      var lignes = sel.map(function(m){
        var p = r2(qty(m.id) * prix(m, n, du.value)); total += p; caution += qty(m.id) * m.c;
        return "- " + qty(m.id) + " × " + m.nom + " : " + eur(p);
      });
      packs(qty, function(id){ return prix(M.filter(function(x){ return x.id === id; })[0], n, du.value); }).forEach(function(x){ total = r2(total - x.montant); lignes.push("- " + x.nom + " (-10 %) : −" + eur(x.montant)); });
      if (weekend(du.value, n)) lignes.push("(Pack week-end : prix de 2 jours)");
      var tel = $("#dv-tel").value.trim(), mail = $("#dv-mail").value.trim();
      var commune = val("commune"), ret = val("retrait"), cr = val("creneau"), tr = vals("travaux"), msg = ($("#dv-msg").value || "").trim();
      var lv = livraison();
      if (lv && lv.prix) total += lv.prix;
      var chantier = (commune ? "\nCommune : " + commune : "") +
        "\n" + (lv ? "Livraison aller-retour" + (lv.k ? " " + nomRem(lv.k) : "") + " : " + (lv.prix === null ? "sur devis" : eur(lv.prix)) : "Retrait à Rémire-Montjoly") +
        (cr && cr !== "Peu importe" ? "\nCréneau : " + cr : "") +
        (tr.length ? "\nTravaux : " + tr.join(", ") : "") +
        (msg ? "\nPrécisions : " + msg : "");
      return {nom:nom, tel:tel, mail:mail, texte:
        "Bonjour, je voudrais louer :\n" + lignes.join("\n") +
        "\n\nDu " + jourFr(du.value) + " au " + jourFr(au.value) +
        "\nDurée : " + duree(n) +
        "\nEstimation : " + eur(total) +
        "\nEn ligne sur l'espace client (−2,5 %) : " + eur(r2(Math.round((total - (lv && lv.prix ? lv.prix : 0)) * 97.5) / 100 + (lv && lv.prix ? lv.prix : 0))) +
        "\nCaution : " + eur(caution) + " par empreinte bancaire, sans débit" +
        chantier +
        "\n\n" + nom + (tel ? "\n" + tel : "") + (mail ? "\n" + mail : "")};
    }
    // E-mail via Web3Forms, protégé : honeypot, délai minimum, hCaptcha, une demande par minute
    var W3F_KEY = "c0f65c42-0079-48ba-8acc-4044b575da55", HC_KEY = "50b2fe65-b00b-4b9e-ad62-3ba471098be2", opened = 0, capId = null;
    document.addEventListener("click", function(e){ if (e.target.closest("[data-open]")) opened = Date.now(); }, true);
    function loadCaptcha(){
      if (capId !== null || !window.hcaptcha) {
        if (!window.hcaptcha && !document.getElementById("hc-js")){
          window.arpentHc = function(){ capId = hcaptcha.render("dv-cap", {sitekey: HC_KEY, theme: getComputedStyle(document.getElementById("devis")).getPropertyValue("--dv-scheme").trim() === "dark" ? "dark" : "light"}); };
          var sc = document.createElement("script"); sc.id = "hc-js"; sc.async = true;
          sc.src = "https://js.hcaptcha.com/1/api.js?onload=arpentHc&render=explicit&hl=fr&recaptchacompat=off";
          document.head.appendChild(sc);
        }
        return;
      }
    }
    function mode(){ return $('input[name="mode"]:checked').value; }
    function majMode(){
      var m = mode(); $(".dv-mailonly").hidden = m !== "mail";
      $("#dv-go").textContent = m === "mail" ? "Envoyer par e-mail" : "Envoyer sur WhatsApp";
      $("#dv-err").textContent = "";
      if (m === "mail") loadCaptcha();
    }
    $$('input[name="mode"]').forEach(function(r){ r.addEventListener("change", majMode); });
    $("#dv-form").addEventListener("submit", function(e){
      e.preventDefault();
      var d = demande(); if (!d) return;
      if (mode() === "mail") return envoyerMail(d);
      window.location.href = "https://wa.me/" + WA + "?text=" + encodeURIComponent(d.texte);
    });
    function envoyerMail(d){
      var err = $("#dv-err"), btn = $("#dv-go");
      if (!d.mail){ err.textContent = "Indiquez votre e-mail pour recevoir la réponse."; $("#dv-mail").classList.add("dv-bad"); $("#dv-mail").focus(); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.mail)){ err.textContent = "L'adresse e-mail semble incomplète."; $("#dv-mail").focus(); return; }
      if ($("#dv-bot").checked) return;
      if (Date.now() - opened < 4000){ err.textContent = "Un instant, puis renvoyez."; return; }
      var last = +(localStorage.getItem("arpent-sent") || 0);
      if (Date.now() - last < 60000){ err.textContent = "Demande déjà envoyée. Patientez une minute avant d'en envoyer une autre."; return; }
      var tok = window.hcaptcha && capId !== null ? hcaptcha.getResponse(capId) : "";
      if (!tok){ err.textContent = "Cochez la case de vérification avant d'envoyer."; return; }
      err.textContent = ""; btn.disabled = true; btn.textContent = "Envoi…";
      fetch("https://api.web3forms.com/submit", {method:"POST", headers:{"Content-Type":"application/json", Accept:"application/json"},
        body: JSON.stringify({access_key: W3F_KEY, subject: "Demande de location, " + d.nom, from_name: "Site ARPENT",
          replyto: d.mail || undefined, name: d.nom, email: d.mail || undefined, phone: d.tel || undefined, message: d.texte,
          botcheck: false, "h-captcha-response": tok})
      }).then(function(r){ return r.json(); }).then(function(r){
        if (!r.success) throw new Error(r.message || "Échec");
        localStorage.setItem("arpent-sent", String(Date.now()));
        btn.hidden = true; $("#dv-ok").hidden = false;
      }).catch(function(){
        err.textContent = "L'envoi n'a pas abouti. Réessayez, ou utilisez WhatsApp.";
        if (window.hcaptcha && capId !== null) hcaptcha.reset(capId);
      }).then(function(){ btn.disabled = false; btn.textContent = "Envoyer par e-mail"; });
    }
    // Onglet « Livraison » de l'accueil : prix en direct selon la zone
    var lc = document.getElementById("liv-calc");
    if (lc){
      var all = Z.concat([{id:"autre", nom:"Autre commune", p:null, k:null, t:"Kourou, Cacao, Saint-Georges…"}]);
      lc.innerHTML = '<div class="lz-tabs" role="tablist" aria-label="Zone de livraison">' + all.map(function(z, i){
        return '<button type="button" role="tab" id="lz-' + z.id + '" aria-controls="lz-panel" aria-selected="' + (i === 1) + '" tabindex="' + (i === 1 ? 0 : -1) + '" data-z="' + i + '">' + z.nom + '</button>'; }).join("") +
        '</div><div class="lz-panel" id="lz-panel" role="tabpanel" aria-live="polite"></div>';
      var tabs = $$(".lz-tabs button", lc), panel = $("#lz-panel", lc);
      var show = function(i){
        var z = all[i];
        tabs.forEach(function(t, j){ t.setAttribute("aria-selected", String(j === i)); t.tabIndex = j === i ? 0 : -1; });
        panel.setAttribute("aria-labelledby", "lz-" + z.id);
        $$(".carte .pin").forEach(function(pin){ pin.classList.toggle("on", pin.dataset.zone === z.id); });
        panel.innerHTML = z.k === null
          ? '<p class="lz-t">' + z.t + '</p><p class="lz-sd">Livraison sur devis selon la distance.</p><button class="btn" type="button" data-open>Demander un devis</button>'
          : '<p class="lz-t">Trajet depuis Rémire-Montjoly ' + z.t + ', aller-retour compris.</p>' +
            '<div class="lz-px"><div><span>Petit matériel</span><b>' + (z.p === null ? "sur devis" : eur(z.p)) + '</b><small>Débroussailleuse, tronçonneuse, taille-haie, souffleur, tondeuse tractée, pompe, tarière</small></div>' +
            '<div><span>Avec remorque</span><b>' + eur(z.k) + '</b><small>Tondeuse autoportée ou motobineuse, le reste du matériel voyage avec</small></div>' +
            '<div><span>Micro-tracteur</span><b>' + eur(z.g) + '</b><small>Sur remorque, avec ou sans gyrobroyeur, le reste du matériel voyage avec</small></div></div>' +
            '<button class="btn" type="button" data-open data-zone="' + z.nom + '">Me faire livrer à ' + z.nom + '</button>';
      };
      tabs.forEach(function(t, i){
        t.addEventListener("click", function(){ show(i); });
        t.addEventListener("keydown", function(e){ var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; var n2 = (i + d + tabs.length) % tabs.length; show(n2); tabs[n2].focus(); });
      });
      show(1);
    }
    if (location.hash === "#devis") history.replaceState(null, "", location.pathname);
    render();
  });
  window.ARPENT_M = M; window.ARPENT_PACKS = PACKS;
})();
