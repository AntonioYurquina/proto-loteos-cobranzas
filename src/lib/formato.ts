import type { Moneda } from '../types';

const nf0 = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
const nf2 = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 1 });

export const num = (n: number) => nf0.format(n);
export const num2 = (n: number) => nf2.format(n);
export const porcentaje = (n: number) => `${pct.format(n)} %`;

/** Formato de moneda es-AR: "$ 1.250.000" / "US$ 12.400". */
export function dinero(n: number, m: Moneda, decimales = false): string {
  const neg = n < 0 && Math.round(Math.abs(n) * (decimales ? 100 : 1)) > 0;
  const abs = Math.abs(n);
  const v = decimales ? nf2.format(abs) : nf0.format(abs);
  return `${neg ? '−' : ''}${m === 'USD' ? 'US$' : '$'} ${v}`;
}

/** Compacto para ejes y KPIs grandes: "$ 41,2 M" / "US$ 28,5 mil". */
export function dineroCorto(n: number, m: Moneda): string {
  const abs = Math.abs(n);
  const pre = `${n < 0 && abs >= 0.5 ? '−' : ''}${m === 'USD' ? 'US$ ' : '$ '}`;
  const f = (x: number) => new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 }).format(x);
  if (abs >= 1_000_000) return `${pre}${f(abs / 1_000_000)} M`;
  if (abs >= 10_000) return `${pre}${f(abs / 1_000)} mil`;
  return `${pre}${nf0.format(abs)}`;
}

export const reciboNro = (n: number) => `0001-${String(n).padStart(8, '0')}`;
export const m2 = (n: number) => `${nf0.format(n)} m²`;
export const pluralizar = (n: number, uno: string, otros: string) => `${num(n)} ${n === 1 ? uno : otros}`;
