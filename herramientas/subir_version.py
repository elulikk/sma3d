import json,sys
from datetime import date
"""subir_version.py vieja nueva datos.json : sube versión, novedades y ROADMAP. datos: {titulo, cambios, roadmap, quitar}"""
v0,v1,f=sys.argv[1:4]; d=json.load(open(f,encoding='utf8'))
def leer(p): return open(p,encoding='utf8',newline='').read()
def poner(p,s,nl): open(p,'w',encoding='utf8',newline='').write(s.replace('\r\n','\n').replace('\n',nl))
def nlde(s): return '\r\n' if '\r\n' in s else '\n'
for p,k in (('package.json',1),('package-lock.json',2)):
    s=leer(p); assert s.count(f'"version": "{v0}"')>=k; poner(p,s.replace(f'"version": "{v0}"',f'"version": "{v1}"',k),nlde(s))
n={"version":v1,"fecha":date.today().isoformat(),"titulo":d['titulo'],"cambios":d['cambios']}
p='app/cambios.json'; s=leer(p); nl=nlde(s); s=s.replace('\r\n','\n'); assert s.startswith('[\n')
s='[\n'+'\n'.join('  '+l for l in json.dumps(n,ensure_ascii=False,indent=2).split('\n'))+',\n'+s[2:]; json.loads(s); poner(p,s,nl)
p='ROADMAP.md'; s=leer(p); nl=nlde(s); s=s.replace('\r\n','\n'); a='### Avenida San Martín (v0.10, hecho)'; assert s.count(a)==1
for q in d.get('quitar',[]): assert s.count(q)==1,q; s=s.replace(q,'')
poner(p,s.replace(a,d['roadmap']+'\n'+a) if d['roadmap'] else s,nl)
