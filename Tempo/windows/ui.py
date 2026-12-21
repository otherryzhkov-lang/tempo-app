"""Prepare the four-browser Windows guide without changing the macOS assets."""
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
out = root / 'build' / 'win'
out.mkdir(parents=True, exist_ok=True)
html = (root / 'index.html').read_text().replace('<button>Safari</button>', '').replace('Safari, Chrome', 'Chrome')
css = (root / 'style.css').read_text().replace('#browsers:has(button[hidden]) button', '#browsers button')
js = (root / 'app.js').read_text()
start = js.index(' const safari=i===0')
end = js.index('firefox?[',start)
js = js[:start] + ' const firefox=i===3\n const steps=' + js[end:]
js = js.replace("['','chrome','edge','browser']", "['chrome','edge','browser']")
js = re.sub(r"safari\?'[^']*':", '', js)
js = re.sub(r"native\?'[^']*⇧⌘G[^']*':", '', js)
js = js.replace("$('#browsers button').hidden=!native", '').replace('instructions(native?0:1)', 'instructions(0)')
for name, text in [('index.html', html), ('style.css', css), ('app.js', js)]:
    if 'safari' in text.lower():
        raise ValueError(f'Unexpected Safari reference in {name}')
    (out / name).write_text(text)
