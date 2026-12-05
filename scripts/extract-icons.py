#!/usr/bin/env python3
"""Extrait les icônes Grok Bot du master SVG du backdrop (sans les redessiner).
Chaque groupe est repris tel quel (chemins d'origine), seul le viewBox est recadré."""
import re, sys, pathlib
src = pathlib.Path(sys.argv[1]).read_text()
out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
want = {
  'cube_magenta':'grille-r1-cube_magenta-01', 'drop_violette':'grille-r1-drop_violette-03',
  'drop_bleue':'grille-r1-drop_bleue-05', 'teal':'grille-r2-teal-07', 'orange':'grille-r2-orange-08',
  'pink':'grille-r6-pink-24', 'wordmark':'grille-r1-grokbot-02', 'mark':'grille-r1-grokbot-02',
  'logo-centre':'centre-logo-grokbot-for-your-workspace',
}
def bbox(paths):
    xs=[];ys=[]
    for d in paths:
        n=[float(v) for v in re.findall(r'-?\d+\.?\d*',d)]
        xs+=n[0::2]; ys+=n[1::2]
    return min(xs),min(ys),max(xs),max(ys)
for name,gid in want.items():
    m=re.search(r'<g id="%s" transform="[^"]*">(.*?)</g>'%re.escape(gid),src,re.S)
    body=m.group(1)
    if name=='mark': body=re.findall(r'<path .*?/>',body,re.S)[0]  # 1er tracé = pastille noire
    ds=re.findall(r' d="([^"]*)"',body)
    x0,y0,x1,y1=bbox(ds)
    pad=10
    w=x1-x0+2*pad; h=y1-y0+2*pad
    body=re.sub(r'rgb\(([\d.]+)%, ([\d.]+)%, ([\d.]+)%\)',lambda k:'#%02x%02x%02x'%tuple(round(float(v)*2.55) for v in k.groups()),body)
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0-pad:.2f} {y0-pad:.2f} {w:.2f} {h:.2f}" width="{w:.0f}" height="{h:.0f}" role="img" aria-label="Grok Bot">{body}</svg>'
    (out/f'{name}.svg').write_text(svg)
    print(name,round(w),round(h),len(svg))
