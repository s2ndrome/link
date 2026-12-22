"""사이트 전체를 preview.html 한 파일로 묶기:  python3 tools/bundle.py"""
import base64, json, re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
MT = {'.png': 'image/png', '.gif': 'image/gif', '.woff2': 'font/woff2'}
uri = lambda p: f"data:{MT[p.suffix]};base64," + base64.b64encode(p.read_bytes()).decode()
css = re.sub(r'url\(\.\./([^)]+)\)', lambda m: f'url({uri(R / m[1])})', (R / 'css/style.css').read_text())
used = {str(p.relative_to(R)): uri(p) for p in (R / 'assets').rglob('*.png') if p.name not in ('tile.png', 'header.png', 'frame.png', 'btn.png', 'btn-on.png', 'letter.png', 'cursor.png')}
used |= {f'assets/gif/{n}.gif': uri(R / f'assets/gif/{n}.gif') for n in ('new',)}
h = (R / 'index.html').read_text()
h = re.sub(r'src="(assets/[^"]+)"', lambda m: f'src="{uri(R / m[1])}"', h)
h = h.replace('<link rel="stylesheet" href="css/style.css">', '<style>' + css + '</style>')
h = h.replace('<script src="js/config.js"></script>', '<script>window.ASSETS=' + json.dumps(used) + ';\n' + (R / 'js/config.js').read_text() + '</script>')
h = h.replace('<script src="js/app.js"></script>', '<script>' + (R / 'js/app.js').read_text() + '</script>')
(R / 'preview.html').write_text(h); print('preview.html', len(h) // 1024, 'KB')
