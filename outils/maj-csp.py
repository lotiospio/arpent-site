#!/usr/bin/env python3
"""Recalcule les empreintes sha256 des <script> en ligne dans la CSP de chaque page.
Sans cela, modifier un script en ligne le fait bloquer par le navigateur."""
import re, hashlib, base64, pathlib, sys
racine = pathlib.Path(__file__).resolve().parent.parent
modifs = 0
for f in racine.rglob("*.html"):
    s = f.read_text(encoding="utf-8")
    m = re.search(r'(<meta http-equiv="Content-Security-Policy" content="[^"]*?script-src \'self\')((?: \'sha256-[^\']+\')*)', s)
    if not m:
        continue
    h = "".join(" 'sha256-%s'" % base64.b64encode(hashlib.sha256(x.encode()).digest()).decode()
                for x in re.findall(r"<script>(.*?)</script>", s, re.S))
    if m.group(2) != h:
        f.write_text(s[:m.start(2)] + h + s[m.end(2):], encoding="utf-8")
        print(f.relative_to(racine)); modifs += 1
sys.exit(1 if modifs and "--check" in sys.argv else 0)
