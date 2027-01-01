/**
 * Tirarse en paracaídas: un avión cruza sobre el pueblo, se salta cuando uno quiere, se cae dirigiéndose, se abre el paracaídas y se planea hasta el piso.
 * Fácil a propósito, nada realista. No sabe nada de three.js, así se puede probar solo.
 */
export type Fase = 'avion' | 'libre' | 'planeo' | 'piso';
export interface MandoSalto { adelante: number; costado: number; /** Bajar más rápido. */ apurar: boolean; /** Saltar del avión o abrir el paracaídas. */ accion: boolean }
export interface Terreno {
  /** Piso o agua, lo que esté más arriba. */ suelo(x: number, z: number): number; adentro(x: number, z: number): boolean;
  /** El lugar libre más cercano a un punto, para no caer en un techo o en el agua. */ seguro(x: number, z: number): { x: number; z: number };
}

export const AVION = { vel: 60, alto: 750, /** Metros antes del centro del pueblo donde aparece, y después donde hace saltar sí o sí. */ antes: 1700, despues: 1300, sobre: 250 };
export const CAIDA = { baja: 45, pique: 75, avanza: 25, costado: 18 };
export const PLANEO = { vel: 11, baja: 6, rapido: 18, bajaRapido: 8, frenado: 4.5, bajaFrenado: 3.5, pique: 16, /** Radianes por segundo. */ dobla: 1.4 };
/** A esta altura se abre solo. */ export const SOLO = 130;
/** La llegada al entrar al juego: desde qué altura, y cuánto puede apartarse del punto de caída (se achica hasta cero antes de tocar el piso). */
export const LLEGADA = { alto: 380, tope: 60, porMetro: 0.25, ultimos: 8 };
/** La cadera, desde los pies. */ export const CADERA = 1;

const hacia = (de: number, a: number, k: number) => de + (a - de) * k;

export class Salto {
  fase: Fase = 'piso'; x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0;
  /** Hacia dónde mira el que salta, con la misma medida que `Jugador.giro`. */ rumbo = 0;
  /** Segundos en la fase. */ t = 0;
  readonly avion = { x: 0, y: 0, z: 0, rumbo: 0, recorrido: 0 };
  private destino?: { x: number; z: number }; private falta = 0;
  private meta?: { x: number; z: number };

  constructor(private terreno: Terreno) {}

  get vel() { return Math.hypot(this.vx, this.vy, this.vz); }
  /** Metros desde los pies hasta el piso. */ get alto() { return this.y - CADERA - this.terreno.suelo(this.x, this.z); }

  /** El avión sale desde el oeste, del lado del lago, y pasa cerca de (cx, cz). `azar` de 0 a 1, para que no sea siempre igual. */
  empezar(cx: number, cz: number, azar: () => number = Math.random) {
    const a = this.avion, h = -Math.PI / 2 + (azar() - 0.5) * 1.1, fx = -Math.sin(h), fz = -Math.cos(h);
    const px = cx + (azar() - 0.5) * 400, pz = cz + (azar() - 0.5) * 400;
    a.rumbo = h; a.recorrido = 0; a.x = px - fx * AVION.antes; a.z = pz - fz * AVION.antes;
    // A la altura de siempre sobre el pueblo, o más si en el camino hay un cerro
    let y = this.terreno.suelo(cx, cz) + AVION.alto;
    for (let d = 0; d <= AVION.antes + AVION.despues; d += 100) { const x = a.x + fx * d, z = a.z + fz * d; if (this.terreno.adentro(x, z)) y = Math.max(y, this.terreno.suelo(x, z) + AVION.sobre); }
    a.y = y; this.fase = 'avion'; this.t = 0; this.destino = this.meta = undefined; this.seguirAvion(); this.rumbo = h;
  }

  /** La llegada: ya en el aire sobre (x, z), y se cae ahí sí o sí. Se puede correr un poco, pero el piso es en ese punto, haya o no cargado lo de abajo. */
  llegar(x: number, z: number, rumbo: number) {
    this.meta = { x, z }; this.destino = undefined; const a = this.avion, y = this.terreno.suelo(x, z) + LLEGADA.alto + CADERA;
    a.rumbo = rumbo; a.recorrido = AVION.antes; a.x = x; a.z = z; a.y = y + 3; // el avión sigue de largo, a la vista
    this.fase = 'libre'; this.t = 0; this.x = x; this.z = z; this.y = y; this.vx = this.vz = 0; this.vy = -20; this.rumbo = rumbo;
  }
  /** Si está bajando en la llegada. */ get llegando() { return !!this.meta && this.fase !== 'piso'; }

  private seguirAvion() {
    const a = this.avion; this.x = a.x; this.y = a.y; this.z = a.z; this.vx = -Math.sin(a.rumbo) * AVION.vel; this.vz = -Math.cos(a.rumbo) * AVION.vel; this.vy = 0;
  }

  /** Un cuadro. `giro`: para dónde mira la cámara. Devuelve cuánto hay que girarla (doblando con el paracaídas). */
  paso(m: MandoSalto, giro: number, dt: number): number {
    const a = this.avion; this.t += dt;
    if (this.fase !== 'piso') { a.x -= Math.sin(a.rumbo) * AVION.vel * dt; a.z -= Math.cos(a.rumbo) * AVION.vel * dt; a.recorrido += AVION.vel * dt; } // el avión sigue su camino
    if (this.fase === 'avion') {
      this.seguirAvion();
      if (m.accion || a.recorrido > AVION.antes + AVION.despues || !this.terreno.adentro(a.x, a.z)) { this.fase = 'libre'; this.t = 0; this.y -= 3; this.rumbo = giro; }
      return 0;
    }
    if (this.fase === 'piso') return 0;
    let dobla = 0;
    if (this.fase === 'libre') {
      const f = m.apurar ? 0.5 : 1, fx = -Math.sin(giro), fz = -Math.cos(giro), k = 1 - Math.exp(-dt * 1.8);
      const va = m.adelante * CAIDA.avanza * f, lado = m.costado * CAIDA.costado * f;
      this.vx = hacia(this.vx, fx * va - fz * lado, k); this.vz = hacia(this.vz, fz * va + fx * lado, k);
      this.vy = hacia(this.vy, -(m.apurar ? CAIDA.pique : CAIDA.baja), 1 - Math.exp(-dt * 1.1));
      this.girar(giro, 6 * dt);
      if ((m.accion && this.t > 0.6) || this.alto < SOLO) { this.fase = 'planeo'; this.t = 0; }
    } else {
      dobla = -m.costado * 1.2 * dt;
      this.girar(giro + dobla, PLANEO.dobla * dt);
      const v = m.adelante > 0.3 ? PLANEO.rapido : m.adelante < -0.3 ? PLANEO.frenado : PLANEO.vel;
      const baja = m.apurar ? PLANEO.pique : m.adelante > 0.3 ? PLANEO.bajaRapido : m.adelante < -0.3 ? PLANEO.bajaFrenado : PLANEO.baja;
      const k = 1 - Math.exp(-dt * 2.5); // al abrirse frena de un tirón
      this.vx = hacia(this.vx, -Math.sin(this.rumbo) * v, k); this.vz = hacia(this.vz, -Math.cos(this.rumbo) * v, k); this.vy = hacia(this.vy, -baja, k);
    }
    const x = this.x + this.vx * dt, z = this.z + this.vz * dt;
    if (this.terreno.adentro(x, z)) { this.x = x; this.z = z; }
    this.y += this.vy * dt;
    const alto = this.alto;
    if (this.meta) this.sujetar(m, alto, dt); else if (alto < 45) this.arrimar(dt);
    if (this.alto <= 0) this.aterrizar();
    return dobla;
  }

  /** En la llegada: sin tocar nada vuelve sobre el punto, y nunca se aleja más que lo que deja la altura. */
  private sujetar(m: MandoSalto, alto: number, dt: number) {
    const c = this.meta!; let dx = this.x - c.x, dz = this.z - c.z; if (!m.adelante && !m.costado) { const k = Math.exp(-dt * 0.8); dx *= k; dz *= k; }
    const tope = Math.max(0, Math.min(LLEGADA.tope, (alto - LLEGADA.ultimos) * LLEGADA.porMetro)), l = Math.hypot(dx, dz), k = l > tope ? tope / l : 1; this.x = c.x + dx * k; this.z = c.z + dz * k;
  }

  private girar(a: number, tope: number) { const d = Math.atan2(Math.sin(a - this.rumbo), Math.cos(a - this.rumbo)); this.rumbo += Math.max(-tope, Math.min(tope, d)); }

  /** Cerca del piso, si abajo hay un techo o agua, se corre hacia un lugar libre que esté cerca. */
  private arrimar(dt: number) {
    if ((this.falta -= dt) <= 0) { this.falta = 0.3; this.destino = this.terreno.seguro(this.x, this.z); }
    const d = this.destino; if (!d) return; const dx = d.x - this.x, dz = d.z - this.z, l = Math.hypot(dx, dz);
    if (l < 0.3 || l > 60) return; const k = Math.min(1, (8 * dt) / l); this.x += dx * k; this.z += dz * k;
  }

  private aterrizar() {
    const d = this.meta ?? this.terreno.seguro(this.x, this.z); this.x = d.x; this.z = d.z;
    this.fase = 'piso'; this.t = 0; this.y = this.terreno.suelo(this.x, this.z) + CADERA; this.vx = this.vy = this.vz = 0;
  }
}
