"""Qué cosa de PATIOS toca el asfalto (con su medida), antes de regenerar."""
import sys,math; sys.argv=['x']; exec(open(__file__.replace('revisar','ancho'),encoding='utf8').read()); sys.path.insert(0,'herramientas')
from muebles_pueblo import PATIOS
from shapely.ops import unary_union
from shapely.affinity import rotate
from shapely.geometry import box
from shapely.affinity import translate
A=unary_union(P); M={p['clave']:p for p in json.load(open('app/public/texturas/props.json',encoding='utf8'))['props']}
for n,q in PATIOS.items():
    m=math.radians(q['mira']); f=(math.sin(m),math.cos(m)); d=(-f[1],f[0]); c=q['centro']; mal=[]
    for k,s,o,g,dt in q['cosas']:
        md=M[k]['medidas']; w=(dt or {}).get('largo',(dt or {}).get('ancho',md['ancho'])) if md['hondo']<1.5 else md['ancho']; h=md['hondo']
        if M[k]['va']=='pared': continue
        x,y=c[0]+d[0]*s+f[0]*o,c[1]+d[1]*s+f[1]*o; r=translate(rotate(box(-w/2,-h/2,w/2,h/2),-(q['mira']+g),origin=(0,0)),x,y); a=r.intersection(A).area/r.area
        if a>.02: mal.append(f'{k}@{s},{o}: {a:.0%}')
    print('MAL' if mal else 'ok ',n,ancho(*c,q['mira'])[1],mal)
