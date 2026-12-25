"""ancho.py E N mira [s...]: metros de la pared al asfalto"""
import json,math,sys
from shapely.geometry import Polygon,Point
C=json.load(open('app/public/datos/chunks/indice.json',encoding='utf8'))['asfalto']
def pol(a):
    r=[list(zip(x[::2],x[1::2])) if not isinstance(x[0],(list,tuple)) else x for x in (a if isinstance(a[0],list) else [a])]
    return Polygon(r[0],r[1:]).buffer(0)
P=[pol(a) for a in C]
def ancho(e,n,m,ss=(-4,0,4)):
    f=(math.sin(math.radians(m)),math.cos(math.radians(m))); d=(-f[1],f[0])
    return [next((round(t*.1,1) for t in range(120) if any(p.contains(Point(e+d[0]*s+f[0]*t*.1,n+d[1]*s+f[1]*t*.1)) for p in P)),None) for s in ss]
for q in sys.argv[1:]:
    e,n,m=map(float,q.split(',')); print(q,ancho(e,n,m))
