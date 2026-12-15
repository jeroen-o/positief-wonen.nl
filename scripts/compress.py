import os, sys, io
from PIL import Image
root = sys.argv[1]; voor = na = n = 0
for d, _, fs in os.walk(root):
    for f in fs:
        p = os.path.join(d, f); ext = f.lower().rsplit('.', 1)[-1]
        if ext not in ('jpg', 'jpeg', 'png') or os.path.getsize(p) < 120_000: continue
        try:
            im = Image.open(p); im.load()
        except Exception: continue
        orig = os.path.getsize(p); buf = io.BytesIO()
        if im.width > 2000:
            im = im.resize((2000, round(im.height * 2000 / im.width)), Image.LANCZOS)
        if ext in ('jpg', 'jpeg'):
            im.convert('RGB').save(buf, 'JPEG', quality=80, optimize=True, progressive=True)
        else:
            im.save(buf, 'PNG', optimize=True)
        if buf.tell() < orig * 0.9:
            open(p, 'wb').write(buf.getvalue()); voor += orig; na += buf.tell(); n += 1
print(f'{n} afbeeldingen: {voor/1024:.0f} kB -> {na/1024:.0f} kB')
