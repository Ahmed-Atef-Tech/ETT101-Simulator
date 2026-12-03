# Cuts Noto Naskh Arabic and Amiri down to the letters used by the remembrance message (src/ui/remember.js),
# so the two fonts add a few KB to the page instead of ~370 KB. Run after changing the message's words:
#   python3 tools/remember_fonts.py      (needs: pip install fonttools brotli; npm install for the source fonts)
# Both fonts are SIL OFL 1.1 with no Reserved Font Name, so cut-down copies may keep their names.
import subprocess, sys, os
text = open('src/ui/remember.js', encoding='utf-8').read()
chars = ''.join(sorted(set(c for c in text if ord(c) >= 0x0600) | set(' .,:;«»()،؛'))) 
src = {'naskh': ('noto-naskh-arabic', [400, 500, 600]), 'amiri': ('amiri', [400, 700])}
os.makedirs('src/assets/fonts', exist_ok=True)
for short, (pkg, weights) in src.items():
    for w in weights:
        f = f'node_modules/@fontsource/{pkg}/files/{pkg}-arabic-{w}-normal.woff2'
        out = f'src/assets/fonts/{short}-{w}.woff2'
        subprocess.run([sys.executable, '-m', 'fontTools.subset', f, f'--text={chars}', '--flavor=woff2',
                        '--layout-features=*', '--no-hinting', f'--output-file={out}'], check=True)
        print(out, os.path.getsize(out), 'bytes')
