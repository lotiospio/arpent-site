// Page de retour Smile&Pay : affiche le message selon ?result=success|refused|error|cancel et, si présent, le ticket CB (justificatif).
(function () {
  var p = new URLSearchParams(location.search), r = p.get("result");
  if (r && document.getElementById(r)) {
    document.getElementById("defaut").classList.remove("on");
    document.getElementById(r).classList.add("on");
  }
  var t = p.get("ticket");
  if (r === "success" && t) {
    try {
      var html = decodeURIComponent(escape(atob(t)));
      var doc = new DOMParser().parseFromString(html.replace(/<br\s*\/?>/gi, "\n"), "text/html");
      var box = document.getElementById("ticket");
      box.textContent = (doc.body.textContent || "").trim();
      if (box.textContent) box.style.display = "block";
    } catch (e) {}
  }
})();
