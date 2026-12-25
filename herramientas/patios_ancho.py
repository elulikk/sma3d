"""ancho.py E N mira [s...]: metros de la pared al asfalto"""
import json,math,sys
from shapely.geometry import Polygon,Point
C=json.load(open('app/public/datos/chunks/indice.json',encoding='utf8'))['asfalto']
def pol(a):
    r=[list(zip(x[::2],x[1::2])) if not isinstance(x[0],(list,tuple)) else x for x in (a if isinstance(a[0],list) else [a])]
    return Polygon(r[0],r[1:]).buffer(0)
P=[pol(a) for a in C]
# donde las calles no cierran una manzana no hay paño de asfalto en el índice: ahí la calzada la pinta el terreno, con el ancho de mundo.json
from shapely.geometry import LineString
from shapely.ops import unary_union
_I=json.load(open('app/public/datos/chunks/indice.json',encoding='utf8')); _en=lambda a: list(zip(a[::2],a[1::2]))
_v=[LineString(_en(p)).buffer(a/2) for t,a,_,p,*_r in json.load(open('app/public/datos/mundo.json',encoding='utf8'))['vias'] if t==0 and a>=5 and abs(p[0])<2000 and abs(p[1])<2000]
_s=unary_union(_v).difference(unary_union([Polygon(_en(m)).buffer(0) for m in _I['manzanas']])); P+=list(getattr(_s,'geoms',[_s]))
def ancho(e,n,m,ss=(-4,0,4)):
    f=(math.sin(math.radians(m)),math.cos(math.radians(m))); d=(-f[1],f[0])
    return [next((round(t*.1,1) for t in range(120) if any(p.contains(Point(e+d[0]*s+f[0]*t*.1,n+d[1]*s+f[1]*t*.1)) for p in P)),None) for s in ss]
for q in sys.argv[1:]:
    e,n,m=map(float,q.split(',')); print(q,ancho(e,n,m))
