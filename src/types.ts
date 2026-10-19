export type Moneda = 'ARS' | 'USD';
export type EstadoLote = 'disponible' | 'reservado' | 'vendido' | 'escriturado';
export type Etapa = 'boleto' | 'cuotas' | 'documentacion' | 'programada' | 'escriturado';
export type EstadoDoc = 'pendiente' | 'recibido' | 'observado';
export type DocKey = 'dni' | 'cuil' | 'domicilio' | 'estadoCivil' | 'boleto' | 'fondos';
export type MedioPago = 'Efectivo' | 'Transferencia' | 'Cheque' | 'Depósito' | 'Débito automático';

export interface ManzanaLayout {
  letra: string;
  lotes: number;
  col: number;
  row: number;
}
export interface EspacioLayout {
  col: number;
  row: number;
  label: string;
}
export interface Loteo {
  id: string;
  nombre: string;
  localidad: string;
  descripcion: string;
  monedaLista: Moneda;
  entrega: string; // fecha estimada de entrega de infraestructura
  cols: number;
  rows: number;
  manzanas: ManzanaLayout[];
  espacios: EspacioLayout[];
}

export interface Reserva {
  nombre: string;
  telefono: string;
  fecha: string;
  vence: string;
}
export interface Lote {
  id: string;
  loteoId: string;
  manzana: string;
  numero: number;
  superficie: number;
  frente: number;
  fondo: number;
  esquina: boolean;
  precio: number; // en moneda de lista del loteo
  estado: EstadoLote;
  reserva?: Reserva;
  compradorId?: string;
  planId?: string;
}

export interface Comprador {
  id: string;
  nombre: string;
  dni: string;
  cuil: string;
  telefono: string;
  email: string;
  domicilio: string;
  alta: string;
  docs: Record<DocKey, EstadoDoc>;
}

export interface Plan {
  id: string;
  compradorId: string;
  loteId: string;
  fecha: string;
  moneda: Moneda;
  precioTotal: number;
  anticipo: number;
  cuotas: number;
  valorCuota: number; // valor base (mes de la venta)
  cac: boolean;
  diaVenc: number;
  primerVenc: string;
  etapa: Etapa;
  escrituraFecha?: string;
}

export interface Pago {
  id: string;
  planId: string;
  cuota: number; // 0 = anticipo
  fecha: string;
  importe: number;
  interes: number;
  medio: MedioPago;
  recibo: number;
  obs?: string;
}

export type CategoriaEgreso = 'Obra' | 'Comisiones' | 'Servicios' | 'Impuestos y sellados' | 'Marketing' | 'Honorarios';
export type CategoriaIngreso = 'Cuota' | 'Anticipo' | 'Aporte de capital' | 'Otros ingresos';
export interface Movimiento {
  id: string;
  loteoId: string;
  fecha: string;
  tipo: 'ingreso' | 'egreso';
  categoria: string;
  concepto: string;
  monto: number;
  moneda: Moneda;
  planId?: string;
}

export interface Ajustes {
  usdArs: number;
  moraMensual: number; // % mensual
  diasGracia: number;
  cacProyectado: number; // % mensual a futuro
  monedaVista: Moneda;
  proxRecibo: number;
}

export interface Datos {
  version: number;
  generado: string; // fecha de generación (YYYY-MM-DD)
  loteos: Loteo[];
  lotes: Lote[];
  compradores: Comprador[];
  planes: Plan[];
  pagos: Pago[];
  movimientos: Movimiento[]; // manuales
  cac: Record<string, number>; // variación mensual % por 'YYYY-MM'
  ajustes: Ajustes;
}
