import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Ajustes, Comprador, Datos, DocKey, EstadoDoc, Etapa, MedioPago, Moneda, Movimiento, Pago, Plan, Reserva } from './types';
import { generarDatos, VERSION_DATOS } from './data/seed';
import { conv, derivar, type Derivados } from './lib/calc';
import { diffDias, fechaEnMes, hoyISO, mesDe, sumarMeses } from './lib/fechas';

const CLAVE = 'lindero.prototipo.datos';

function cargar(hoy: string): Datos {
  try {
    const crudo = localStorage.getItem(CLAVE);
    if (crudo) {
      const d = JSON.parse(crudo) as Datos;
      if (d.version === VERSION_DATOS && Math.abs(diffDias(hoy, d.generado)) <= 45) return d;
    }
  } catch {
    /* sin almacenamiento disponible */
  }
  return generarDatos(hoy);
}

export interface VentaInput {
  loteId: string;
  compradorId: string;
  moneda: Moneda;
  precio: number;
  anticipo: number;
  cuotas: number;
  valorCuota: number;
  cac: boolean;
  diaVenc: number;
  cobrarAnticipo: boolean;
  medio: MedioPago;
}
export interface PagoInput {
  planId: string;
  cuota: number;
  fecha: string;
  importe: number;
  interes: number;
  medio: MedioPago;
  obs?: string;
}
export type NuevoComprador = Pick<Comprador, 'nombre' | 'dni' | 'cuil' | 'telefono' | 'email' | 'domicilio'>;

interface Store {
  datos: Datos;
  der: Derivados;
  hoy: string;
  /** Convierte a la moneda de visualización elegida. */
  aVista: (monto: number, de: Moneda) => number;
  setAjustes: (a: Partial<Ajustes>) => void;
  restablecer: () => void;
  reservar: (loteId: string, r: Reserva) => void;
  liberar: (loteId: string) => void;
  crearComprador: (c: NuevoComprador) => Comprador;
  vender: (v: VentaInput) => { plan: Plan; pago?: Pago };
  registrarPago: (p: PagoInput) => Pago;
  setDoc: (compradorId: string, key: DocKey, estado: EstadoDoc) => void;
  moverEtapa: (planId: string, etapa: Etapa, fechaEscritura?: string) => void;
  anularVenta: (planId: string) => void;
  agregarMovimiento: (m: Omit<Movimiento, 'id'>) => void;
  eliminarMovimiento: (id: string) => void;
}

const Ctx = createContext<Store | null>(null);
export const useStore = (): Store => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore fuera de StoreProvider');
  return s;
};

let contador = 0;
const nuevoId = (pre: string) => `${pre}${Date.now().toString(36)}${(contador++).toString(36)}`;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [hoy] = useState(hoyISO);
  const [datos, setDatos] = useState<Datos>(() => cargar(hoy));
  const ref = useRef(datos);
  ref.current = datos;

  useEffect(() => {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(datos));
    } catch {
      /* almacenamiento lleno o bloqueado: el prototipo sigue funcionando en memoria */
    }
  }, [datos]);

  const der = useMemo(() => derivar(datos, hoy), [datos, hoy]);
  const aVista = useCallback(
    (monto: number, de: Moneda) => conv(monto, de, datos.ajustes.monedaVista, datos.ajustes.usdArs),
    [datos.ajustes.monedaVista, datos.ajustes.usdArs],
  );

  const actualizar = useCallback((fn: (d: Datos) => Datos) => {
    const nuevo = fn(ref.current);
    ref.current = nuevo;
    setDatos(nuevo);
  }, []);

  const store = useMemo<Store>(() => {
    const crearPago = (d: Datos, p: PagoInput): { datos: Datos; pago: Pago } => {
      const pago: Pago = { ...p, id: nuevoId('pg'), recibo: d.ajustes.proxRecibo };
      return { datos: { ...d, pagos: [...d.pagos, pago], ajustes: { ...d.ajustes, proxRecibo: d.ajustes.proxRecibo + 1 } }, pago };
    };
    return {
      datos, der, hoy, aVista,
      setAjustes: (a) => actualizar((d) => ({ ...d, ajustes: { ...d.ajustes, ...a } })),
      restablecer: () => {
        try { localStorage.removeItem(CLAVE); } catch { /* noop */ }
        const nuevo = generarDatos(hoy);
        ref.current = nuevo;
        setDatos(nuevo);
      },
      reservar: (loteId, r) =>
        actualizar((d) => ({ ...d, lotes: d.lotes.map((l) => (l.id === loteId ? { ...l, estado: 'reservado', reserva: r } : l)) })),
      liberar: (loteId) =>
        actualizar((d) => ({
          ...d,
          lotes: d.lotes.map((l) => {
            if (l.id !== loteId) return l;
            const { reserva: _r, ...resto } = l;
            void _r;
            return { ...resto, estado: 'disponible' };
          }),
        })),
      crearComprador: (c) => {
        const nuevo: Comprador = {
          ...c, id: nuevoId('c'), alta: hoy,
          docs: { dni: 'pendiente', cuil: 'pendiente', domicilio: 'pendiente', estadoCivil: 'pendiente', boleto: 'pendiente', fondos: 'pendiente' },
        };
        actualizar((d) => ({ ...d, compradores: [...d.compradores, nuevo] }));
        return nuevo;
      },
      vender: (v) => {
        const d0 = ref.current;
        const lote = d0.lotes.find((l) => l.id === v.loteId)!;
        const plan: Plan = {
          id: nuevoId('p'), compradorId: v.compradorId, loteId: v.loteId, fecha: hoy, moneda: v.moneda,
          precioTotal: v.anticipo + v.valorCuota * v.cuotas, anticipo: v.anticipo, cuotas: v.cuotas, valorCuota: v.valorCuota,
          cac: v.cac, diaVenc: v.diaVenc, primerVenc: fechaEnMes(sumarMeses(mesDe(hoy), 1), v.diaVenc), etapa: 'boleto',
        };
        let d: Datos = {
          ...d0,
          planes: [...d0.planes, plan],
          lotes: d0.lotes.map((l) => {
            if (l.id !== v.loteId) return l;
            const { reserva: _r, ...resto } = l;
            void _r;
            return { ...resto, estado: 'vendido', compradorId: v.compradorId, planId: plan.id };
          }),
          movimientos: [
            ...d0.movimientos,
            { id: nuevoId('m'), loteoId: lote.loteoId, fecha: hoy, tipo: 'egreso', categoria: 'Comisiones', concepto: `Comisión de venta - Mz ${lote.manzana} Lote ${lote.numero}`, monto: Math.round(plan.precioTotal * 0.03), moneda: v.moneda, planId: plan.id },
          ],
        };
        let pago: Pago | undefined;
        if (v.cobrarAnticipo) {
          const r = crearPago(d, { planId: plan.id, cuota: 0, fecha: hoy, importe: v.anticipo, interes: 0, medio: v.medio });
          d = r.datos;
          pago = r.pago;
        }
        ref.current = d;
        setDatos(d);
        return { plan, pago };
      },
      registrarPago: (p) => {
        const r = crearPago(ref.current, p);
        ref.current = r.datos;
        setDatos(r.datos);
        return r.pago;
      },
      setDoc: (cid, key, estado) =>
        actualizar((d) => ({ ...d, compradores: d.compradores.map((c) => (c.id === cid ? { ...c, docs: { ...c.docs, [key]: estado } } : c)) })),
      moverEtapa: (planId, etapa, fechaEscritura) =>
        actualizar((d) => {
          const plan = d.planes.find((p) => p.id === planId);
          if (!plan) return d;
          return {
            ...d,
            planes: d.planes.map((p) => (p.id === planId ? { ...p, etapa, escrituraFecha: etapa === 'programada' ? fechaEscritura ?? p.escrituraFecha : etapa === 'escriturado' ? p.escrituraFecha : etapa === 'boleto' || etapa === 'cuotas' || etapa === 'documentacion' ? undefined : p.escrituraFecha } : p)),
            lotes: d.lotes.map((l) => (l.id === plan.loteId ? { ...l, estado: etapa === 'escriturado' ? 'escriturado' : 'vendido' } : l)),
          };
        }),
      anularVenta: (planId) =>
        actualizar((d) => {
          const plan = d.planes.find((p) => p.id === planId);
          if (!plan) return d;
          return {
            ...d,
            planes: d.planes.filter((p) => p.id !== planId),
            pagos: d.pagos.filter((p) => p.planId !== planId),
            movimientos: d.movimientos.filter((m) => m.planId !== planId),
            lotes: d.lotes.map((l) => {
              if (l.id !== plan.loteId) return l;
              const { compradorId: _c, planId: _p, reserva: _r, ...resto } = l;
              void _c; void _p; void _r;
              return { ...resto, estado: 'disponible' };
            }),
          };
        }),
      agregarMovimiento: (m) => actualizar((d) => ({ ...d, movimientos: [...d.movimientos, { ...m, id: nuevoId('m') }] })),
      eliminarMovimiento: (id) => actualizar((d) => ({ ...d, movimientos: d.movimientos.filter((m) => m.id !== id) })),
    };
  }, [datos, der, hoy, aVista, actualizar]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
