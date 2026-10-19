import type { Ajustes, Comprador, DocKey, Datos, Loteo, Lote, Moneda, Pago, Plan } from '../types';
import { diffDias, fechaEnMes, mesDe, rangoMeses, sumarMeses } from './fechas';

export const DOCS: { key: DocKey; label: string; ayuda: string }[] = [
  { key: 'dni', label: 'DNI (frente y dorso)', ayuda: 'Copia legible y vigente' },
  { key: 'cuil', label: 'Constancia de CUIL / CUIT', ayuda: 'Descargada de ARCA' },
  { key: 'domicilio', label: 'Comprobante de domicilio', ayuda: 'Factura de servicio de los últimos 3 meses' },
  { key: 'estadoCivil', label: 'Estado civil (acta o declaración)', ayuda: 'Necesario para la escritura' },
  { key: 'boleto', label: 'Boleto de compraventa firmado', ayuda: 'Ambas partes, con firmas certificadas' },
  { key: 'fondos', label: 'Declaración de origen de fondos', ayuda: 'Formulario de la inmobiliaria' },
];

export const ETAPAS = [
  { key: 'boleto', label: 'Boleto firmado', ayuda: 'Venta cerrada, boleto en curso' },
  { key: 'cuotas', label: 'Cuotas al día', ayuda: 'Sin cuotas vencidas' },
  { key: 'documentacion', label: 'Documentación completa', ayuda: 'Checklist del comprador en regla' },
  { key: 'programada', label: 'Escritura programada', ayuda: 'Con fecha y escribanía' },
  { key: 'escriturado', label: 'Escriturado', ayuda: 'Escritura inscripta' },
] as const;

export const ESTADOS_LOTE = ['disponible', 'reservado', 'vendido', 'escriturado'] as const;
export const ESTADO_LOTE_LABEL: Record<string, string> = {
  disponible: 'Disponible',
  reservado: 'Reservado',
  vendido: 'Vendido',
  escriturado: 'Escriturado',
};

// ---------- Moneda ----------
export function conv(monto: number, de: Moneda, a: Moneda, usdArs: number): number {
  if (de === a) return monto;
  return de === 'USD' ? monto * usdArs : monto / usdArs;
}

// ---------- CAC simulado ----------
export type IndiceCAC = (mes: string) => number;

/** Índice acumulado (base 100 en el primer mes de la serie). Los meses futuros usan la proyección. */
export function crearIndiceCAC(cac: Record<string, number>, proyectado: number, hoy: string): IndiceCAC {
  const meses = Object.keys(cac).sort();
  const cache = new Map<string, number>();
  const primero = meses[0] ?? mesDe(hoy);
  let idx = 100;
  cache.set(primero, idx);
  const fin = sumarMeses(mesDe(hoy), 120);
  for (const m of rangoMeses(sumarMeses(primero, 1), fin)) {
    const v = cac[m] ?? proyectado;
    idx = idx * (1 + v / 100);
    cache.set(m, idx);
  }
  return (mes: string) => cache.get(mes) ?? (mes < primero ? 100 : idx);
}

export function vencimientoCuota(plan: Plan, n: number): string {
  return fechaEnMes(sumarMeses(mesDe(plan.primerVenc), n - 1), plan.diaVenc);
}

export function importeCuota(plan: Plan, n: number, indice: IndiceCAC): number {
  if (!plan.cac) return plan.valorCuota;
  const f = indice(mesDe(vencimientoCuota(plan, n))) / indice(mesDe(plan.fecha));
  return Math.round(plan.valorCuota * f);
}

export function interesMora(importe: number, diasAtraso: number, aj: Pick<Ajustes, 'moraMensual' | 'diasGracia'>): number {
  if (diasAtraso <= aj.diasGracia) return 0;
  return Math.round(importe * (aj.moraMensual / 100) * (diasAtraso / 30));
}

// ---------- Cuotas ----------
export type EstadoCuota = 'pagada' | 'vencida' | 'porVencer';
export interface Cuota {
  key: string;
  plan: Plan;
  n: number;
  vence: string;
  importe: number;
  pago?: Pago;
  estado: EstadoCuota;
  diasAtraso: number;
  interes: number;
  total: number;
}

export interface ResumenPlan {
  plan: Plan;
  cuotas: Cuota[];
  anticipoPago?: Pago;
  pagadas: number;
  vencidas: number;
  importeVencido: number; // capital vencido impago
  interesVencido: number;
  proximas: number;
  pagadoTotal: number; // capital cobrado (anticipo + cuotas)
  saldoCuotas: number; // cuotas impagas (con ajuste proyectado)
  proxima?: Cuota;
  enMora: boolean;
}

export interface Derivados {
  hoy: string;
  indice: IndiceCAC;
  loteos: Map<string, Loteo>;
  lotes: Map<string, Lote>;
  compradores: Map<string, Comprador>;
  planes: Map<string, Plan>;
  resumen: Map<string, ResumenPlan>;
  cuotas: Cuota[];
  planesDeComprador: Map<string, Plan[]>;
  lotesDeLoteo: Map<string, Lote[]>;
}

export function derivar(d: Datos, hoy: string): Derivados {
  const indice = crearIndiceCAC(d.cac, d.ajustes.cacProyectado, hoy);
  const loteos = new Map(d.loteos.map((x) => [x.id, x]));
  const lotes = new Map(d.lotes.map((x) => [x.id, x]));
  const compradores = new Map(d.compradores.map((x) => [x.id, x]));
  const planes = new Map(d.planes.map((x) => [x.id, x]));
  const pagosPorClave = new Map<string, Pago>();
  for (const p of d.pagos) pagosPorClave.set(`${p.planId}#${p.cuota}`, p);

  const resumen = new Map<string, ResumenPlan>();
  const cuotas: Cuota[] = [];
  const planesDeComprador = new Map<string, Plan[]>();
  const lotesDeLoteo = new Map<string, Lote[]>();
  for (const l of d.lotes) {
    const arr = lotesDeLoteo.get(l.loteoId) ?? [];
    arr.push(l);
    lotesDeLoteo.set(l.loteoId, arr);
  }

  for (const plan of d.planes) {
    const lista: Cuota[] = [];
    let pagadas = 0, vencidas = 0, importeVencido = 0, interesVencido = 0, saldoCuotas = 0, proximas = 0;
    const anticipoPago = pagosPorClave.get(`${plan.id}#0`);
    let pagadoTotal = anticipoPago ? anticipoPago.importe : 0;
    let proxima: Cuota | undefined;
    for (let n = 1; n <= plan.cuotas; n++) {
      const vence = vencimientoCuota(plan, n);
      const pago = pagosPorClave.get(`${plan.id}#${n}`);
      const importe = pago ? pago.importe : importeCuota(plan, n, indice);
      let estado: EstadoCuota;
      let diasAtraso = 0;
      let interes = 0;
      if (pago) {
        estado = 'pagada';
        diasAtraso = Math.max(0, diffDias(pago.fecha, vence));
        interes = pago.interes;
        pagadas++;
        pagadoTotal += pago.importe;
      } else if (vence < hoy) {
        estado = 'vencida';
        diasAtraso = diffDias(hoy, vence);
        interes = interesMora(importe, diasAtraso, d.ajustes);
        vencidas++;
        importeVencido += importe;
        interesVencido += interes;
        saldoCuotas += importe;
      } else {
        estado = 'porVencer';
        proximas++;
        saldoCuotas += importe;
      }
      const c: Cuota = { key: `${plan.id}#${n}`, plan, n, vence, importe, pago, estado, diasAtraso, interes, total: importe + interes };
      if (!proxima && estado !== 'pagada') proxima = c;
      lista.push(c);
      cuotas.push(c);
    }
    resumen.set(plan.id, {
      plan, cuotas: lista, anticipoPago, pagadas, vencidas, importeVencido, interesVencido, proximas,
      pagadoTotal, saldoCuotas, proxima, enMora: vencidas > 0,
    });
    const pc = planesDeComprador.get(plan.compradorId) ?? [];
    pc.push(plan);
    planesDeComprador.set(plan.compradorId, pc);
  }
  return { hoy, indice, loteos, lotes, compradores, planes, resumen, cuotas, planesDeComprador, lotesDeLoteo };
}

export function docsCompletos(c: Comprador): boolean {
  return DOCS.every((d) => c.docs[d.key] === 'recibido');
}
export function docsRecibidos(c: Comprador): number {
  return DOCS.filter((d) => c.docs[d.key] === 'recibido').length;
}

export const etiquetaLote = (l: Lote) => `Mz ${l.manzana} · Lote ${l.numero}`;
export const codigoLote = (l: Lote) => `${l.manzana}-${l.numero}`;
