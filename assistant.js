/* ARPENT, assistant IA du site : bulle en bas à droite, conversation avec /api/chat (Claude, via le worker). */
(function () {
  "use strict";
  if (window.__arpentIA) return; window.__arpentIA = 1;
  if (!document.querySelector('link[href$="assistant.css"]')) {
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/assistant.css"; document.head.appendChild(l);
  }
  const ICONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c4.5 0 8 3 8 7s-3.5 7-8 7c-.9 0-1.8-.1-2.6-.4L5 19l1-3.6C4.8 14.1 4 12.6 4 10c0-4 3.5-7 8-7Z"/><path d="M8.5 10h.01M12 10h.01M15.5 10h.01"/></svg>';
  const esc = (s) => String(s).replace(/[&<>"']/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[x]));
  function md(t) {   // markdown minimal et sûr : gras, liens (site, WhatsApp, tél.), listes, paragraphes
    const lignes = esc(t).split(/\n/);
    let html = "", liste = false;
    for (let l of lignes) {
      l = l.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
        .replace(/\[([^\]]+)\]\(((?:https:\/\/(?:www\.)?arpentguyane\.fr|https:\/\/wa\.me|tel:|mailto:|\/)[^)\s]*)\)/g, '<a href="$2">$1</a>')
        .replace(/(^|\s)(https:\/\/(?:www\.)?arpentguyane\.fr[^\s<]*)/g, '$1<a href="$2">$2</a>');
      if (/^\s*[-•]\s+/.test(l)) { if (!liste) { html += "<ul>"; liste = true; } html += "<li>" + l.replace(/^\s*[-•]\s+/, "") + "</li>"; continue; }
      if (liste) { html += "</ul>"; liste = false; }
      if (l.trim()) html += "<p>" + l + "</p>";
    }
    return html + (liste ? "</ul>" : "");
  }
  const cle = "arpent-ia";
  let mem = {};
  try { mem = JSON.parse(sessionStorage.getItem(cle) || "{}"); } catch {}
  mem.fil = mem.fil || [];
  const sauver = () => { try { sessionStorage.setItem(cle, JSON.stringify(mem)); } catch {} };

  const bulle = document.createElement("button");
  bulle.className = "ia-bulle"; bulle.type = "button"; bulle.setAttribute("aria-label", "Poser une question à l'assistant");
  bulle.innerHTML = `<i>${ICONE}</i><span class="pt"></span><span class="t">Une question ?</span>`;
  const box = document.createElement("section");
  box.className = "ia"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Assistant ARPENT");
  box.innerHTML = `<div class="ia-h"><i>${ICONE}</i><div><b>Assistant ARPENT</b><small>IA · répond tout de suite, 24 h/24</small></div><button type="button" aria-label="Fermer">×</button></div>
    <div class="ia-fil" aria-live="polite"></div><div class="ia-sugg"></div>
    <form class="ia-f"><textarea rows="1" placeholder="Votre question…" aria-label="Votre message" maxlength="1500"></textarea><button type="submit" aria-label="Envoyer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg></button></form>
    <p class="ia-mention">Assistant IA : il peut se tromper. Benjamin suit les échanges. <a href="/confidentialite.html">Confidentialité</a></p>`;
  document.body.append(bulle, box);
  const fil = box.querySelector(".ia-fil"), f = box.querySelector("form"), ta = f.querySelector("textarea"), sugg = box.querySelector(".ia-sugg");
  if (document.getElementById("fab")) {   // page d'accueil : la bulle remonte quand la barre « Demander un devis » apparaît
    const fab = document.getElementById("fab");
    new MutationObserver(() => document.body.classList.toggle("ia-fab", fab.classList.contains("show"))).observe(fab, { attributes: true, attributeFilter: ["class"] });
  }

  function ajoute(qui, t, anim = true) {
    const d = document.createElement("div");
    d.className = "ia-m " + qui; if (!anim) d.style.animation = "none";
    d.innerHTML = qui === "moi" ? "<p>" + esc(t).replace(/\n/g, "<br>") + "</p>" : md(t);
    fil.appendChild(d); fil.scrollTop = fil.scrollHeight;
  }
  function suggestions() {
    const s = mem.fil.length ? [] : ["Quel prix pour une débroussailleuse 2 jours ?", "Vous livrez à Matoury ?", "Comment marche la caution ?", "Réserver en ligne"];
    sugg.innerHTML = s.map((x) => `<button type="button">${esc(x)}</button>`).join("");
    sugg.querySelectorAll("button").forEach((b) => b.onclick = () => envoyer(b.textContent));
  }
  function ouvrir() {
    box.hidden = false; bulle.hidden = true;
    if (!fil.childElementCount) {
      ajoute("lui", "Bonjour ! Je suis l'assistant IA d'ARPENT 🌿 Matériel, prix, livraison, caution, réservation : posez-moi votre question.", false);
      mem.fil.forEach(([q, t]) => ajoute(q, t, false));
      suggestions();
    }
    setTimeout(() => ta.focus(), 50);
  }
  function fermer() { box.hidden = true; bulle.hidden = false; bulle.focus(); }
  bulle.onclick = ouvrir;
  box.querySelector(".ia-h button").onclick = fermer;
  box.addEventListener("keydown", (e) => { if (e.key === "Escape") fermer(); });
  ta.addEventListener("input", () => { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 120) + "px"; });
  ta.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
  f.addEventListener("submit", (e) => { e.preventDefault(); envoyer(ta.value); });

  let enCours = false;
  async function envoyer(t) {
    t = String(t || "").trim();
    if (!t || enCours) return;
    enCours = true; ta.value = ""; ta.style.height = "auto"; sugg.innerHTML = "";
    ajoute("moi", t); mem.fil.push(["moi", t]); sauver();
    const tape = document.createElement("div"); tape.className = "ia-m lui ia-tape"; tape.innerHTML = "<span></span><span></span><span></span>";
    fil.appendChild(tape); fil.scrollTop = fil.scrollHeight;
    f.querySelector("button").disabled = true;
    let rep;
    try {
      const r = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texte: t, conv: mem.conv, page: location.pathname }) });
      const j = await r.json();
      if (j.conv) mem.conv = j.conv;
      rep = j.reponse || j.erreur || "Petit souci, réessayez.";
    } catch { rep = "Connexion impossible pour l'instant. Écrivez-nous sur [WhatsApp](https://wa.me/594694292075) au 0694 29 20 75."; }
    tape.remove(); ajoute("lui", rep); mem.fil.push(["lui", rep]); sauver();
    f.querySelector("button").disabled = false; enCours = false; ta.focus();
  }
})();

/* Compteur de visites ARPENT (sans cookie) : une vue par page + les clics utiles. Les visites du gérant ne sont pas comptées. */
(function () {
  "use strict";
  try { if (localStorage.getItem("arpent-gerant") === "1") return; } catch {}
  if (/^\/(gerant|gestion)\//.test(location.pathname) || navigator.webdriver) return;
  const envoi = (t) => {
    const d = JSON.stringify({ t, p: location.pathname, r: document.referrer, q: location.search.slice(0, 200) });
    try { if (navigator.sendBeacon && navigator.sendBeacon("/api/vue", new Blob([d], { type: "application/json" }))) return; } catch {}
    fetch("/api/vue", { method: "POST", headers: { "Content-Type": "application/json" }, body: d, keepalive: true, credentials: "omit" }).catch(() => {});
  };
  envoi("vue");
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a,button"); if (!a) return;
    const h = a.getAttribute("href") || "";
    if (/wa\.me|whatsapp/i.test(h)) envoi("whatsapp");
    else if (/^tel:/i.test(h)) envoi("appel");
    else if (/^mailto:/i.test(h)) envoi("mail");
    else if (/\/espace\//.test(h)) envoi("espace");
    else if (a.matches("[data-open],[data-devis],[href*='#devis']")) envoi("devis");
  }, true);
})();
