// ARPENT, espace gérant : tableau de bord, planning, demandes, clients, pièces d'identité, blocages.
// Accès réservé aux adresses listées côté serveur (secret GERANTS) ; tout est vérifié par l'API.
(() => {
  "use strict";
  try { localStorage.setItem("arpent-gerant", "1"); } catch {}
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const app = $("#app");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[x]));
  const eur = (n) => n == null ? "—" : Number(n).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
  const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  const dt = (s) => { if (!s) return ""; const d = new Date(s.length === 10 ? s + "T12:00:00" : s); return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); };
  const dth = (s) => s ? new Date(s).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
  const periode = (du, au) => du === au ? dt(du) : `${dt(du)} → ${au ? dt(au) : "sans fin"}`;
  const etat = { resume: null, mail: "" };

  async function api(chemin, corps, methode) {
    const r = await fetch("/api/" + chemin, {
      method: methode || (corps ? "POST" : "GET"), credentials: "same-origin",
      headers: corps ? { "Content-Type": "application/json" } : {}, body: corps ? JSON.stringify(corps) : undefined,
    });
    let j = {};
    try { j = await r.json(); } catch { j = { ok: false, erreur: "Service indisponible, réessayez." }; }
    if (r.status === 401) { if (location.hash !== "#connexion") location.hash = "connexion"; }
    if (r.status === 404 && chemin.startsWith("gerant/")) j = { ok: false, refuse: true, erreur: "Accès réservé au gérant." };
    if (!r.ok && j.ok !== false) j = { ok: false, erreur: j.erreur || "Erreur " + r.status };
    j.status = r.status;
    return j;
  }
  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 3200); }
  const chargement = () => { app.innerHTML = '<div class="chargement"><div class="spin"></div></div>'; };
  const statut = (s) => `<span class="st ${esc(s)}">${esc((etat.resume?.statuts || {})[s] || s)}</span>`;
  const machinesTxt = (l) => (l || []).map((x) => `${x.q > 1 ? x.q + " × " : ""}${esc(nomMachine(x.id))}`).join(", ");
  const nomMachine = (id) => (etat.resume?.machines || []).find((m) => m.id === id)?.nom || id;

  // ---------- dialogue ----------
  function dialogue(html, apres) {
    const d = document.createElement("dialog"); d.className = "det";
    d.innerHTML = `<div class="in">${html}<p style="margin-top:16px"><button class="btn small ghost" data-fermer>Fermer</button></p></div>`;
    document.body.append(d); d.showModal();
    d.addEventListener("close", () => { d.querySelectorAll("img[src^=blob]").forEach((i) => URL.revokeObjectURL(i.src)); d.remove(); });
    d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-fermer]")) d.close(); });
    if (apres) apres(d);
    return d;
  }

  // ---------- connexion ----------
  function connexion(msg) {
    $("#nav").hidden = true;
    app.innerHTML = `<section class="cnx-form" style="min-height:calc(100dvh - 64px)"><div class="carte">
      <h2>Espace gérant</h2><p class="muted">Code de connexion envoyé à votre adresse de gérant.</p>
      <p class="erreur" id="e">${esc(msg || "")}</p>
      <form id="f1"><label class="champ"><span>Adresse e-mail</span><input type="email" name="mail" autocomplete="email" required value="${esc(etat.mail)}"></label>
      <button class="btn wide">Recevoir mon code</button></form>
      <form id="f2" hidden><label class="champ"><span>Code reçu par e-mail</span><input class="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label>
      <button class="btn wide">Se connecter</button></form></div></section>`;
    $("#f1").onsubmit = async (e) => {
      e.preventDefault(); etat.mail = e.target.mail.value.trim();
      const r = await api("connexion", { mail: etat.mail });
      if (!r.ok) return ($("#e").textContent = r.erreur);
      $("#e").textContent = ""; $("#f1").hidden = true; $("#f2").hidden = false; $("#f2 input").focus();
    };
    const f2 = $("#f2"), champ = $("input", f2);
    champ.oninput = () => { champ.value = champ.value.replace(/\D/g, "").slice(0, 6); if (champ.value.length === 6) f2.requestSubmit(); };
    f2.onsubmit = async (e) => {
      e.preventDefault();
      const r = await api("connexion/code", { mail: etat.mail, code: champ.value });
      if (!r.ok) { champ.value = ""; return ($("#e").textContent = r.erreur); }
      location.hash = "accueil"; route();
    };
  }

  // ---------- accueil ----------
  async function accueil() {
    const [r, pl] = await Promise.all([api("gerant/resume"), api("gerant/planning?n=1")]);
    if (!r.ok) return r.refuse ? refuse() : r.status === 401 ? connexion() : erreurPage(r.erreur);
    etat.resume = r;
    const c = r.comptes || {}, aTraiter = r.pieces.length + (c.nouvelle || 0) + (c.examen || 0);
    const auj = r.aujourdhui;
    const sorties = r.actives.filter((d) => d.du === auj), retours = r.actives.filter((d) => d.au === auj);
    const occAuj = (pl.machines || []).filter((m) => m.jours[0]?.q > 0);
    app.innerHTML = `<main class="g wrap">
      <h1>Bonjour Benjamin</h1><p class="sous">${new Date(auj + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</p>
      <div class="kpis">
        <a class="kpi ${aTraiter ? "chaud" : ""}" href="#demandes"><b>${aTraiter}</b><span>à traiter</span></a>
        <a class="kpi" href="#demandes"><b>${r.actives.length}</b><span>réservations en cours (site)</span></a>
        <a class="kpi" href="#planning"><b>${occAuj.length}</b><span>machines sorties aujourd'hui</span></a>
        <a class="kpi" href="#clients"><b>${r.clients}</b><span>comptes clients</span></a>
      </div>
      <section class="bloc"><h2>Pièces d'identité à vérifier <span class="n">${r.pieces.length}</span></h2>
        ${r.pieces.length ? `<div class="lst">${r.pieces.map((p) => `<div class="it"><div class="it-h"><strong>${esc(p.prenom)} ${esc(p.nom)}</strong><span class="meta">${esc(p.tel)} · reçue ${dth(p.id_recu)}</span></div>
          <div class="act"><button class="btn small" data-piece="${esc(p.id)}" data-nom="${esc(p.prenom + " " + p.nom)}">Voir et valider</button></div></div>`).join("")}</div>` : `<p class="vide-g">Rien à vérifier.</p>`}
      </section>
      <section class="bloc"><h2>Aujourd'hui</h2>
        ${sorties.length || retours.length ? `<div class="lst">${sorties.map((d) => ligneDemande(d, "Départ")).join("")}${retours.map((d) => ligneDemande(d, "Retour")).join("")}</div>` : `<p class="vide-g">Aucun départ ni retour prévu via le site aujourd'hui.</p>`}
        ${occAuj.length ? `<div class="lst" style="margin-top:10px">${occAuj.map((m) => `<div class="it"><div class="it-h"><strong>${esc(m.nom)}</strong><span class="droite">${m.jours[0].q}/${m.max} sortie(s)</span></div><div class="meta">${m.jours[0].libs.map(esc).join(" · ")}</div></div>`).join("")}</div>` : ""}
      </section>
      <section class="bloc" id="visites"><h2>Visites du site</h2><div class="chargement"><div class="spin"></div></div></section>
      <section class="bloc"><h2>Prochaines réservations du site</h2>
        ${r.actives.length ? `<div class="lst">${r.actives.slice(0, 12).map((d) => ligneDemande(d)).join("")}</div>` : `<p class="vide-g">Aucune réservation en cours sur le site.</p>`}
      </section></main>`;
    brancherActions();
    visites();
  }
  // ---------- visites du site (compteur maison) ----------
  async function visites() {
    const z = $("#visites"); if (!z) return;
    const r = await api("gerant/stats");
    if (!r.ok) { z.innerHTML = `<h2>Visites du site</h2><p class="vide-g">${esc(r.erreur)}</p>`; return; }
    const n = (x) => Number(x || 0).toLocaleString("fr-FR");
    const evol = (a, b) => { if (!b) return ""; const p = Math.round((a - b) / b * 100); return `<em class="${p >= 0 ? "up" : "down"}">${p >= 0 ? "+" : ""}${p} %</em>`; };
    const jrs = []; for (let i = 29; i >= 0; i--) { const d = new Date(Date.parse(r.aujourdhui + "T12:00:00Z") - i * 864e5).toISOString().slice(0, 10); jrs.push(d); }
    const parJour = Object.fromEntries(r.jours.map((j) => [j.jour, j])), max = Math.max(1, ...r.jours.map((j) => j.v));
    const barres = jrs.map((d) => { const v = parJour[d]?.v || 0; return `<div class="vb" title="${dt(d)} : ${v} visiteur(s), ${parJour[d]?.pv || 0} page(s) vue(s)"><i style="height:${Math.max(2, v / max * 100)}%"></i></div>`; }).join("");
    const lib = { whatsapp: "Clics WhatsApp", appel: "Appels lancés", devis: "Devis ouverts", mail: "Clics e-mail", espace: "Vers l'espace client" };
    const pagesNom = (p) => p === "/" ? "Accueil" : p.replace(/^\/conseils\//, "Conseil : ").replace(/\.html$/, "").replace(/-/g, " ").replace(/^\//, "");
    const liste = (arr, cle, val) => arr.length ? `<div class="vl">${arr.map((x) => `<div><span>${esc(cle(x))}</span><b>${n(x[val])}</b></div>`).join("")}</div>` : `<p class="vide-g">Pas encore de données.</p>`;
    const depuis = r.depuis > jrs[0] ? `<p class="meta">Compteur en place depuis le ${dt(r.depuis)} : les chiffres se remplissent au fil des jours.</p>` : "";
    z.innerHTML = `<h2>Visites du site</h2>${depuis}
      <div class="kpis vk">
        <div class="kpi"><b>${n(r.auj.v)}</b><span>visiteurs aujourd'hui</span></div>
        <div class="kpi"><b>${n(r.s7.v)}</b><span>sur 7 jours</span></div>
        <div class="kpi"><b>${n(r.s30.v)} ${evol(r.s30.v, r.p30.v)}</b><span>sur 30 jours</span></div>
        <div class="kpi"><b>${n(r.s30.pv)}</b><span>pages vues (30 j)</span></div>
      </div>
      <div class="vgraph" aria-label="Visiteurs par jour sur 30 jours">${barres}</div>
      <div class="vleg"><span>${dt(jrs[0])}</span><span>visiteurs par jour</span><span>aujourd'hui</span></div>
      <div class="vcols">
        <div><h3>Ce qu'ils font (30 j)</h3>${liste(r.clics.sort((a, b) => b.n - a.n), (x) => lib[x.type] || x.type, "n")}</div>
        <div><h3>D'où ils viennent</h3>${liste(r.sources, (x) => x.source, "v")}</div>
        <div><h3>Pages les plus vues</h3>${liste(r.pages, (x) => pagesNom(x.page), "pv")}</div>
        <div><h3>Appareils</h3>${liste(r.appareils, (x) => (x.appareil || "").replace(/^./, (c) => c.toUpperCase()), "v")}</div>
      </div>`;
  }
  function ligneDemande(d, tag) {
    return `<div class="it"><div class="it-h">${tag ? `<span class="st paiement">${tag}</span>` : ""}<strong>${esc(d.prenom)} ${esc(d.nom)}</strong>${statut(d.statut)}<span class="droite">${eur(d.total)}</span></div>
      <div class="meta">${machinesTxt(d.machines)} · ${periode(d.du, d.au)}${d.livraison ? " · livraison " + esc(d.commune) : " · retrait"}${d.num ? " · " + esc(d.num) : ""}</div>
      <div class="act">${d.tel ? `<a class="btn small ghost" href="https://wa.me/${esc(String(d.tel).replace(/\D/g, "").replace(/^0/, "594"))}" target="_blank" rel="noopener">WhatsApp</a><a class="btn small ghost" href="tel:${esc(d.tel)}">Appeler</a>` : ""}
      ${["paye", "annule"].includes(d.statut) ? "" : `<button class="btn small rouge" data-annuler="${esc(d.id)}">Annuler</button>`}</div></div>`;
  }
  function brancherActions() {
    $$("[data-piece]").forEach((b) => b.onclick = () => voirPiece(b.dataset.piece, b.dataset.nom));
    $$("[data-annuler]").forEach((b) => b.onclick = () => annulerDemande(b.dataset.annuler));
  }

  // ---------- pièce d'identité ----------
  async function voirPiece(cid, nom) {
    dialogue(`<h3>Pièce d'identité · ${esc(nom)}</h3><div class="pages" id="pg"><div class="spin"></div></div>
      <p class="erreur" id="pe"></p>
      <div class="act" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn small" id="pv">Valider</button></div>
      <label class="champ" style="margin-top:14px"><span>Ou refuser, avec le motif envoyé au client</span><input id="pm" placeholder="Photo floue, pièce expirée…"></label>
      <button class="btn small rouge" id="pr">Refuser</button>`, async (d) => {
      const imgs = [];
      for (const i of [0, 1]) {
        const r = await fetch(`/api/gerant/piece/${encodeURIComponent(cid)}/${i}`, { credentials: "same-origin" });
        if (!r.ok) continue;
        const bl = await r.blob(), u = URL.createObjectURL(bl);
        if (/pdf/i.test(bl.type)) imgs.push(`<div class="pdf"><iframe src="${u}" title="Pièce d'identité (PDF)"></iframe><a class="btn small ghost" href="${u}" target="_blank" rel="noopener">Ouvrir le PDF en grand</a></div>`);
        else imgs.push(`<a href="${u}" target="_blank" rel="noopener" data-i="${i}"><img src="${u}" alt="Page ${i + 1}"></a>`);
      }
      $("#pg", d).innerHTML = imgs.join("") || '<p class="muted">Pièce introuvable (déjà effacée ?).</p>';
      const choisir = async (choix) => {
        const r = await api("gerant/piece/" + encodeURIComponent(cid), { choix, motif: $("#pm", d).value });
        if (!r.ok) return ($("#pe", d).textContent = r.erreur);
        d.close(); toast(choix === "valider" ? "Pièce validée" : "Pièce refusée, le client est prévenu par e-mail"); route();
      };
      $("#pv", d).onclick = () => choisir("valider");
      $("#pr", d).onclick = () => choisir("refuser");
    });
  }

  // ---------- annulation ----------
  function annulerDemande(id) {
    dialogue(`<h3>Annuler cette demande ?</h3><p class="muted">Le devis est annulé et le client reçoit un e-mail. Si une caution a été déposée, je te rappelle de la libérer.</p>
      <label class="champ" style="margin-top:14px"><span>Motif (envoyé au client, facultatif)</span><input id="am" placeholder="Machine indisponible, à la demande du client…"></label>
      <p class="erreur" id="ae"></p><button class="btn small rouge" id="ao">Oui, annuler</button>`, (d) => {
      $("#ao", d).onclick = async () => {
        const r = await api(`gerant/demandes/${encodeURIComponent(id)}/annuler`, { motif: $("#am", d).value });
        if (!r.ok) return ($("#ae", d).textContent = r.erreur);
        d.close(); toast("Demande annulée"); route();
      };
    });
  }

  // ---------- planning ----------
  async function planning() {
    const debut = sessionStorage.getItem("pl-du") || "";
    const r = await api("gerant/planning?n=21" + (debut ? "&du=" + debut : ""));
    if (!r.ok) return r.refuse ? refuse() : r.status === 401 ? connexion() : erreurPage(r.erreur);
    const auj = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
    const decale = (n) => { const d = new Date(r.jours[0] + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    app.innerHTML = `<main class="g wrap"><h1>Planning</h1><p class="sous">Toutes les locations : WhatsApp, site, et blocages. Touchez une case pour voir qui.</p>
      <div class="fil"><button data-dec="-21">← 3 semaines</button><button data-dec="0">Aujourd'hui</button><button data-dec="21">3 semaines →</button></div>
      <div class="pl"><table><thead><tr><th></th>${r.jours.map((j) => { const d = new Date(j + "T12:00:00"), we = d.getDay() === 0 || d.getDay() === 6;
        return `<th class="${we ? "we" : ""}"${j === auj ? ' style="color:var(--leaf)"' : ""}>${JOURS[d.getDay()]}<b>${d.getDate()}</b></th>`; }).join("")}</tr></thead>
      <tbody>${r.machines.map((m) => `<tr><th>${esc(m.nom)}</th>${m.jours.map((x, i) => {
        const cl = x.q === 0 ? "l" : x.q >= m.max ? "o" : "p";
        return `<td class="${cl}"><button data-m="${esc(m.id)}" data-i="${i}" aria-label="${esc(m.nom)} ${r.jours[i]}">${x.q === 0 ? "·" : m.max > 1 ? x.q + "/" + m.max : "✕"}</button></td>`; }).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="legende"><span><i style="background:var(--forest)"></i>complet</span><span><i style="background:#ffe2a8"></i>en partie loué</span><span><i style="background:#fff;box-shadow:inset 0 0 0 1px var(--line)"></i>libre</span></p></main>`;
    $$("[data-dec]").forEach((b) => b.onclick = () => { const n = Number(b.dataset.dec); if (n) sessionStorage.setItem("pl-du", decale(n)); else sessionStorage.removeItem("pl-du"); planning(); });
    $$("td button").forEach((b) => b.onclick = () => {
      const m = r.machines.find((x) => x.id === b.dataset.m), x = m.jours[b.dataset.i];
      dialogue(`<h3>${esc(m.nom)} · ${dt(r.jours[b.dataset.i])}</h3><p>${x.q}/${m.max} sortie(s)</p>${x.libs.length ? `<ul>${x.libs.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>` : '<p class="muted">Libre.</p>'}
        <p style="margin-top:14px"><a class="btn small" href="#bloquer" data-fermer data-pre="${esc(m.id)}|${r.jours[b.dataset.i]}">Bloquer cette machine</a></p>`, (d) => {
        $("[data-pre]", d).addEventListener("click", (e) => sessionStorage.setItem("bl-pre", e.currentTarget.dataset.pre));
      });
    });
  }

  // ---------- demandes ----------
  async function demandes() {
    const [r, res] = await Promise.all([api("gerant/demandes"), etat.resume ? Promise.resolve(etat.resume) : api("gerant/resume")]);
    if (!r.ok) return r.refuse ? refuse() : r.status === 401 ? connexion() : erreurPage(r.erreur);
    etat.resume = res;
    const groupes = { encours: ["nouvelle", "examen", "devis", "signe", "caution", "paiement"], traiter: ["nouvelle", "examen"], paye: ["paye"], annule: ["annule", "refuse"], tout: null };
    let filtre = sessionStorage.getItem("dem-f") || "encours";
    const dessine = () => {
      const l = r.demandes.filter((d) => !groupes[filtre] || groupes[filtre].includes(d.statut));
      $("#dl").innerHTML = l.length ? l.map((d) => ligneDemande(d)).join("") : '<p class="vide-g">Aucune demande.</p>';
      $$(".fil button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.f === filtre));
      brancherActions();
    };
    app.innerHTML = `<main class="g wrap"><h1>Demandes du site</h1><p class="sous">${r.demandes.length} demande(s). Les devis faits sur WhatsApp apparaissent dans le planning.</p>
      <div class="fil"><button data-f="encours">En cours</button><button data-f="traiter">À traiter</button><button data-f="paye">Payées</button><button data-f="annule">Annulées</button><button data-f="tout">Tout</button></div>
      <div class="lst" id="dl"></div></main>`;
    $$(".fil button").forEach((b) => b.onclick = () => { filtre = b.dataset.f; sessionStorage.setItem("dem-f", filtre); dessine(); });
    dessine();
  }

  // ---------- clients ----------
  async function clients() {
    const r = await api("gerant/clients");
    if (!r.ok) return r.refuse ? refuse() : r.status === 401 ? connexion() : erreurPage(r.erreur);
    const pieceTxt = { absente: "pas de pièce", recue: "pièce à vérifier", validee: "pièce validée", refusee: "pièce refusée" };
    app.innerHTML = `<main class="g wrap"><h1>Clients</h1><p class="sous">${r.clients.length} compte(s)</p>
      <input class="rech" id="q" type="search" placeholder="Rechercher un nom, un téléphone, une commune…"><div class="lst" id="cl"></div></main>`;
    const dessine = () => {
      const q = $("#q").value.toLowerCase().trim();
      const l = r.clients.filter((c) => !q || [c.prenom, c.nom, c.mail, c.tel, c.commune].join(" ").toLowerCase().includes(q));
      $("#cl").innerHTML = l.length ? l.map((c) => `<div class="it"><div class="it-h"><strong>${esc(c.prenom || "—")} ${esc(c.nom)}</strong><span class="st ${c.id_statut === "validee" ? "signe" : c.id_statut === "recue" ? "examen" : c.id_statut === "refusee" ? "annule" : ""}">${pieceTxt[c.id_statut] || esc(c.id_statut)}</span><span class="droite">${c.nb} demande(s)</span></div>
        <div class="meta">${esc(c.mail)}${c.tel ? " · " + esc(c.tel) : ""}${c.commune ? " · " + esc(c.commune) : ""} · inscrit le ${dt(c.cree)}${c.vu ? " · vu " + dth(c.vu) : ""}</div>
        <div class="act">${c.tel ? `<a class="btn small ghost" href="https://wa.me/${esc(String(c.tel).replace(/\D/g, "").replace(/^0/, "594"))}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
        ${["recue", "validee", "refusee"].includes(c.id_statut) ? `<button class="btn small ghost" data-piece="${esc(c.id)}" data-nom="${esc((c.prenom || "") + " " + (c.nom || ""))}">Pièce d'identité</button>` : ""}</div></div>`).join("") : '<p class="vide-g">Aucun client.</p>';
      brancherActions();
    };
    $("#q").oninput = dessine; dessine();
  }

  // ---------- blocages ----------
  async function bloquer() {
    const r = etat.resume && !bloquer.frais ? etat.resume : await api("gerant/resume");
    bloquer.frais = false;
    if (!r.ok) return r.refuse ? refuse() : r.status === 401 ? connexion() : erreurPage(r.erreur);
    etat.resume = r;
    const [pm, pd] = (sessionStorage.getItem("bl-pre") || "|").split("|"); sessionStorage.removeItem("bl-pre");
    app.innerHTML = `<main class="g wrap"><h1>Bloquer une machine</h1>
      <p class="sous">Machine louée hors du site (client en difficulté, société, réparation…) : elle s'affiche « Déjà en location » pour les clients sur ces dates.</p>
      <form class="carte" id="bf" style="margin-bottom:26px"><div class="form-g">
        <label class="champ"><span>Machine</span><select name="m" required>${r.machines.map((m) => `<option value="${esc(m.id)}"${m.id === pm ? " selected" : ""}>${esc(m.nom)}</option>`).join("")}</select></label>
        <label class="champ"><span>Quantité</span><input name="q" type="number" min="1" value="1" required></label>
        <label class="champ"><span>Du</span><input name="du" type="date" required value="${esc(pd || r.aujourdhui)}"></label>
        <label class="champ"><span>Au <small>(vide = jusqu'à nouvel ordre)</small></span><input name="au" type="date"></label>
      </div><label class="champ"><span>Motif (pour toi)</span><input name="motif" placeholder="Ex. : M. Dupont, devis fait à la main"></label>
      <p class="erreur" id="be"></p><button class="btn">Bloquer</button></form>
      <section class="bloc"><h2>Blocages actifs <span class="n">${r.blocages.length}</span></h2>
      ${r.blocages.length ? `<div class="lst">${r.blocages.map((b) => `<div class="it"><div class="it-h"><strong>${b.q > 1 ? b.q + " × " : ""}${esc(nomMachine(b.m))}</strong><span class="meta">${periode(b.du, b.au)}</span></div>
        <div class="meta">${esc(b.motif)}</div><div class="act"><button class="btn small ghost" data-deb="${esc(b.id)}">Débloquer</button></div></div>`).join("")}</div>` : '<p class="vide-g">Aucun blocage.</p>'}</section></main>`;
    $("#bf").onsubmit = async (e) => {
      e.preventDefault(); const f = e.target;
      const x = await api("gerant/blocages", { m: f.m.value, q: f.q.value, du: f.du.value, au: f.au.value || null, motif: f.motif.value });
      if (!x.ok) return ($("#be").textContent = x.erreur);
      toast("Machine bloquée"); bloquer.frais = true; bloquer();
    };
    $$("[data-deb]").forEach((b) => b.onclick = async () => {
      const x = await api("gerant/blocages/" + encodeURIComponent(b.dataset.deb), null, "DELETE");
      if (!x.ok) return toast(x.erreur);
      toast("Machine débloquée"); bloquer.frais = true; bloquer();
    });
  }

  function refuse() { $("#nav").hidden = true; app.innerHTML = `<main class="g wrap"><h1>Accès réservé</h1><p class="sous">Cet espace est réservé au gérant d'ARPENT.</p><a class="btn" href="/espace/">Aller à l'espace client</a></main>`; }
  function erreurPage(m) { app.innerHTML = `<main class="g wrap"><p class="erreur">${esc(m)}</p><button class="btn" id="re">Réessayer</button></main>`; $("#re").onclick = () => location.reload(); }

  const pages = { accueil, planning, demandes, clients, bloquer };
  async function route() {
    const h = (location.hash || "#accueil").slice(1);
    if (h === "connexion") return connexion();
    $("#nav").hidden = false;
    $$("[data-nav]").forEach((a) => a.toggleAttribute("aria-current", a.dataset.nav === h));
    chargement();
    await (pages[h] || accueil)();
    window.scrollTo(0, 0);
  }
  addEventListener("hashchange", route);
  route();
})();
