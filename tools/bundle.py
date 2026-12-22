"""사이트 전체를 preview.html 한 파일로 묶기:  python3 tools/bundle.py"""
import base64, json, re, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
MT = {'.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg'}
uri = lambda p: f"data:{MT[p.suffix]};base64," + base64.b64encode(p.read_bytes()).decode()
css = re.sub(r'url\(\.\./([^)]+)\)', lambda m: f'url({uri(R / m[1])})', (R / 'css/style.css').read_text())
cfg = (R / 'js/config.js').read_text()
C = json.loads(cfg[cfg.index('{'):cfg.rindex('}') + 1])
skins = [C['skin']]
css = '\n'.join(l for l in css.split('\n') if not (m := re.match(r'\[data-skin=(\w+)\]\{--tile', l)) or m[1] in skins)
ok = lambda p: p.parent.name in skins if 'themes' in p.parts else p.name in cfg if p.parent.name == 'character' else True
used = {str(p.relative_to(R)): uri(p) for e in ('png', 'webp') for p in (R / 'assets').rglob('*.' + e) if ok(p) and p.stem not in ('tile', 'header', 'frame', 'photo', 'btn', 'btn-on', 'letter', 'plate', 'cursor', 'ledge', 'lace', 'ging', 'doily', 'bow')}
used |= {f'assets/gif/{n}.gif': uri(R / f'assets/gif/{n}.gif') for n in ('new', 'my-ribbon', 'my-cat')}
used |= {f: uri(R / f) for f in re.findall(r'"(assets/[^"]+\.gif)"', cfg)}
tune = f"assets/bgm/{C['bgm'].get('tune') or 'hop'}.mp3"
used[tune] = uri(R / tune)
h = (R / 'index.html').read_text()
h = re.sub(r'<link rel="icon"[^>]*>\n', '', h)
h = re.sub(r'<link rel="preload"[^>]*>\n', '', h)
h = re.sub(r'src="(assets/[^"]+)"', lambda m: f'src="{uri(R / m[1])}"', h)
h = h.replace('<link rel="stylesheet" href="css/style.css">', '<style>' + css + '</style>')
h = re.sub(r'<script>document\.write.*</script>', lambda m: '<script>window.ASSETS=' + json.dumps(used) + ';\n' + cfg + '</script>', h)
i = h.index('<script>\n/* zzun.world'); j = h.index('</script>', i) + 9
h = h[:i] + ''.join('<script>' + (R / f'js/{f}.js').read_text() + '</script>\n' for f in ('letter', 'app')) + h[j:]
(R / 'preview.html').write_text(h); print('preview.html', len(h) // 1024, 'KB')
