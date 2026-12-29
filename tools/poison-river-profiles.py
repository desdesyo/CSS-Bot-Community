# Профили рельефа с отметками Z: node выгружает высоты из layout, PIL рисует.
import json, subprocess
from PIL import Image, ImageDraw, ImageFont
js = """import('./engine/v2/poison-river-layout.mjs').then(L=>{
const x=n=>{const r=L.ZONES[n];return (r.u0+r.u1)/2*0.15-75},z=n=>{const r=L.ZONES[n];return (r.v0+r.v1)/2*0.15-150};
const line=(a,b)=>Array.from({length:401},(_,i)=>{const t=i/400,px=a[0]+(b[0]-a[0])*t,pz=a[1]+(b[1]-a[1])*t;return L.walkHeight(px,pz)});
console.log(JSON.stringify([
['Along the river line (z=0): left gorge -> MID -> right mountain',line([-75,6.8],[75,6.8]),[]],
['T spawn -> B site (left side)',line([x('T'),z('T')],[x('B'),z('B')]),['T -10','B -10']],
['A site -> CT spawn (right side)',line([x('A'),z('A')],[x('CT'),z('CT')]),['A +10','CT +10']],
['T spawn -> A site (south)',line([x('T'),z('T')],[x('A'),z('A')]),['T -10','A +10']],
['B site -> CT spawn (north)',line([x('B'),z('B')],[x('CT'),z('CT')]),['B -10','CT +10']]]))})"""
data = json.loads(subprocess.check_output(['node', '-e', js]))
im = Image.new('RGB', (1200, 1300), 'white'); d = ImageDraw.Draw(im); f = ImageFont.load_default(18)
for k, (title, h, ends) in enumerate(data):
    top = k * 260; Y = lambda v: top + 140 - v * 7
    d.text((20, top + 8), title, fill='black', font=f)
    for v in (-10, 0, 10):
        d.line([(70, Y(v)), (1140, Y(v))], fill=(200, 200, 200)); d.text((20, Y(v) - 10), f'{v:+d}', fill='black', font=f)
    d.line([(70 + i * 1070 / 400, Y(v)) for i, v in enumerate(h)], fill=(150, 90, 30), width=3)
    for i, label in enumerate(ends):
        d.text((75 if i == 0 else 1070, top + 225), label, fill=(0, 0, 160), font=f)
im.save('docs/poison-river-knowledge/evidence/stage1/profiles.png')
