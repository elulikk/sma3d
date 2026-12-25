// Baja los triángulos de una malla cuidando costuras y normales. Lo usa modelos_patio.py: entra y sale por la consola, en JSON.
import { MeshoptSimplifier as S } from 'three/addons/libs/meshopt_simplifier.module.js';
let t = ''; for await (const c of process.stdin) t += c;
const { v, a, i, n } = JSON.parse(t); await S.ready; // a: normal y uv de cada vértice; n: cuántos triángulos quedan
const [r, error] = S.simplifyWithAttributes(new Uint32Array(i), new Float32Array(v), 3, new Float32Array(a), 5, [0.35, 0.35, 0.35, 1, 1], null, Math.min(n * 3, i.length), 0.05, ['Prune']);
process.stdout.write(JSON.stringify({ i: [...r], error }));
