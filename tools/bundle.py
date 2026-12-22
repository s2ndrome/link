"""사이트 전체를 preview.html 한 파일로 묶기:  python3 tools/bundle.py"""
import base64, json, re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
MT = {'.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2'}
uri = lambda p: f"data:{MT[p.suffix]};base64," + base64.b64encode(p.read_bytes()).decode()
css = re.sub(r'url\(\.\./([^)]+)\)', lambda m: f'url({uri(R / m[1])})', (R / 'css/style.css').read_text())
skins = re.findall(r"'(\w+)'", re.search(r'pickThemes: \[(.*?)\]', (R / 'js/config.js').read_text())[1])   # 선택줄에 있는 시안만 담기
css = '\n'.join(l for l in css.split('\n') if not (m := re.match(r'\[data-skin=(\w+)\]\{--tile', l)) or m[1] in skins)
cfg = (R / 'js/config.js').read_text()
ok = lambda p: p.parent.name in skins if 'themes' in p.parts else p.name in cfg if p.parent.name == 'character' else True
used = {str(p.relative_to(R)): uri(p) for e in ('png', 'webp') for p in (R / 'assets').rglob('*.' + e) if ok(p) and p.stem not in ('tile', 'header', 'frame', 'photo', 'btn', 'btn-on', 'letter', 'plate', 'cursor', 'ledge', 'lace', 'ging', 'doily', 'bow')}
used |= {f'assets/gif/{n}.gif': uri(R / f'assets/gif/{n}.gif') for n in ('new', 'my-ribbon', 'my-cat')}
used |= {f: uri(R / f) for f in re.findall(r"^\s*'(assets/[^']+\.gif)'", cfg, re.M)}
h = (R / 'index.html').read_text()
h = re.sub(r'src="(assets/[^"]+)"', lambda m: f'src="{uri(R / m[1])}"', h)
h = h.replace('<link rel="stylesheet" href="css/style.css">', '<style>' + css + '</style>')
h = h.replace('<script src="js/config.js"></script>', '<script>window.ASSETS=' + json.dumps(used) + ';\n' + (R / 'js/config.js').read_text() + '</script>')
h = h.replace('<script src="js/app.js"></script>', '<script>' + (R / 'js/app.js').read_text() + '</script>')
(R / 'preview.html').write_text(h); print('preview.html', len(h) // 1024, 'KB')
