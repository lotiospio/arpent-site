/* Devis plein écran ARPENT : plusieurs machines, quantités, estimation, envoi WhatsApp */
(function(){
  var WA = "594694292075";
  var M = [
    {id:"debro", nom:"Débroussailleuse STIHL FS 461 C", court:"Débroussailleuse", j:35, s:140, c:300, max:4, img:"img/m-debroussailleuse.webp"},
    {id:"tronco", nom:"Tronçonneuse STIHL", court:"Tronçonneuse", j:35, s:140, c:300, max:4, img:"img/m-tronconneuse.webp"},
    {id:"haie", nom:"Taille-haie STIHL", court:"Taille-haie", j:30, s:120, c:250, max:2, img:"img/m-taille-haie.webp"},
    {id:"souf", nom:"Souffleur à dos STIHL", court:"Souffleur", j:25, s:100, c:200, max:2, img:"img/m-souffleur.webp"},
    {id:"kubota", nom:"Tondeuse autoportée Kubota T1560", court:"Tondeuse autoportée", j:110, s:440, c:1000, max:1, img:"img/m-kubota-card.webp"}
  ];
  var q = {}; M.forEach(function(m){ q[m.id] = 0; });
  var eur = function(n){ return n.toLocaleString("fr-FR") + " €"; };
  var $ = function(s, r){ return (r||document).querySelector(s); };
  var $$ = function(s, r){ return Array.prototype.slice.call((r||document).querySelectorAll(s)); };

  function jours(){
    var du = $("#dv-du").value, au = $("#dv-au").value;
    if (!du || !au) return 0;
    return Math.round((new Date(au) - new Date(du)) / 864e5) + 1;
  }
  function prix(m, n){ var w = Math.floor(n/7), r = n % 7; return w*m.s + Math.min(r*m.j, m.s); }
  function detail(m, n){
    var w = Math.floor(n/7), r = n % 7, t = [];
    if (r && r*m.j >= m.s){ w++; r = 0; }
    if (w) t.push(w + (w > 1 ? " semaines" : " semaine") + " à " + eur(m.s));
    if (r) t.push(r + (r > 1 ? " jours" : " jour") + " à " + eur(m.j));
    return t.join(" + ");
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
      if (q[m.id]) {
        nb += q[m.id]; caution += q[m.id]*m.c;
        var p = n ? q[m.id]*prix(m, n) : 0; total += p;
        lignes.push({m:m, p:p});
      }
    });
    $$("[data-nb]").forEach(function(el){ el.textContent = nb ? nb + (nb > 1 ? " machines" : " machine") : "Aucune machine"; });
    $$("[data-total]").forEach(function(el){ el.textContent = n && nb ? eur(total) : "—"; });
    $$("[data-duree]").forEach(function(el){ el.textContent = n > 0 ? n + (n > 1 ? " jours" : " jour") : "Choisissez les dates"; });
    $$("[data-caution]").forEach(function(el){ el.textContent = nb ? eur(caution) : "—"; });
    $$("[data-days]").forEach(function(b){ b.setAttribute("aria-pressed", String(+b.dataset.days === n)); });
    $$("[data-bar]").forEach(function(el){ el.classList.toggle("show", nb > 0); });
    var r = $("#dv-recap");
    if (r) r.innerHTML = lignes.map(function(l){
      return "<li><img src=\"" + l.m.img + "\" alt=\"\" width=\"48\" height=\"36\"><span><b>" + q[l.m.id] + " × " + l.m.court + "</b>" + (n ? "<small>" + detail(l.m, n) + "</small>" : "") + "</span><b class=\"px\">" + (n ? eur(l.p) : "") + "</b></li>";
    }).join("") || "<li class=\"vide\">Ajoutez au moins une machine.</li>";
    var plein = 0; lignes.forEach(function(l){ plein += q[l.m.id] * n * l.m.j; });
    $$("[data-eco]").forEach(function(el){ var e = n && plein > total ? plein - total : 0; el.hidden = !e; el.textContent = e ? "Tarif semaine appliqué : vous économisez " + eur(e) + "." : ""; });
    var livr = $("#dv-livr");
    if (livr){ var ok = q.kubota > 0, inp = $("input", livr); inp.disabled = !ok; livr.classList.toggle("off", !ok); if (!ok && inp.checked){ $('input[name="retrait"][value="retrait"]').checked = true; } }
    var st = {m: nb > 0, d: n > 0, c: !!val("commune"), n: !!(($("#dv-nom")||{}).value||"").trim()};
    $$("[data-st]").forEach(function(li){ li.classList.toggle("ok", st[li.dataset.st]); });
  }

  document.addEventListener("click", function(e){
    var b = e.target.closest("[data-inc],[data-dec],[data-open],[data-close],[data-days]");
    if (!b) return;
    if (b.dataset.days){
      var du = $("#dv-du"), au = $("#dv-au"), iso = function(d){ return d.toISOString().slice(0,10); };
      if (!du.value){ var t = new Date(); t.setMinutes(t.getMinutes() - t.getTimezoneOffset()); t.setDate(t.getDate()+1); du.value = iso(t); }
      var e2 = new Date(du.value); e2.setDate(e2.getDate() + (+b.dataset.days) - 1); au.value = iso(e2); au.min = du.value;
      render(); return;
    }
    if (b.dataset.inc){ var m = M.filter(function(x){return x.id===b.dataset.inc;})[0]; q[m.id] = Math.min(m.max, q[m.id]+1); render(); }
    else if (b.dataset.dec){ q[b.dataset.dec] = Math.max(0, q[b.dataset.dec]-1); render(); }
    else if (b.hasAttribute("data-open")){ e.preventDefault(); if (b.dataset.open && q[b.dataset.open] === 0) q[b.dataset.open] = 1; open(); }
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

  document.addEventListener("DOMContentLoaded", function(){
    var du = $("#dv-du"), au = $("#dv-au");
    var t = new Date(); t.setMinutes(t.getMinutes() - t.getTimezoneOffset());
    du.min = au.min = t.toISOString().slice(0,10);
    du.addEventListener("change", function(){ au.min = du.value; if (!au.value || au.value < du.value) au.value = du.value; render(); });
    au.addEventListener("change", render);
    $("#dv-form").addEventListener("change", render);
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
      var sel = M.filter(function(m){ return q[m.id]; });
      if (!sel.length){ err.textContent = "Ajoutez au moins une machine."; return null; }
      if (!du.value || !au.value){ err.textContent = "Indiquez les dates de location."; (du.value ? au : du).focus(); return null; }
      if (!nom){ err.textContent = "Indiquez votre nom."; $("#dv-nom").focus(); return null; }
      err.textContent = "";
      var n = jours(), total = 0, caution = 0;
      var lignes = sel.map(function(m){
        var p = q[m.id] * prix(m, n); total += p; caution += q[m.id] * m.c;
        return "- " + q[m.id] + " × " + m.nom + " : " + eur(p);
      });
      var tel = $("#dv-tel").value.trim(), mail = $("#dv-mail").value.trim();
      var commune = val("commune"), ret = val("retrait"), cr = val("creneau"), tr = vals("travaux"), msg = ($("#dv-msg").value || "").trim();
      if (ret === "livraison" && !commune){ err.textContent = "Indiquez la commune pour la livraison."; return null; }
      var chantier = (commune ? "\nCommune : " + commune : "") +
        "\n" + (ret === "livraison" ? "Livraison souhaitée (sur devis)" : "Retrait à Rémire-Montjoly") +
        (cr && cr !== "Peu importe" ? "\nCréneau : " + cr : "") +
        (tr.length ? "\nTravaux : " + tr.join(", ") : "") +
        (msg ? "\nPrécisions : " + msg : "");
      return {nom:nom, tel:tel, mail:mail, texte:
        "Bonjour, je voudrais louer :\n" + lignes.join("\n") +
        "\n\nDu " + jourFr(du.value) + " au " + jourFr(au.value) +
        "\nDurée : " + duree(n) +
        "\nEstimation : " + eur(total) +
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
      if (!d.mail){ err.textContent = "Indiquez votre e-mail pour recevoir la réponse."; $("#dv-mail").focus(); return; }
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
    if (location.hash === "#devis") history.replaceState(null, "", location.pathname);
    render();
  });
  window.ARPENT_M = M;
})();
