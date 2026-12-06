"""Plan step 26: the offline package for the demo laptop.

Writes build/lakenexus-offline-<date>.zip with every file git tracks (so never data/private/, which git
ignores) plus a short START-AICI.txt. Unzipped anywhere, the site works without internet:
- double-click index.html (or present.html), no installation needed; or
- double-click start.bat (needs Python 3.10+) to also get app/ at http://127.0.0.1:8000/app/.
Only the satellite base map needs internet; without it the map shows a grid and every layer still works.

Run:  python pipeline/make_offline_package.py [--out build]
      python pipeline/make_offline_package.py --with-confidential   (demo laptop only: see below)

--with-confidential adds the one private file data/private/confidential.js (the organisers' unpublished
Brateș monitoring, shown only in the Manager and Researcher views). The organisers allowed it in the demo
on condition it is not made public, so that zip is named ...-CONFIDENTIAL.zip and must stay on the demo
laptop: never upload it, attach it to the submission or share it.
Check the result with:  node pipeline/tests/e2e_offline.js <unzipped folder>
"""
from __future__ import annotations

import argparse
import subprocess
import sys
import zipfile
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NEVER = ("data/private/", ".env", "credentials")
PRIVATE_JS = "data/private/confidential.js"   # added only with --with-confidential

START = """PelaNode LakeNexus - copia offline (fara internet)
=================================================

1. Dezarhivati tot folderul (de exemplu pe Desktop). Nu deschideti fisierele direct din zip.
2. Dublu-clic pe index.html: se deschide tabloul de bord, cazul A-17 pe 22 aug 2026.
   - Modul prezentare: present.html (sageti stanga/dreapta, F pentru ecran complet).
   - Limba: meniul EN din dreapta sus (EN, RO, EL, HR, NO, CS).
3. Optional, cu Python 3.10+: dublu-clic pe start.bat -> http://127.0.0.1:8000/
   (aplicatia de date app/ merge doar asa; restul paginilor merg si fara).

Fara internet lipsesc doar: fundalul de harta din satelit (apare o grila, straturile raman),
prognoza "Live" si citirea de imagini noi in "Adauga un lac" (rularea inregistrata Snagov merge).

Pentru a reporni demonstratia de la zero: pe tabloul de bord, butonul "Start the demo again" / "Reia demonstratia"
(sub traseul cazului) sau stergeti datele site-ului din browser.

Ghidul complet: docs/GHID_PORNIRE.md   Scriptul demo: docs/DEMO_SCRIPT.md
Versiune: {version}, facuta pe {made}.
"""


def tracked_files() -> list[str]:
    out = subprocess.run(["git", "ls-files", "-z"], cwd=ROOT, check=True, capture_output=True).stdout
    return [f for f in out.decode("utf-8").split("\0") if f]


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", default=str(ROOT / "build"))
    ap.add_argument("--with-confidential", action="store_true",
                    help="add data/private/confidential.js (demo laptop only; never share that zip)")
    args = ap.parse_args()
    files = tracked_files()
    bad = [f for f in files if any(f.startswith(n) or n in f for n in NEVER)]
    if bad:
        print("Refusing to package private files:", bad, file=sys.stderr)
        return 1
    version = subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    private = ROOT / PRIVATE_JS
    if args.with_confidential and not private.exists():
        print(f"{PRIVATE_JS} not found: run import_pcl_database.py and build_private.py first", file=sys.stderr)
        return 1
    suffix = "-CONFIDENTIAL" if args.with_confidential else ""
    zpath = out_dir / f"lakenexus-offline-{date.today().isoformat()}{suffix}.zip"
    top = "lakewatch"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for f in files:
            z.write(ROOT / f, f"{top}/{f}")
        if args.with_confidential:
            z.write(private, f"{top}/{PRIVATE_JS}")
        z.writestr(f"{top}/START-AICI.txt", START.format(version=version or "?", made=date.today().isoformat()).replace("\n", "\r\n"))
    print(f"{zpath}  ({len(files) + 1} files, {zpath.stat().st_size / 1e6:.1f} MB, version {version})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
