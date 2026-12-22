"""Embed the public Yandex OAuth client ID before building a release."""
from pathlib import Path
import re
import subprocess

root = Path(__file__).resolve().parents[1]
client_id = input('Публичный ClientID Яндекс OAuth: ').strip()
if not re.fullmatch('[a-fA-F0-9]{32}', client_id):
    raise SystemExit('Ожидается ClientID из 32 шестнадцатеричных символов.')
(root / 'cloud/config.js').write_text(f"window.tempoYandexClientID = '{client_id}'\n", encoding='utf-8')
subprocess.run(['node', 'cloud/test.cjs'], cwd=root, check=True)
for script in ('package.sh', 'windows/build.sh', 'updates/package.sh'):
    subprocess.run(['bash',script], cwd=root, check=True)
subprocess.run(['node','updates/test.cjs'],cwd=root,check=True)
print('Сборки готовы в releases. Перед публикацией проверьте вход на двух устройствах.')
