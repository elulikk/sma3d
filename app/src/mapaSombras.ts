// Los sombreadores del mapa 3D (mapa3d.ts). `estilo`: 0 Skyrim, 1 dibujado. Los colores van como se ven (sRGB) de punta a punta: nada de esto pasa por la luz del juego.
const COMUN = /* glsl */`
uniform float estilo, hora; uniform sampler2D sat, todo, pueblo; uniform vec3 marco, marcoP;
float az(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ru(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(az(i),az(i+vec2(1,0)),f.x),mix(az(i+vec2(0,1)),az(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*ru(p); p=p*2.03+17.; a*=.5; } return s; }
const vec3 SOL=vec3(-.55,.62,-.56), PAPEL=vec3(.915,.86,.74), TINTA=vec3(.2,.14,.1), BRUMA=vec3(.70,.755,.79);
/** Lo que se pierde en los bordes: bruma en uno, papel en blanco en el otro. */
vec3 borde(vec3 c, vec3 w){ float d=length((w.xz-vec2(200.,0.))*vec2(.92,1.)); float f=smoothstep(5600.,8800.,d+(fb(w.xz*.0009)-.5)*2600.);
  c=mix(c,mix(BRUMA,PAPEL,estilo),f); float a=clamp(distance(w,cameraPosition)/26000.,0.,.45); return mix(c,BRUMA,a*(1.-estilo)); }
`;
const VERT = /* glsl */`varying vec3 w, nn; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; nn=normal; gl_Position=projectionMatrix*viewMatrix*p; }`;

export const SUELO = { vertexShader: VERT, fragmentShader: /* glsl */`varying vec3 w, nn; ${COMUN}
void main(){
  vec3 N=normalize(nn); vec2 g=(w.xz-marco.xy)/marco.z, q=(w.xz-marcoP.xy)/marcoP.z; vec3 foto=texture2D(sat,g).rgb;
  vec2 e=min(q,1.-q); float cerca=smoothstep(0.,.02,min(e.x,e.y)); vec3 via=mix(texture2D(todo,vec2(g.x,1.-g.y)).rgb,texture2D(pueblo,vec2(q.x,1.-q.y)).rgb,cerca);
  float luz=max(0.,dot(N,normalize(SOL))), gris=dot(foto,vec3(.3,.55,.15)), empina=1.-N.y, nieve=smoothstep(1500.,1800.,w.y+(fb(w.xz*.004)-.5)*420.)*smoothstep(.42,.2,empina), grano=fb(w.xz*.03);
  // Skyrim: la foto lavada y fría, con la ladera marcada y nieve arriba
  vec3 ft=pow(foto,vec3(.72)); vec3 a=mix(vec3(dot(ft,vec3(.3,.55,.15))),ft,.5)*.95; a=mix(a,vec3(.42,.43,.38),.3); a=mix(a,vec3(.42,.42,.41)*(.7+grano*.6),smoothstep(.2,.42,empina)*.75); a*=.86+.28*grano; a=mix(a,vec3(.9,.94,.98),nieve);
  a=mix(a,vec3(.62,.61,.58),via.r*.9); a=mix(a,vec3(.6,.52,.41),via.g*.75); a=mix(a,vec3(.2,.31,.36),via.b*.9);
  a*=mix(vec3(.50,.58,.70),vec3(1.32,1.25,1.12),smoothstep(.12,.92,luz));
  // Dibujado: aguada sobre papel, curvas de nivel y rayado en la sombra
  float bosque=smoothstep(.30,.17,gris)*(1.-nieve); vec3 b=PAPEL*(.95+.1*grano); b=mix(b,vec3(.70,.70,.48),bosque*.75); b=mix(b,vec3(.76,.68,.55),smoothstep(.16,.36,empina)*.7); b=mix(b,vec3(.97,.95,.89),nieve);
  float s=w.y/50., f=fwidth(s), c=abs(fract(s-.5)-.5)/max(f,1e-4); b=mix(b,TINTA,(1.-smoothstep(.4,1.4,c))*.22*smoothstep(.5,.12,f));
  float sombra=smoothstep(.62,.12,luz), r=(w.x+w.z*.55+ru(w.xz*.012)*14.)/15., fr=fwidth(r), raya=smoothstep(1.-.5*sombra,1.,abs(fract(r)-.5)*2.)*sombra*.4*smoothstep(.6,.2,fr); b=mix(b,TINTA,raya); b*=mix(1.,.83,sombra);
  float calle=max(via.r,via.g*.85), filo=smoothstep(.12,.4,calle)-smoothstep(.55,.9,calle); b=mix(b,vec3(.975,.945,.86),smoothstep(.45,.85,calle)); b=mix(b,TINTA,filo*.5); b=mix(b,vec3(.42,.60,.62),smoothstep(.3,.8,via.b));
  gl_FragColor=vec4(borde(mix(a,b,estilo),w),1.);
}` };

export const AGUA = { vertexShader: VERT, fragmentShader: /* glsl */`varying vec3 w, nn; ${COMUN}
void main(){
  vec3 V=normalize(cameraPosition-w); float o1=ru(w.xz*.02+hora*.25), o2=ru(w.xz*vec2(.055,.03)-hora*.3), d=distance(w,cameraPosition), fino=smoothstep(7000.,1200.,d);
  vec3 N=normalize(vec3((o1-.5)*.22*fino,1.,(o2-.5)*.22*fino)); float fr=pow(1.-max(0.,dot(N,V)),3.); vec3 H=normalize(V+normalize(SOL));
  vec3 a=mix(vec3(.12,.225,.275),vec3(.58,.68,.74),fr*.9+.08*fb(w.xz*.0016+hora*.01)); a+=pow(max(0.,dot(N,H)),90.)*.35;
  float s=(w.z+ru(w.xz*vec2(.004,.01))*70.)/46., f=fwidth(s), l=1.-smoothstep(.02,.02+max(f,.03)*1.3,abs(fract(s)-.5)); vec3 b=mix(vec3(.60,.73,.72),vec3(.68,.78,.75),fb(w.xz*.002));
  b=mix(b,vec3(.24,.40,.44),l*.5*step(.52,ru(vec2(w.x*.006,floor(s)*7.3)))*smoothstep(.45,.15,f));
  gl_FragColor=vec4(borde(mix(a,b,estilo),w),1.);
}` };

export const CASAS = { vertexShader: /* glsl */`attribute vec3 color; varying vec3 w, cc; void main(){ cc=color; vec4 p=vec4(position,1.);
  #ifdef USE_INSTANCING
  cc=vec3(position.y/36., fract(instanceMatrix[3].x*.37), 0.); p=instanceMatrix*p;
  #endif
  p=modelMatrix*p; w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`, fragmentShader: /* glsl */`varying vec3 w, cc; ${COMUN}
void main(){
  vec3 N=normalize(cross(dFdx(w),dFdy(w))); if(dot(N,cameraPosition-w)<0.) N=-N; float luz=max(0.,dot(N,normalize(SOL))), techo=smoothstep(.35,.6,N.y); vec3 a, b;
  #ifdef ARBOL
  a=mix(vec3(.10,.15,.13),vec3(.23,.29,.21),cc.x*.7+cc.y*.3)*(.7+.7*luz); b=mix(vec3(.50,.54,.33),vec3(.66,.67,.44),cc.y); b*=mix(.72,1.06,smoothstep(.1,.6,luz));
  #else
  vec3 c=pow(max(cc,0.),vec3(1./2.2)); float g=dot(c,vec3(.33)); a=mix(vec3(g),c,.75)*mix(vec3(.68,.74,.84),vec3(1.4,1.32,1.17),smoothstep(0.,.85,luz));
  b=mix(vec3(.95,.90,.78),mix(vec3(.72,.36,.24),vec3(.55,.52,.50),smoothstep(.02,-.04,c.r-c.b)),techo); b=mix(b,c,.18)*mix(.72,1.04,smoothstep(0.,.7,luz));
  #endif
  gl_FragColor=vec4(borde(mix(a,b,estilo),w),1.);
}` };

export const NUBES = { vertexShader: VERT, fragmentShader: /* glsl */`varying vec3 w, nn; uniform float capa; ${COMUN}
void main(){
  float d=length((w.xz-vec2(200.,0.))*vec2(.92,1.)), n=fb(w.xz*.00042+vec2(hora*.006,capa*9.)+fb(w.xz*.0011-hora*.004)*.7);
  float a=smoothstep(4300.,8600.,d+(n-.5)*3800.)*smoothstep(.28,.62,n+smoothstep(7000.,10500.,d)*.5); gl_FragColor=vec4(mix(vec3(.66,.72,.765),vec3(.90,.925,.94),smoothstep(.35,.75,n)),a*.62);
}` };

/** El final: el contorno a tinta sale de los saltos de profundidad, y encima va el papel. */
export const POS = { vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: /* glsl */`varying vec2 v; uniform sampler2D imagen, hondo; uniform vec2 px; ${COMUN}
float p(vec2 o){ return 1.-texture2D(hondo,v+o*px).r; }
void main(){
  vec3 c=texture2D(imagen,v).rgb; float vi=smoothstep(.45,1.05,length((v-.5)*vec2(1.15,1.05)));
  if(estilo>.5){
    float m=p(vec2(0)), l=max(abs(p(vec2(1,0))+p(vec2(-1,0))-2.*m),abs(p(vec2(0,1))+p(vec2(0,-1))-2.*m))/max(m,1e-6); vec2 s=v/px; float tiembla=.7+.6*ru(s*.06);
    float papel=smoothstep(.0,.12,distance(c,PAPEL)); c=mix(c,TINTA,smoothstep(.0035,.013,l)*.72*tiembla*papel);
    float g=fb(s*.35)*.6+fb(s*.02)*.4; c*=.9+.19*g; c=mix(c,vec3(.55,.40,.24),vi*.45);
  } else { c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.92); c=c*c*(3.-2.*c)*.45+c*.55; c*=1.-vi*.5; }
  gl_FragColor=vec4(c,1.);
}` };
