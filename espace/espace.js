/* ARPENT, espace client. Connexion par code e-mail, profil, pièce d'identité, réservation avec disponibilités,
   suivi des devis (signature, caution, paiement). Données : /api (worker Cloudflare). */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const app = $("#app");
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[x]));
  const eur = (n) => (n == null ? "—" : n.toLocaleString("fr-FR", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) + "\u00a0€");
  const IMG = { debro: "m-debroussailleuse", tronco: "m-tronconneuse", haie: "m-taille-haie", souf: "m-souffleur", perche: "m-taille-haie-perche",
    tondeuse: "m-tondeuse-tractee", pompe: "m-pompe-eau", tariere: "m-tariere", motobineuse: "m-motobineuse", tracteur: "m-tracteur",
    tracteurgyro: "m-tracteur", kubota: "m-kubota-card" };
  const img = (id, t = 600) => `/img/${IMG[id] || "m-debroussailleuse"}-${t}.webp`;
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const plus = (s, n) => { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return iso(d); };
  const jolie = (s, opt = { weekday: "short", day: "numeric", month: "short" }) => new Date(s + "T12:00:00").toLocaleDateString("fr-FR", opt);
  const nbj = (du, au) => Math.round((new Date(au + "T12:00:00") - new Date(du + "T12:00:00")) / 864e5) + 1;

  let etat = { moi: null, cat: null };
  let resa = { du: "", au: "", q: {}, livraison: false, commune: "", adresse: "", creneau: "", travaux: "", libres: null, pas: 1 };

  // ---------- API ----------
  async function api(chemin, corps, methode) {
    const r = await fetch("/api/" + chemin, {
      method: methode || (corps ? "POST" : "GET"), credentials: "same-origin",
      headers: corps ? { "Content-Type": "application/json" } : {}, body: corps ? JSON.stringify(corps) : undefined,
    });
    let j = {};
    try { j = await r.json(); } catch { j = { ok: false, erreur: "Service momentanément indisponible. Réessayez dans un instant." }; }
    if (r.status === 401) { etat.moi = null; if (location.hash !== "#connexion") location.hash = "connexion"; }
    if (!r.ok && j.ok !== false) j = { ok: false, erreur: j.erreur || "Erreur " + r.status };
    return j;
  }
  function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 3200); }
  function occupe(btn, on, txt) {
    if (!btn) return;
    if (on) { btn.dataset.t = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="spin"></span>${txt || ""}`; }
    else { btn.disabled = false; if (btn.dataset.t) btn.innerHTML = btn.dataset.t; }
  }
  async function charger() {
    const [m, c] = await Promise.all([api("moi"), etat.cat ? Promise.resolve(etat.cat) : api("catalogue")]);
    etat.cat = c && c.machines ? c : etat.cat;
    etat.moi = m.ok ? m : null;
    return etat.moi;
  }

  // ---------- routeur ----------
  async function route() {
    const h = (location.hash || "#tableau").slice(1);
    if (!etat.moi) await charger();
    $("#nav").hidden = !etat.moi;
    $$("[data-nav]").forEach((a) => a.toggleAttribute("aria-current", a.dataset.nav === h.split("/")[0]));
    document.body.querySelector(".barre-bas")?.remove();
    if (!etat.moi) return vueConnexion();
    const pret = etat.moi.profil_complet && ["recue", "validee"].includes(etat.moi.client.identite);
    if (h === "profil") return vueProfil();
    if (!pret) return vueProfil(true);
    if (h === "reserver") return vueReserver();
    return vueTableau();
  }
  window.addEventListener("hashchange", () => { window.scrollTo(0, 0); route(); });
  $("#deco").addEventListener("click", async () => { await api("deconnexion", {}); etat.moi = null; location.hash = "connexion"; route(); });

  // ---------- connexion ----------
  function vueConnexion() {
    const suite = location.hash === "#reserver" ? "reserver" : "tableau";
    app.innerHTML = `<section class="cnx vue">
      <div class="cnx-art"><img src="/img/m-kubota.webp" alt="" width="1100" height="1194">
        <p class="etiquette" style="color:var(--lime)">Réservation en ligne</p>
        <h1>Votre matériel réservé en 3 minutes</h1>
        <ul><li><b>1</b>Disponibilités en temps réel, à vos dates</li><li><b>2</b>Devis immédiat, signé en ligne</li>
        <li><b>3</b>Caution sans débit, paiement sécurisé : <span style="color:var(--lime)">2,5 % de remise en ligne</span></li></ul></div>
      <div class="cnx-form"><div class="carte" id="cnx">
        <h2>Connexion ou création de compte</h2>
        <p class="muted">Pas de mot de passe : nous vous envoyons un code à 6 chiffres par e-mail. <b>Pensez à regarder dans vos spams (courriers indésirables)</b> : il arrive parfois là.</p>
        <form id="f-mail" novalidate>
          <div class="erreur" id="err"></div>
          <label class="champ"><span>Votre adresse e-mail</span><input type="email" name="mail" autocomplete="email" inputmode="email" required placeholder="vous@exemple.fr"></label>
          <button class="btn wide" type="submit">Recevoir mon code</button>
        </form>
        <p class="muted" style="margin:18px 0 0;font-size:.85rem">En créant un compte, vous acceptez notre <a href="/confidentialite.html">politique de confidentialité</a>. Besoin d'aide ? <a href="https://wa.me/594694292075">WhatsApp 0694 29 20 75</a></p>
      </div></div></section>`;
    const f = $("#f-mail");
    f.mail.focus();
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const mail = f.mail.value.trim();
      if (!/^\S+@\S+\.\S+$/.test(mail)) return ($("#err").textContent = "Vérifiez votre adresse e-mail.");
      const b = f.querySelector("button"); occupe(b, true, "Envoi…");
      const r = await api("connexion", { mail });
      occupe(b, false);
      if (!r.ok) return ($("#err").textContent = r.erreur);
      etapeCode(mail, suite);
    });
  }
  function etapeCode(mail, suite) {
    $("#cnx").innerHTML = `<h2>Vérifiez vos e-mails</h2>
      <p class="muted">Code envoyé à <b>${esc(mail)}</b>. Il arrive en général en moins d'une minute, parfois quelques minutes. <b>Pas reçu ? Regardez dans vos spams (courriers indésirables)</b> : il arrive parfois là. Si vous en demandez un autre, chaque code reçu reste valable 15 minutes.</p>
      <form id="f-code" novalidate><div class="erreur" id="err"></div>
        <label class="champ"><span class="sr">Code à 6 chiffres</span><input class="code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="\\d{6}" placeholder="••••••" required></label>
        <button class="btn wide" type="submit">Se connecter</button></form>
      <p style="margin-top:16px;font-size:.9rem"><button class="lien" type="button" id="autre">Changer d'adresse</button> · <button class="lien" type="button" id="renvoi">Renvoyer le code</button></p>`;
    const f = $("#f-code");
    f.code.focus();
    f.code.addEventListener("input", () => { f.code.value = f.code.value.replace(/\D/g, "").slice(0, 6); if (f.code.value.length === 6) f.requestSubmit(); });
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const b = f.querySelector("button"); occupe(b, true, "Vérification…");
      const r = await api("connexion/code", { mail, code: f.code.value });
      if (!r.ok) { occupe(b, false); f.code.select(); return ($("#err").textContent = r.erreur); }
      await charger();
      location.hash = suite; route();
    });
    $("#autre").onclick = vueConnexion;
    $("#renvoi").onclick = async () => { const r = await api("connexion", { mail }); toast(r.ok ? "Nouveau code envoyé." : r.erreur); };
  }

  // ---------- profil + pièce d'identité ----------
  function vueProfil(accueil) {
    const c = etat.moi.client, communes = Object.keys(etat.cat.zones || {});
    const idOk = ["recue", "validee"].includes(c.identite);
    app.innerHTML = `<main class="wrap vue" style="max-width:46rem">
      <div class="tete"><div><p class="etiquette">${accueil ? "Bienvenue" : "Mon profil"}</p>
        <h1>${accueil ? "Encore deux petites choses" : "Mes informations"}</h1>
        <p class="muted">${accueil ? "Une seule fois : vos coordonnées et votre pièce d'identité, obligatoire pour louer." : "Elles figurent sur vos devis et factures."}</p></div></div>
      <form class="carte" id="f-profil" novalidate style="margin-bottom:20px">
        <h2 style="margin-bottom:18px">1. Vos coordonnées</h2><div class="erreur" id="err1"></div>
        <div class="grille2">
          <label class="champ"><span>Prénom</span><input name="prenom" autocomplete="given-name" required value="${esc(c.prenom)}"></label>
          <label class="champ"><span>Nom</span><input name="nom" autocomplete="family-name" required value="${esc(c.nom)}"></label>
        </div>
        <label class="champ"><span>Téléphone (WhatsApp de préférence)</span><input name="tel" type="tel" autocomplete="tel" inputmode="tel" required value="${esc(c.tel)}" placeholder="0694 00 00 00"></label>
        <label class="champ"><span>Adresse</span><input name="adresse" autocomplete="street-address" required value="${esc(c.adresse)}" placeholder="N°, rue, quartier"></label>
        <label class="champ"><span>Commune</span><input name="commune" list="communes" autocomplete="address-level2" required value="${esc(c.commune)}"></label>
        <datalist id="communes">${communes.map((x) => `<option value="${esc(x)}">`).join("")}<option value="Kourou"><option value="Saint-Laurent-du-Maroni"></datalist>
        <p class="muted" style="font-size:.88rem;margin-bottom:16px">E-mail du compte : ${esc(c.mail)}</p>
        <button class="btn" type="submit">${etat.moi.profil_complet ? "Enregistrer" : "Continuer"}</button>
      </form>
      <section class="carte" id="piece">
        <h2 style="margin-bottom:6px">2. Votre pièce d'identité</h2>
        <p class="muted" style="margin-bottom:18px">Carte d'identité, passeport, permis de conduire ou titre de séjour, en cours de validité. Photo du recto, et du verso pour une carte.</p>
        <div id="piece-etat"></div>
      </section>
      <p class="muted" style="font-size:.85rem;margin-top:18px">Supprimer mon compte et mes données : écrivez à <a href="mailto:contact@arpentguyane.fr">contact@arpentguyane.fr</a>. <a href="/confidentialite.html">Confidentialité</a></p>
    </main>`;
    const f = $("#f-profil");
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const b = f.querySelector("button"); occupe(b, true);
      const r = await api("moi", Object.fromEntries(new FormData(f)));
      occupe(b, false);
      if (!r.ok) return ($("#err1").textContent = r.erreur);
      etat.moi = r; $("#err1").textContent = "";
      toast("Coordonnées enregistrées.");
      if (accueil && ["recue", "validee"].includes(r.client.identite)) { location.hash = "reserver"; return; }
      if (accueil) $("#piece").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    pieceUI(idOk, accueil);
  }
  function pieceUI(idOk, accueil) {
    const c = etat.moi.client, z = $("#piece-etat");
    if (idOk && !pieceUI.refaire) {
      z.innerHTML = `<div class="alerte" style="background:#eef7e4;margin:0"><span>✓ Pièce d'identité ${c.identite === "validee" ? "vérifiée" : "reçue"}.</span><button class="btn small ghost" type="button" id="refaire">Remplacer</button></div>`;
      $("#refaire").onclick = () => { pieceUI.refaire = true; pieceUI(false, accueil); };
      return;
    }
    const pages = [];
    z.innerHTML = `${c.identite === "refusee" ? `<p class="erreur">Pièce refusée : ${esc(c.identite_motif)}. Merci d'en envoyer une nouvelle photo.</p>` : ""}
      <label class="champ"><span>Type de pièce</span><select name="type" id="ptype"><option value="cni">Carte d'identité</option><option value="passeport">Passeport</option><option value="permis">Permis de conduire</option><option value="titre_sejour">Titre de séjour</option></select></label>
      <label class="depot" id="depot"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M6.5 16c.6-1.4 1.6-2 2.5-2s1.9.6 2.5 2M14 10h4M14 13h3"/></svg>
        <b id="depot-t">Prendre en photo le recto</b><small class="muted">ou choisir une photo / un PDF</small>
        <input type="file" accept="image/*,application/pdf" capture="environment" hidden id="fichier"></label>
      <div class="apercus" id="apercus"></div><div class="erreur" id="err2"></div>
      <button class="btn" type="button" id="envoyer" disabled>Envoyer ma pièce d'identité</button>
      <p class="secu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>
        <span>Chiffrée dès réception, visible uniquement par ARPENT, et supprimée automatiquement après vos locations. Elle sert seulement à vérifier votre identité.</span></p>`;
    const inp = $("#fichier");
    inp.addEventListener("change", async () => {
      const file = inp.files[0]; inp.value = "";
      if (!file) return;
      $("#err2").textContent = "";
      try {
        const data = await compresser(file);
        if (pages.length >= 2) pages.shift();
        pages.push(data);
        $("#apercus").innerHTML = pages.map((p, i) => `<figure>${p.startsWith("data:application/pdf") ? `<div class="depot" style="width:150px;height:100px;padding:0">PDF</div>` : `<img src="${p}" alt="">`}<figcaption>${i ? "Verso" : "Recto"}</figcaption></figure>`).join("");
        $("#depot-t").textContent = pages.length === 1 ? "Ajouter le verso (carte d'identité)" : "Reprendre le verso";
        $("#envoyer").disabled = false;
      } catch (e) { $("#err2").textContent = e.message || "Fichier illisible."; }
    });
    $("#envoyer").onclick = async (ev) => {
      if (!etat.moi.profil_complet) { $("#err2").textContent = "Enregistrez d'abord vos coordonnées (étape 1)."; return; }
      const b = ev.currentTarget; occupe(b, true, "Envoi sécurisé…");
      const r = await api("moi/identite", { type: $("#ptype").value, pages });
      occupe(b, false);
      if (!r.ok) return ($("#err2").textContent = r.erreur);
      pieceUI.refaire = false;
      await charger();
      toast("Pièce d'identité reçue, merci !");
      if (accueil) { location.hash = "reserver"; route(); } else pieceUI(true);
    };
  }
  function compresser(file) {
    return new Promise((ok, ko) => {
      if (file.type === "application/pdf") {
        if (file.size > 5.5e6) return ko(new Error("PDF trop lourd (5 Mo maximum)."));
        const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ko(new Error("Lecture impossible.")); return fr.readAsDataURL(file);
      }
      if (!file.type.startsWith("image/")) return ko(new Error("Choisissez une photo ou un PDF."));
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const k = Math.min(1, 2000 / Math.max(im.width, im.height)), cv = document.createElement("canvas");
        cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k);
        cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(u);
        ok(cv.toDataURL("image/jpeg", 0.86));
      };
      im.onerror = () => ko(new Error("Photo illisible (format HEIC ? choisissez « Plus compatible » ou faites une capture)."));
      im.src = u;
    });
  }

  // ---------- tableau de bord ----------
  const ETAPES = ["Demande", "Devis", "Signé", "Caution", "Paiement", "Terminé"];
  const RANG = { nouvelle: 0, examen: 0, devis: 1, signe: 2, caution: 3, paiement: 4, paye: 5 };
  function vueTableau() {
    const m = etat.moi, c = m.client;
    const en = m.demandes.filter((d) => !["annule", "paye"].includes(d.statut)), fin = m.demandes.filter((d) => ["annule", "paye"].includes(d.statut));
    app.innerHTML = `<main class="wrap vue">
      <div class="tete"><div><p class="etiquette">Mon espace</p><h1>Bonjour ${esc(c.prenom)} 🌿</h1>
        <p class="muted">${en.length ? "Suivez vos réservations en cours ci-dessous." : "Prêt pour votre prochain chantier ?"}</p></div>
        <a class="btn" href="#reserver">+ Nouvelle réservation</a></div>
      ${c.identite === "refusee" ? `<div class="alerte"><span>Votre pièce d'identité doit être remplacée.</span><a class="btn small" href="#profil">La remplacer</a></div>` : ""}
      <div class="liste" id="liste">${en.map(carteDemande).join("") || vide()}</div>
      ${fin.length ? `<h2 style="margin:40px 0 16px">Historique</h2><div class="liste">${fin.map(carteDemande).join("")}</div>` : ""}
      ${pied()}</main>`;
    $$("[data-annuler]").forEach((b) => b.addEventListener("click", async () => {
      if (!confirmer(b)) return;
      occupe(b, true);
      const r = await api(`demandes/${b.dataset.annuler}/annuler`, {});
      if (!r.ok) { occupe(b, false); return toast(r.erreur); }
      etat.moi = r; toast("Demande annulée."); vueTableau();
    }));
    if (en.some((d) => ["nouvelle", "devis", "signe", "caution", "paiement"].includes(d.statut))) suivre();
  }
  function confirmer(b) {   // double appui au lieu d'une boîte de dialogue
    if (b.dataset.sur) return true;
    b.dataset.sur = "1"; const t = b.textContent; b.textContent = "Confirmer l'annulation ?";
    setTimeout(() => { delete b.dataset.sur; b.textContent = t; }, 4000);
    return false;
  }
  function suivre() {   // rafraîchit tant qu'une étape automatique est en cours
    clearTimeout(suivre.t);
    suivre.t = setTimeout(async () => {
      if ((location.hash || "#tableau") !== "#tableau" || document.hidden) return suivre();
      const avant = JSON.stringify(etat.moi?.demandes);
      await charger();
      if (etat.moi && JSON.stringify(etat.moi.demandes) !== avant) { vueTableau(); toast("Votre réservation a avancé ✓"); }
      else suivre();
    }, 8000);
  }
  function vide() {
    return `<div class="carte vide"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M8 52h48M14 52V30l18-14 18 14v22"/><path d="M26 52V38h12v14"/></svg>
      <h2>Aucune réservation pour l'instant</h2><p class="muted" style="margin:8px 0 20px">Choisissez vos dates : les machines disponibles s'affichent aussitôt.</p><a class="btn" href="#reserver">Réserver du matériel</a></div>`;
  }
  function carteDemande(d) {
    const cat = etat.cat.machines, noms = d.machines.map((x) => `${x.q > 1 ? x.q + " × " : ""}${(cat.find((m) => m.id === x.id) || {}).court || x.id}`).join(", ");
    const r = RANG[d.statut] ?? -1, annule = d.statut === "annule";
    const dates = d.du === d.au ? jolie(d.du, { weekday: "long", day: "numeric", month: "long" }) : `du ${jolie(d.du)} au ${jolie(d.au)}`;
    let msg = "", acts = "";
    const enLigne = d.total_en_ligne ? ` <small>${eur(d.total_en_ligne)} en ligne</small>` : "";
    switch (d.statut) {
      case "nouvelle": msg = `<span class="spin" style="display:inline-block;vertical-align:-3px;margin-right:8px;width:15px;height:15px"></span>Votre devis se prépare, il arrive dans un instant…`; break;
      case "examen": msg = esc(d.motif || "Benjamin vérifie votre demande et revient vers vous très vite."); break;
      case "devis": msg = `Devis <b>${esc(d.num)}</b> prêt. Signez-le en ligne pour confirmer : 1 minute, depuis votre téléphone.`;
        acts = d.sign_lien ? `<a class="btn" href="${esc(d.sign_lien)}">Lire et signer le devis</a>` : ""; break;
      case "signe": msg = `Devis signé ✓ Dernière étape avant le paiement : la caution de ${eur(d.caution)} par empreinte bancaire Swikly. Rien n'est débité. Le lien vous est aussi envoyé par SMS et par e-mail par Swikly (pensez à regarder dans vos spams).`;
        acts = d.swikly_lien ? `<a class="btn" href="${esc(d.swikly_lien)}" rel="noopener">Déposer la caution</a>` : ""; break;
      case "caution": msg = `Caution déposée ✓ Votre lien de paiement arrive dans un instant.`; break;
      case "paiement": msg = `Tout est prêt ✓ Payez en ligne <b>${eur(d.total_en_ligne)}</b> (2,5 % de remise), ou ${eur(d.total)} à la remise du matériel (carte, sans contact, espèces).`;
        acts = d.paiement_lien ? `<a class="btn" href="${esc(d.paiement_lien)}" rel="noopener">Payer ${eur(d.total_en_ligne)} en ligne</a>` : ""; break;
      case "paye": msg = `Réglé, merci ! ${d.facture ? "Facture " + esc(d.facture) + " envoyée par e-mail (pensez à regarder dans vos spams)." : ""}`; break;
      case "annule": msg = esc(d.motif || "Annulée"); break;
    }
    if (["nouvelle", "examen", "devis", "signe", "caution"].includes(d.statut)) acts += `<button class="lien" type="button" data-annuler="${esc(d.id)}">Annuler</button>`;
    return `<article class="dem${annule ? " annule" : ""}">
      <div class="dem-h"><div class="ph" style="background-image:url(${img(d.machines[0]?.id, 160)})"></div>
        <div><h3>${esc(noms)}</h3><p class="muted" style="font-size:.9rem">${dates} · ${d.livraison ? "livraison à " + esc(d.commune) : "retrait à Rémire-Montjoly"}${d.num ? " · " + esc(d.num) : ""}</p></div>
        <div class="prix">${annule ? `<span class="pastille ko">Annulée</span>` : eur(d.total) + (d.statut !== "paye" ? enLigne : "")}</div></div>
      ${annule ? "" : `<ol class="etapes" aria-label="Avancement">${ETAPES.map((e, i) => `<li class="${i < r || (r === 5 && i === 5) ? "fait" : i === r ? "ici" : ""}">${e}</li>`).join("")}</ol>`}
      <div class="dem-b"><p class="msg">${msg}</p><div class="acts">${acts}</div></div></article>`;
  }
  const pied = () => `<footer class="pied">ARPENT, location de matériel d'espaces verts à Rémire-Montjoly · <a href="tel:+594694292075">0694 29 20 75</a> · <a href="/cgl.html">Conditions de location</a> · <a href="/confidentialite.html">Confidentialité</a></footer>`;

  // ---------- réservation ----------
  function vueReserver() {
    const c = etat.moi.client;
    if (!resa.adresse) { resa.adresse = c.adresse; resa.commune = etat.cat.zones[c.commune] ? c.commune : ""; }
    if (!resa.du) { resa.du = plus(iso(new Date()), 1); resa.au = resa.du; }
    app.innerHTML = `<main class="wrap vue avec-barre"><div class="tete"><div><p class="etiquette">Nouvelle réservation</p><h1>Réservez votre matériel</h1></div></div>
      <div class="resa"><div><ol class="pas" aria-hidden="true"><li></li><li></li><li></li></ol><div id="etape"></div></div>
      <aside class="recap" id="recap" aria-live="polite"></aside></div>${pied()}</main>
      <div class="barre-bas" id="barre"><div class="t" id="barre-t"></div><button class="btn" type="button" id="barre-b">Continuer</button></div>`;
    document.body.appendChild($("#barre"));
    etape(resa.pas);
  }
  function etape(n) {
    resa.pas = n;
    $$(".pas li").forEach((l, i) => l.classList.toggle("on", i < n));
    ({ 1: etapeDates, 2: etapeMachines, 3: etapeChantier })[n]();
    recap();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function etapeDates() {
    const auj = iso(new Date()), n = nbj(resa.du, resa.au);
    $("#etape").innerHTML = `<section class="carte vue"><p class="etiquette">Étape 1 sur 3</p><h2 style="margin-bottom:18px">Quand en avez-vous besoin ?</h2>
      <div class="grille2"><label class="champ"><span>Début</span><input type="date" id="du" min="${auj}" value="${resa.du}"></label>
      <label class="champ"><span>Fin (incluse)</span><input type="date" id="au" min="${resa.du}" value="${resa.au}"></label></div>
      <div class="raccourcis" role="group" aria-label="Durée">${[[1, "1 jour"], [2, "2 jours"], [3, "3 jours"], [7, "1 semaine"], [14, "2 semaines"]].map(([j, t]) =>
        `<button class="puce" type="button" data-j="${j}" aria-pressed="${n === j}">${t}</button>`).join("")}</div>
      <p class="muted" style="font-size:.9rem;margin-bottom:20px">Location à la journée, retrait dès 8 h et retour avant 18 h. Tarif semaine automatique dès 7 jours.</p>
      <div class="erreur" id="err"></div><div class="nav-pas"><span></span><button class="btn" type="button" id="suite">Voir les machines disponibles →</button></div></section>`;
    const du = $("#du"), au = $("#au");
    const maj = () => { $$(".puce").forEach((p) => p.setAttribute("aria-pressed", nbj(resa.du, resa.au) === +p.dataset.j)); au.min = resa.du; recap(); };
    du.onchange = () => { if (!du.value) return; const n0 = nbj(resa.du, resa.au); resa.du = du.value; resa.au = plus(resa.du, Math.max(0, n0 - 1)); au.value = resa.au; resa.libres = null; maj(); };
    au.onchange = () => { if (!au.value) return; resa.au = au.value < resa.du ? resa.du : au.value; au.value = resa.au; resa.libres = null; maj(); };
    $$(".puce").forEach((p) => p.onclick = () => { resa.au = plus(resa.du, +p.dataset.j - 1); au.value = resa.au; resa.libres = null; maj(); });
    const go = async () => {
      if (resa.du < auj) return ($("#err").textContent = "La date de début est passée.");
      if (nbj(resa.du, resa.au) > 90) return ($("#err").textContent = "90 jours au maximum en ligne. Pour plus, écrivez-nous.");
      const b = $("#suite"); occupe(b, true, "Recherche…");
      const r = await api(`dispo?du=${resa.du}&au=${resa.au}`);
      occupe(b, false);
      if (!r.ok) return ($("#err").textContent = r.erreur);
      resa.libres = r.libres;
      for (const id in resa.q) if ((resa.libres[id] || 0) < resa.q[id]) delete resa.q[id];
      etape(2);
    };
    $("#suite").onclick = go; barre("Voir les machines", go);
  }
  function etapeMachines() {
    const cat = etat.cat.machines, L = resa.libres || {};
    const tri = [...cat].sort((a, b) => ((L[b.id] > 0) - (L[a.id] > 0)));
    $("#etape").innerHTML = `<section class="vue"><div class="carte" style="margin-bottom:16px;padding:18px 22px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between">
        <div><p class="etiquette" style="margin:0">Étape 2 sur 3</p><h2>Choisissez vos machines</h2></div>
        <button class="puce" type="button" id="chg">📅 ${resa.du === resa.au ? jolie(resa.du) : jolie(resa.du) + " → " + jolie(resa.au)} · modifier</button></div>
      <div class="machines">${tri.map((m) => {
        const lib = L[m.id] || 0, q = resa.q[m.id] || 0;
        return `<article class="mach${lib ? "" : " prise"}${q ? " choisie" : ""}" data-id="${m.id}">
          <div class="img" style="background-image:url(${img(m.id)})"></div>
          <span class="etat"><i></i>${lib ? "Disponible" : "Déjà en location"}</span>
          <div class="in"><b>${esc(m.nom)}</b><span class="p">${eur(m.j)} / jour · ${eur(m.s)} / semaine</span>
          ${lib ? `<div class="qte"><button type="button" data-m="-1" aria-label="Retirer" ${q ? "" : "disabled"}>−</button><output>${q}</output><button type="button" data-m="1" aria-label="Ajouter" ${q >= lib ? "disabled" : ""}>+</button></div>`
                : `<span class="muted" style="font-size:.85rem;margin-top:auto">Essayez d'autres dates</span>`}</div></article>`;
      }).join("")}</div>
      <div class="erreur" id="err"></div><div class="nav-pas"><button class="btn ghost" type="button" id="ret">← Dates</button><button class="btn" type="button" id="suite">Continuer →</button></div></section>`;
    $$(".mach .qte button").forEach((b) => b.onclick = () => {
      const card = b.closest(".mach"), id = card.dataset.id, lib = L[id] || 0;
      let q = (resa.q[id] || 0) + +b.dataset.m;
      if (q > lib) q = lib;
      if (id === "tracteur" && q) delete resa.q.tracteurgyro;
      if (id === "tracteurgyro" && q) delete resa.q.tracteur;
      if (q <= 0) delete resa.q[id]; else resa.q[id] = q;
      etapeMachines(); recap();
    });
    $("#chg").onclick = $("#ret").onclick = () => etape(1);
    const go = () => { if (!Object.keys(resa.q).length) return ($("#err").textContent = "Ajoutez au moins une machine."); etape(3); };
    $("#suite").onclick = go; barre("Continuer", go);
  }
  function etapeChantier() {
    const zones = Object.keys(etat.cat.zones);
    $("#etape").innerHTML = `<section class="carte vue"><p class="etiquette">Étape 3 sur 3</p><h2 style="margin-bottom:18px">Retrait ou livraison ?</h2>
      <div class="choix2"><label class="opt"><input type="radio" name="liv" value="0" ${resa.livraison ? "" : "checked"}><span><b>Je viens le chercher</b><small>À Rémire-Montjoly, gratuit. Prise en main sur place.</small></span></label>
      <label class="opt"><input type="radio" name="liv" value="1" ${resa.livraison ? "checked" : ""}><span><b>Livraison et reprise</b><small>Chez vous, aller-retour selon la commune.</small></span></label></div>
      <div id="livr" ${resa.livraison ? "" : "hidden"}>
        <label class="champ"><span>Commune du chantier</span><select id="commune"><option value="">Choisir…</option>${zones.map((z) => `<option ${z === resa.commune ? "selected" : ""}>${esc(z)}</option>`).join("")}<option value="Autre" ${resa.commune === "Autre" ? "selected" : ""}>Autre commune (sur devis)</option></select></label>
        <label class="champ"><span>Adresse de livraison</span><input id="adresse" value="${esc(resa.adresse)}" placeholder="N°, rue, quartier, point de repère"></label></div>
      <p class="champ" style="margin-bottom:8px"><span><b>Créneau souhaité</b> <small>(facultatif)</small></span></p>
      <div class="raccourcis" role="group">${["Tôt le matin", "Matin", "Après-midi"].map((x) => `<button class="puce" type="button" data-c="${x}" aria-pressed="${resa.creneau === x}">${x}</button>`).join("")}</div>
      <label class="champ"><span>Vos travaux <small>(facultatif)</small></span><textarea id="travaux" placeholder="Ex. : terrain de 500 m², herbe haute, quelques arbustes à tailler">${esc(resa.travaux)}</textarea></label>
      <div class="erreur" id="err"></div>
      <div class="nav-pas"><button class="btn ghost" type="button" id="ret">← Machines</button><button class="btn" type="button" id="suite">Recevoir mon devis</button></div>
      <p class="muted" style="font-size:.85rem;margin-top:14px">Votre devis arrive dans votre espace et par e-mail en moins d'une minute (pensez à regarder dans vos spams). Vous le signez en ligne, puis caution et paiement.</p></section>`;
    $$("input[name=liv]").forEach((r) => r.onchange = () => { resa.livraison = r.value === "1" && r.checked; $("#livr").hidden = !resa.livraison; recap(); });
    $("#commune").onchange = (e) => { resa.commune = e.target.value; recap(); };
    $("#adresse").oninput = (e) => { resa.adresse = e.target.value; };
    $("#travaux").oninput = (e) => { resa.travaux = e.target.value; };
    $$("[data-c]").forEach((p) => p.onclick = () => { resa.creneau = resa.creneau === p.dataset.c ? "" : p.dataset.c; $$("[data-c]").forEach((x) => x.setAttribute("aria-pressed", resa.creneau === x.dataset.c)); });
    $("#ret").onclick = () => etape(2);
    const go = async () => {
      if (resa.livraison && !resa.commune) return ($("#err").textContent = "Choisissez la commune de livraison.");
      if (resa.livraison && resa.adresse.trim().length < 5) return ($("#err").textContent = "Indiquez l'adresse de livraison.");
      const b = $("#suite"); occupe(b, true, "Envoi…"); occupe($("#barre-b"), true);
      const r = await api("demandes", { machines: Object.entries(resa.q).map(([id, q]) => ({ id, q })), du: resa.du, au: resa.au,
        livraison: resa.livraison, commune: resa.livraison ? resa.commune : etat.moi.client.commune, adresse: resa.livraison ? resa.adresse : "",
        creneau: resa.creneau, travaux: resa.travaux });
      occupe(b, false); occupe($("#barre-b"), false);
      if (!r.ok) { $("#err").textContent = r.erreur; if (/location sur ces dates/.test(r.erreur)) { resa.libres = null; } return; }
      etat.moi = r;
      resa = { du: "", au: "", q: {}, livraison: false, commune: "", adresse: "", creneau: "", travaux: "", libres: null, pas: 1 };
      document.body.querySelector(".barre-bas")?.remove();
      app.innerHTML = `<main class="wrap vue"><div class="carte ok-anim" style="max-width:36rem;margin:0 auto">
        <svg viewBox="0 0 100 100" fill="none" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><circle cx="50" cy="50" r="44" stroke="#c8e66b"/><path d="M30 52l13 13 27-29" stroke="#0d3320"/></svg>
        <h1>Demande envoyée !</h1><p class="muted" style="margin:10px 0 24px">Votre devis se prépare : il apparaît dans votre espace dans quelques secondes, et vous le recevez aussi par e-mail. <b>Pas reçu ? Regardez dans vos spams (courriers indésirables).</b></p>
        <a class="btn" href="#tableau">Suivre ma réservation</a></div></main>`;
      setTimeout(() => { if (location.hash !== "#tableau") location.hash = "tableau"; else route(); }, 2600);
    };
    $("#suite").onclick = go; barre("Recevoir mon devis", go);
  }
  function barre(txt, fn) { const b = $("#barre-b"); if (!b) return; b.textContent = txt; b.onclick = fn; }
  let tEstim;
  function recap() {
    const el = $("#recap"); if (!el) return;
    const items = Object.entries(resa.q);
    const n = resa.du && resa.au ? nbj(resa.du, resa.au) : 0;
    const tete = `<h3>Votre réservation</h3><p style="font-size:.9rem;opacity:.8;margin-bottom:12px">${n ? (resa.du === resa.au ? jolie(resa.du, { weekday: "long", day: "numeric", month: "long" }) : `${jolie(resa.du)} → ${jolie(resa.au)}`) + ` · ${n} jour${n > 1 ? "s" : ""}` : ""}</p>`;
    if (!items.length) { el.innerHTML = tete + `<p class="vide2">Ajoutez des machines : le prix se calcule en direct.</p>`; $("#barre-t").innerHTML = n ? `${n} jour${n > 1 ? "s" : ""}` : ""; return; }
    clearTimeout(tEstim);
    tEstim = setTimeout(async () => {
      const e = await api("estimation", { machines: items.map(([id, q]) => ({ id, q })), du: resa.du, au: resa.au, livraison: resa.livraison, commune: resa.commune });
      if (e.erreur) { el.innerHTML = tete + `<p class="vide2">${esc(e.erreur)}</p>`; return; }
      el.innerHTML = tete + e.lignes.map((l) => `<div class="l"><span>${l.q > 1 ? l.q + " × " : ""}${esc(l.nom)}</span><span>${eur(l.prix)}</span></div>`).join("") +
        (e.livraison ? `<div class="l"><span>Livraison ${esc(e.livraison.commune)}</span><span>${e.livraison.prix == null ? "sur devis" : eur(e.livraison.prix)}</span></div>` : "") +
        `<div class="tot"><span>Total</span><span>${eur(e.total)}</span></div>
        <div class="enligne"><span>Payé en ligne<small>remise de 2,5 %</small></span><span>${eur(e.total_en_ligne)}</span></div>
        ${(() => { const gl = Math.round((e.total - e.total_en_ligne) * 100) / 100, tt = Math.round(((e.economie || 0) + gl) * 100) / 100;
          return tt > 0 ? `<div class="enligne"><span>Vous économisez<small>${e.economie ? eur(e.economie) + " de réductions (durée, packs) + " : ""}${eur(gl)} de remise en ligne</small></span><span>${eur(tt)}</span></div>` : ""; })()}
        <p class="cau">Caution ${eur(e.caution)} par empreinte bancaire Swikly, rien n'est débité. TVA non applicable, art. 294 du CGI.</p>`;
      $("#barre").classList.add("on");
      $("#barre-t").innerHTML = `${eur(e.total)}<small>${eur(e.total_en_ligne)} en ligne</small>`;
    }, 150);
  }

  route();
})();
