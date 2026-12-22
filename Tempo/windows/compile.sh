set -eu
mkdir -p build/win
python3 - <<'PY'
from pathlib import Path
import struct
images=[(n,Path(f'build/AppIcon.iconset/icon_{n}x{n}.png').read_bytes()) for n in (16,32,128,256)]
with open('build/win/icon.ico','wb') as f:
 f.write(struct.pack('<HHH',0,1,len(images)))
 offset=6+16*len(images)
 for n,data in images:
  f.write(struct.pack('<BBBBHHII',n%256,n%256,0,0,1,32,len(data),offset))
  offset+=len(data)
 for n,data in images:f.write(data)
PY
x86_64-w64-mingw32-windres --codepage=65001 windows/tempo.rc -o build/win/icon.o
x86_64-w64-mingw32-g++ -std=c++17 -Os -s -static -mwindows -municode -Ibuild/sdk/build/native/include windows/main.cpp cloud/Callback.cpp build/win/icon.o -o build/win/Tempo.exe -lole32 -luuid -lshlwapi -lgdi32 -lshell32 -lcomdlg32 -lws2_32 -lwinhttp -lbcrypt -lcrypt32 -ladvapi32
