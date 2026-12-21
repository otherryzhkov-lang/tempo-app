"""Keep license copies and the offline license views in sync."""
from pathlib import Path
from html import escape

root = Path(__file__).resolve().parent
license_text = (root / "LICENSE").read_text()
(root / "Tempo-Focus/LICENSE.txt").write_text(license_text)
for filename in ("index.html", "Tempo-Focus/popup.html"):
    path = root / filename
    html = path.read_text()
    start = html.index('<!--license-->') + len('<!--license-->')
    end = html.index('<!--/license-->',start)
    path.write_text(html[:start] + escape(license_text) + html[end:])
