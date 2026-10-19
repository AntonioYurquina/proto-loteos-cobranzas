// Fechas como cadenas 'YYYY-MM-DD' en hora local (evita corrimientos de zona horaria).
const p2 = (n: number) => String(n).padStart(2, '0');

export const aISO = (d: Date): string => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const deISO = (s: string): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const hoyISO = (): string => aISO(new Date());
export const mesDe = (s: string): string => s.slice(0, 7);
export const sumarDias = (s: string, n: number): string => {
  const d = deISO(s);
  d.setDate(d.getDate() + n);
  return aISO(d);
};
export const diffDias = (a: string, b: string): number =>
  Math.round((deISO(a).getTime() - deISO(b).getTime()) / 86400000);

export const sumarMeses = (mes: string, n: number): string => {
  const [y, m] = mes.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`;
};
export const fechaEnMes = (mes: string, dia: number): string => `${mes}-${p2(Math.min(dia, 28))}`;
export const rangoMeses = (desde: string, hasta: string): string[] => {
  const out: string[] = [];
  let m = desde;
  while (m <= hasta) {
    out.push(m);
    m = sumarMeses(m, 1);
  }
  return out;
};

const fmtCorta = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const fmtDiaMes = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short' });
const fmtLarga = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtMesLargo = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' });
const fmtMesCorto = new Intl.DateTimeFormat('es-AR', { month: 'short' });

export const fecha = (s: string) => fmtCorta.format(deISO(s));
export const fechaDiaMes = (s: string) => fmtDiaMes.format(deISO(s)).replace('.', '');
export const fechaLarga = (s: string) => fmtLarga.format(deISO(s));
export const mesLargo = (mes: string) => {
  const t = fmtMesLargo.format(deISO(`${mes}-01`));
  return t.charAt(0).toUpperCase() + t.slice(1);
};
export const mesCorto = (mes: string) => fmtMesCorto.format(deISO(`${mes}-01`)).replace('.', '');
