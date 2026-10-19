import type {
  Ajustes, Comprador, Datos, DocKey, EstadoDoc, Loteo, Lote, ManzanaLayout, MedioPago, Moneda, Movimiento, Pago, Plan,
} from '../types';
import { crearIndiceCAC, derivar, importeCuota, interesMora, vencimientoCuota } from '../lib/calc';
import { aISO, diffDias, fechaEnMes, mesDe, sumarDias, sumarMeses } from '../lib/fechas';

export const VERSION_DATOS = 1;

// ---------- PRNG determinístico ----------
function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOMBRES_M = ['Martín', 'Diego', 'Gustavo', 'Ramiro', 'Sebastián', 'Facundo', 'Mauricio', 'Hernán', 'Cristian', 'Leandro', 'Matías', 'Germán', 'Pablo', 'Federico', 'Rodrigo', 'Nicolás', 'Emiliano', 'Julio', 'Walter', 'Marcelo', 'Esteban', 'Claudio', 'Ariel', 'Lucas', 'Gonzalo', 'Iván'];
const NOMBRES_F = ['Carolina', 'Mariana', 'Florencia', 'Silvia', 'Verónica', 'Natalia', 'Romina', 'Paula', 'Valeria', 'Lorena', 'Gabriela', 'Soledad', 'Andrea', 'Daniela', 'Cecilia', 'Julieta', 'Marcela', 'Noelia', 'Karina', 'Analía', 'Mercedes', 'Brenda'];
const APELLIDOS = ['Guaymás', 'Cardozo', 'Colque', 'Choque', 'Figueroa', 'Gutiérrez', 'Villagra', 'Aramayo', 'Zerpa', 'Mamaní', 'Tapia', 'Burgos', 'Ibarra', 'Lamas', 'Saravia', 'Chocobar', 'Villafañe', 'Quipildor', 'Cabana', 'Arias', 'Nieva', 'Segura', 'Rueda', 'Carrizo', 'Pistán', 'Barrionuevo', 'Alancay', 'Peñalva', 'Sarmiento', 'Montellano', 'Vilte', 'Moya', 'Lávaque', 'Ovejero', 'Cornejo', 'Toledo', 'Fernández', 'Álvarez', 'Sosa', 'Herrera', 'Medina', 'Aguirre', 'Rojas', 'Paz', 'Soria', 'Cuellar', 'Yapura', 'Liendro', 'Escalante', 'Ontiveros'];
const CALLES = ['Mitre', 'Av. Belgrano', 'Los Cebiles', 'Pasaje Los Lapachos', 'Güemes', 'Av. Bolivia', 'España', 'Alvarado', 'Las Tipas', 'Urquiza', 'Santiago del Estero', 'Av. Entre Ríos', 'Los Algarrobos', 'Deán Funes', 'Zuviría'];
const LOCALIDADES = ['Salta', 'Salta', 'Salta', 'Cerrillos', 'La Caldera', 'San Lorenzo', 'Rosario de Lerma', 'Vaqueros', 'Campo Quijano', 'Jujuy'];

function cuilDe(dni: number, mujer: boolean): string {
  const pre = mujer ? 27 : 20;
  const base = `${pre}${String(dni).padStart(8, '0')}`;
  const mult = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const s = base.split('').reduce((acc, c, i) => acc + Number(c) * mult[i], 0);
  let dv = 11 - (s % 11);
  let pfx = pre;
  if (dv === 11) dv = 0;
  if (dv === 10) { pfx = 23; dv = mujer ? 4 : 9; }
  return `${pfx}-${String(dni).padStart(8, '0')}-${dv}`;
}
const fmtDni = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

// ---------- Definición de loteos ----------
interface Spec {
  loteo: Loteo;
  frente: number; fondo: number; precioM2: number; redondeo: number;
  ventas: number; escriturados: number; reservas: number[]; mesesAtras: number;
  monedaPlan: (r: () => number) => { moneda: Moneda; cac: boolean };
  cuotasOpc: number[];
}

function posiciones(cols: number, rows: number, espacios: { col: number; row: number }[]): { col: number; row: number }[] {
  const out: { col: number; row: number }[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      if (!espacios.some((e) => e.col === c && e.row === r)) out.push({ col: c, row: r });
  return out;
}

function armarLoteo(base: Omit<Loteo, 'manzanas'>, lotesPorManzana: number, cantidad: number): Loteo {
  const pos = posiciones(base.cols, base.rows, base.espacios);
  const manzanas: ManzanaLayout[] = [];
  for (let i = 0; i < cantidad; i++) manzanas.push({ letra: String.fromCharCode(65 + i), lotes: lotesPorManzana, col: pos[i].col, row: pos[i].row });
  return { ...base, manzanas };
}

export function generarDatos(hoy: string = aISO(new Date())): Datos {
  const rnd = mulberry32(20261018);
  const int = (a: number, b: number) => Math.floor(rnd() * (b - a + 1)) + a;
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)];
  const chance = (p: number) => rnd() < p;
  const shuffle = <T,>(arr: T[]): T[] => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const diaHoy = Number(hoy.slice(8, 10));
  const mesHoy = mesDe(hoy);

  const ajustes: Ajustes = { usdArs: 1480, moraMensual: 3, diasGracia: 5, cacProyectado: 2.2, monedaVista: 'ARS', proxRecibo: 1 };

  // CAC simulado: variación mensual histórica
  const cac: Record<string, number> = {};
  for (let i = 42; i >= 0; i--) cac[sumarMeses(mesHoy, -i)] = Math.round((1.5 + rnd() * 1.6) * 10) / 10;

  const specs: Spec[] = [
    {
      loteo: armarLoteo({
        id: 'va', nombre: 'Valle Aurora', localidad: 'Cerrillos, Salta', monedaLista: 'USD',
        descripcion: 'Loteo residencial con cordón cuneta, red de agua y plaza central.',
        entrega: sumarDias(hoy, 150), cols: 3, rows: 3, espacios: [{ col: 1, row: 1, label: 'Plaza central' }],
      }, 15, 8),
      frente: 10, fondo: 28, precioM2: 68, redondeo: 100,
      ventas: 32, escriturados: 5, reservas: [-4, 2, 3, 5, 9, 12], mesesAtras: 17,
      monedaPlan: (r) => (r() < 0.8 ? { moneda: 'USD', cac: false } : { moneda: 'ARS', cac: true }),
      cuotasOpc: [12, 24, 36, 36, 48, 60],
    },
    {
      loteo: armarLoteo({
        id: 'cs', nombre: 'Cardones del Sur', localidad: 'La Caldera, Salta', monedaLista: 'ARS',
        descripcion: 'Lotes en pesos con ajuste CAC. Servicios de luz y agua en ejecución.',
        entrega: sumarDias(hoy, 75), cols: 3, rows: 2, espacios: [{ col: 1, row: 1, label: 'Espacio verde' }],
      }, 16, 5),
      frente: 10, fondo: 30, precioM2: 98000, redondeo: 100000,
      ventas: 22, escriturados: 2, reservas: [-1, 1, 6, 10, 13], mesesAtras: 13,
      monedaPlan: (r) => (r() < 0.92 ? { moneda: 'ARS', cac: true } : { moneda: 'USD', cac: false }),
      cuotasOpc: [12, 24, 24, 36, 48],
    },
    {
      loteo: armarLoteo({
        id: 'mq', nombre: 'Mirador de la Quebrada', localidad: 'San Lorenzo, Salta', monedaLista: 'USD',
        descripcion: 'Lotes amplios con vista a las sierras. Lanzamiento reciente.',
        entrega: sumarDias(hoy, 330), cols: 3, rows: 2, espacios: [],
      }, 10, 6),
      frente: 15, fondo: 35, precioM2: 58, redondeo: 100,
      ventas: 12, escriturados: 0, reservas: [4, 7, 14, 2], mesesAtras: 5,
      monedaPlan: (r) => (r() < 0.55 ? { moneda: 'USD', cac: false } : { moneda: 'ARS', cac: true }),
      cuotasOpc: [24, 36, 48, 60],
    },
  ];

  // ---------- Lotes ----------
  const lotes: Lote[] = [];
  for (const s of specs) {
    s.loteo.manzanas.forEach((mz, mi) => {
      const arriba = Math.ceil(mz.lotes / 2);
      for (let n = 1; n <= mz.lotes; n++) {
        const fila = n <= arriba ? 0 : 1;
        const idxFila = fila === 0 ? n - 1 : n - arriba - 1;
        const largoFila = fila === 0 ? arriba : mz.lotes - arriba;
        const esquina = idxFila === 0 || idxFila === largoFila - 1;
        const frente = s.frente + (esquina ? 2 : 0) + (chance(0.15) ? 1 : 0);
        const fondo = s.fondo + int(-1, 2);
        const superficie = frente * fondo;
        const perimetro = mi % 3 === 0 ? 1.04 : 1;
        const precio = Math.round((superficie * s.precioM2 * (esquina ? 1.08 : 1) * perimetro) / s.redondeo) * s.redondeo;
        lotes.push({
          id: `${s.loteo.id}-${mz.letra}${n}`, loteoId: s.loteo.id, manzana: mz.letra, numero: n,
          superficie, frente, fondo, esquina, precio, estado: 'disponible',
        });
      }
    });
  }

  // ---------- Selección de lotes vendidos (por etapas: primeras manzanas se venden antes) ----------
  const planesTmp: { lote: Lote; spec: Spec; escriturado: boolean }[] = [];
  for (const s of specs) {
    const delLoteo = lotes.filter((l) => l.loteoId === s.loteo.id);
    const orden = [...delLoteo]
      .map((l) => ({ l, k: (l.manzana.charCodeAt(0) - 65) * 0.9 + rnd() * 5 }))
      .sort((a, b) => a.k - b.k)
      .map((x) => x.l);
    const elegidos = orden.slice(0, s.ventas);
    elegidos.forEach((l, i) => planesTmp.push({ lote: l, spec: s, escriturado: i < s.escriturados }));
  }

  // ---------- Compradores ----------
  const NC = 45;
  const compradores: Comprador[] = [];
  const usados = new Set<string>();
  for (let i = 0; i < NC; i++) {
    const mujer = chance(0.45);
    let nombre = '', apellido = '';
    do { nombre = pick(mujer ? NOMBRES_F : NOMBRES_M); apellido = pick(APELLIDOS); } while (usados.has(nombre + apellido));
    usados.add(nombre + apellido);
    const dni = int(17_500_000, 43_900_000);
    const loc = pick(LOCALIDADES);
    compradores.push({
      id: `c${String(i + 1).padStart(2, '0')}`,
      nombre: `${apellido}, ${nombre}`,
      dni: fmtDni(dni),
      cuil: cuilDe(dni, mujer),
      telefono: `(387) 15-${int(400, 699)}-${String(int(0, 9999)).padStart(4, '0')}`,
      email: `${sinTildes(nombre)}.${sinTildes(apellido)}${int(1, 99)}@example.com`,
      domicilio: `${pick(CALLES)} ${int(20, 2400)}, ${loc}`,
      alta: hoy,
      docs: { dni: 'recibido', cuil: 'recibido', domicilio: 'recibido', estadoCivil: 'recibido', boleto: 'recibido', fondos: 'recibido' },
    });
  }

  // ---------- Planes ----------
  const planes: Plan[] = [];
  const mesesPorLoteo = new Map<string, number[]>();
  const ordenCompradores = shuffle(compradores.map((c) => c.id));
  const asignaciones = shuffle(planesTmp);
  asignaciones.forEach((pt, i) => {
    const { lote, spec } = pt;
    const compradorId = i < NC ? ordenCompradores[i] : pick(compradores.slice(0, 30)).id;
    // fecha de la venta
    let mesesAtras: number;
    if (pt.escriturado) mesesAtras = spec.mesesAtras - int(0, 1);
    else {
      const usadosL = mesesPorLoteo.get(spec.loteo.id) ?? [];
      // asegurar ventas en el mes actual
      mesesAtras = usadosL.filter((m) => m === 0).length < (spec.loteo.id === 'va' ? 2 : 1) ? 0 : int(0, Math.max(1, spec.mesesAtras - 3));
      mesesPorLoteo.set(spec.loteo.id, [...usadosL, mesesAtras]);
    }
    const mes = sumarMeses(mesHoy, -mesesAtras);
    const dia = mesesAtras === 0 ? int(1, Math.max(1, Math.min(diaHoy, 28))) : int(1, 28);
    const fechaVenta = mesesAtras === 0 ? `${mes}-${String(Math.min(dia, diaHoy)).padStart(2, '0')}` : fechaEnMes(mes, dia);

    const { moneda, cac: usaCac } = spec.monedaPlan(rnd);
    const cuotasN = pt.escriturado ? 12 : pick(spec.cuotasOpc);
    const precioLista = lote.precio;
    let precio = precioLista;
    if (moneda !== spec.loteo.monedaLista) {
      precio = moneda === 'ARS' ? Math.round((precioLista * ajustes.usdArs) / 100000) * 100000 : Math.round(precioLista / ajustes.usdArs / 100) * 100;
    }
    const pctAnt = pick([0.2, 0.25, 0.3, 0.3, 0.35]);
    const redondeo = moneda === 'USD' ? 10 : 1000;
    const anticipo = Math.round((precio * pctAnt) / redondeo) * redondeo;
    const valorCuota = Math.round((precio - anticipo) / cuotasN / (moneda === 'USD' ? 5 : 500)) * (moneda === 'USD' ? 5 : 500);
    const diaVenc = pick([5, 10, 10, 15, 15, 20, 25]);
    const primerVenc = fechaEnMes(sumarMeses(mes, 1), diaVenc);
    planes.push({
      id: `p${String(i + 1).padStart(2, '0')}`, compradorId, loteId: lote.id, fecha: fechaVenta, moneda,
      precioTotal: anticipo + valorCuota * cuotasN, anticipo, cuotas: cuotasN, valorCuota, cac: usaCac,
      diaVenc, primerVenc, etapa: pt.escriturado ? 'escriturado' : 'boleto',
    });
    lote.estado = pt.escriturado ? 'escriturado' : 'vendido';
    lote.compradorId = compradorId;
    lote.planId = `p${String(i + 1).padStart(2, '0')}`;
  });
  planes.sort((a, b) => a.fecha.localeCompare(b.fecha));
  // alta de compradores = fecha de su primera compra
  for (const c of compradores) {
    const propios = planes.filter((p) => p.compradorId === c.id).map((p) => p.fecha);
    c.alta = propios.length ? propios.sort()[0] : hoy;
  }

  // ---------- Pagos ----------
  // mismo índice CAC que usará la app para calcular cuotas
  const indice = crearIndiceCAC(cac, ajustes.cacProyectado, hoy);

  const medio = (): MedioPago => {
    const r = rnd();
    return r < 0.52 ? 'Transferencia' : r < 0.77 ? 'Efectivo' : r < 0.88 ? 'Depósito' : r < 0.95 ? 'Débito automático' : 'Cheque';
  };
  const pagosCrudos: Omit<Pago, 'recibo' | 'id'>[] = [];
  for (const plan of planes) {
    pagosCrudos.push({ planId: plan.id, cuota: 0, fecha: plan.fecha, importe: plan.anticipo, interes: 0, medio: pick(['Transferencia', 'Efectivo', 'Cheque', 'Transferencia']) });
    const forzadoPuntual = plan.etapa === 'escriturado';
    const r = rnd();
    const perfil = forzadoPuntual ? 'puntual' : r < 0.2 ? 'moroso' : r < 0.36 ? 'tardio' : 'puntual';
    const vencidasN: number[] = [];
    for (let n = 1; n <= plan.cuotas; n++) if (vencimientoCuota(plan, n) <= hoy) vencidasN.push(n);
    let impagas: Set<number> = new Set();
    if (perfil === 'moroso') {
      if (vencidasN.length >= 2) {
        const faltan = Math.min(vencidasN.length - 1, int(1, 5));
        impagas = new Set(vencidasN.slice(-faltan));
      }
    }
    for (const n of vencidasN) {
      if (impagas.has(n)) continue;
      const vence = vencimientoCuota(plan, n);
      let fechaPago = sumarDias(vence, -int(0, 6));
      if (perfil === 'tardio' && chance(0.5)) fechaPago = sumarDias(vence, int(3, 24));
      if (fechaPago > hoy) continue; // aún sin pagar -> vencida reciente
      if (fechaPago < plan.fecha) fechaPago = plan.fecha;
      const importe = importeCuota(plan, n, indice);
      const dias = Math.max(0, diffDias(fechaPago, vence));
      pagosCrudos.push({ planId: plan.id, cuota: n, fecha: fechaPago, importe, interes: interesMora(importe, dias, ajustes), medio: medio() });
    }
  }
  pagosCrudos.sort((a, b) => a.fecha.localeCompare(b.fecha) || a.planId.localeCompare(b.planId) || a.cuota - b.cuota);
  const pagos: Pago[] = pagosCrudos.map((p, i) => ({ ...p, id: `pg${i + 1}`, recibo: i + 1 }));
  ajustes.proxRecibo = pagos.length + 1;

  // ---------- Reservas ----------
  const nombresReserva = () => `${pick([...NOMBRES_M, ...NOMBRES_F])} ${pick(APELLIDOS)}`;
  for (const s of specs) {
    const disp = shuffle(lotes.filter((l) => l.loteoId === s.loteo.id && l.estado === 'disponible'));
    s.reservas.forEach((off, i) => {
      const l = disp[i];
      const dias = pick([7, 15]);
      const vence = sumarDias(hoy, off);
      l.estado = 'reservado';
      l.reserva = { nombre: nombresReserva(), telefono: `(387) 15-${int(400, 699)}-${String(int(0, 9999)).padStart(4, '0')}`, fecha: sumarDias(vence, -dias), vence };
    });
  }

  // ---------- Etapas de escrituración y documentación ----------
  const base: Datos = { version: VERSION_DATOS, generado: hoy, loteos: specs.map((s) => s.loteo), lotes, compradores, planes, pagos, movimientos: [], cac, ajustes };
  const der = derivar(base, hoy);
  const elegibles = shuffle(planes.filter((p) => {
    if (p.etapa === 'escriturado') return false;
    const rs = der.resumen.get(p.id)!;
    return !rs.enMora && diffDias(hoy, p.fecha) >= 90;
  }));
  const completarDocs = (cid: string) => {
    const c = compradores.find((x) => x.id === cid)!;
    for (const k of Object.keys(c.docs) as DocKey[]) c.docs[k] = 'recibido';
  };
  const bloqueados = new Set<string>();
  elegibles.forEach((p, i) => {
    if (bloqueados.has(p.compradorId)) return;
    if (i < 3) { p.etapa = 'programada'; p.escrituraFecha = sumarDias(hoy, int(8, 40)); completarDocs(p.compradorId); bloqueados.add(p.compradorId); }
    else if (i < 9) { p.etapa = 'documentacion'; completarDocs(p.compradorId); bloqueados.add(p.compradorId); }
    else p.etapa = 'cuotas';
  });
  // planes escriturados: documentación completa
  for (const p of planes) if (p.etapa === 'escriturado') completarDocs(p.compradorId);
  // planes sin mora de más de 45 días: etapa "cuotas al día" aunque falten documentos
  for (const p of planes) {
    if (p.etapa !== 'boleto') continue;
    const rs = der.resumen.get(p.id)!;
    if (!rs.enMora && diffDias(hoy, p.fecha) >= 45) p.etapa = 'cuotas';
  }
  // documentos del resto de los compradores
  const docProb: Record<DocKey, number> = { dni: 0.97, cuil: 0.86, domicilio: 0.76, estadoCivil: 0.66, boleto: 0.88, fondos: 0.72 };
  for (const c of compradores) {
    if (bloqueados.has(c.id)) continue;
    if (planes.some((p) => p.compradorId === c.id && p.etapa === 'escriturado')) continue;
    for (const k of Object.keys(docProb) as DocKey[]) {
      const x = rnd();
      const e: EstadoDoc = x < docProb[k] ? 'recibido' : x < docProb[k] + (1 - docProb[k]) * 0.3 ? 'observado' : 'pendiente';
      c.docs[k] = e;
    }
    // el boleto firmado no puede faltar en planes viejos; en ventas muy recientes sí
    const masReciente = planes.filter((p) => p.compradorId === c.id).map((p) => p.fecha).sort().pop();
    if (masReciente && diffDias(hoy, masReciente) < 20 && chance(0.7)) c.docs.boleto = 'pendiente';
    // para estar en "cuotas al día" la documentación no debe estar completa
    const enCuotas = planes.some((p) => p.compradorId === c.id && p.etapa === 'cuotas');
    if (enCuotas && DOCS_KEYS.every((k) => c.docs[k] === 'recibido')) c.docs.estadoCivil = 'pendiente';
  }
  // compradores bloqueados con otro plan en "cuotas": mover ese plan a "documentacion"
  for (const p of planes) {
    if (p.etapa === 'cuotas' && DOCS_KEYS.every((k) => compradores.find((c) => c.id === p.compradorId)!.docs[k] === 'recibido')) p.etapa = 'documentacion';
  }

  // ---------- Movimientos de caja manuales (egresos y aportes) ----------
  const movimientos: Movimiento[] = [];
  let mid = 1;
  const mov = (loteoId: string, fechaM: string, tipo: 'ingreso' | 'egreso', categoria: string, concepto: string, monto: number, moneda: Moneda, planId?: string) => {
    if (fechaM > hoy) return;
    movimientos.push({ id: `m${mid++}`, loteoId, fecha: fechaM, tipo, categoria, concepto, monto: Math.round(monto), moneda, planId });
  };
  const obraConceptos = [
    'Movimiento de suelo y apertura de calles', 'Cordón cuneta - certificado de obra', 'Red de agua - materiales y mano de obra',
    'Tendido eléctrico de media tensión', 'Alumbrado público - luminarias', 'Forestación y espacios verdes', 'Ripio y compactación de calles', 'Cierre perimetral',
  ];
  const escala: Record<string, { obra: number; serv: number; mkt: number; honor: number; aporte: [number, Moneda]; meses: number }> = {
    va: { obra: 25_500_000, serv: 3_200_000, mkt: 1_100_000, honor: 650_000, aporte: [70_000, 'USD'], meses: 12 },
    cs: { obra: 17_000_000, serv: 2_400_000, mkt: 900_000, honor: 520_000, aporte: [62_000_000, 'ARS'], meses: 12 },
    mq: { obra: 19_000_000, serv: 1_800_000, mkt: 1_900_000, honor: 420_000, aporte: [48_000, 'USD'], meses: 6 },
  };
  for (const s of specs) {
    const e = escala[s.loteo.id];
    const id = s.loteo.id;
    mov(id, fechaEnMes(sumarMeses(mesHoy, -(s.mesesAtras)), 3), 'ingreso', 'Aporte de capital', 'Aporte de socios para inicio de obra', e.aporte[0], e.aporte[1]);
    for (let k = e.meses - 1; k >= 0; k--) {
      const m = sumarMeses(mesHoy, -k);
      mov(id, fechaEnMes(m, int(8, 24)), 'egreso', 'Obra', pick(obraConceptos), e.obra * (0.6 + rnd() * 0.8), 'ARS');
      if (chance(0.35)) mov(id, fechaEnMes(m, int(2, 20)), 'egreso', 'Obra', 'Cañería y accesorios (compra en dólares)', (e.obra / ajustes.usdArs) * (0.12 + rnd() * 0.1), 'USD');
      mov(id, fechaEnMes(m, 28), 'egreso', 'Servicios', 'Vigilancia, energía y agua de obrador', e.serv * (0.85 + rnd() * 0.35), 'ARS');
      mov(id, fechaEnMes(m, int(5, 15)), 'egreso', 'Marketing', 'Publicidad digital y cartelería', e.mkt * (0.7 + rnd() * 0.6), 'ARS');
      mov(id, fechaEnMes(m, 5), 'egreso', 'Honorarios', 'Honorarios contables', e.honor, 'ARS');
      if (k % 3 === 0) mov(id, fechaEnMes(m, 12), 'egreso', 'Impuestos y sellados', 'Tasas municipales y sellados del trimestre', e.honor * 2.4, 'ARS');
    }
    mov(id, fechaEnMes(sumarMeses(mesHoy, -Math.min(s.mesesAtras, 11)), 14), 'egreso', 'Honorarios', 'Mensura y subdivisión (agrimensor)', s.loteo.id === 'va' ? 4_800_000 : s.loteo.id === 'cs' ? 3_600_000 : 3_100_000, 'ARS');
  }
  for (const p of planes) {
    const l = lotes.find((x) => x.id === p.loteId)!;
    mov(l.loteoId, p.fecha, 'egreso', 'Comisiones', `Comisión de venta - Mz ${l.manzana} Lote ${l.numero}`, p.precioTotal * 0.03, p.moneda, p.id);
  }
  movimientos.sort((a, b) => a.fecha.localeCompare(b.fecha));

  return { ...base, movimientos };
}

const DOCS_KEYS: DocKey[] = ['dni', 'cuil', 'domicilio', 'estadoCivil', 'boleto', 'fondos'];
