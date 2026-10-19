// CSV pensado para Excel en configuración regional argentina: separador ';' y coma decimal.
export type Celda = string | number | null | undefined;

const esc = (c: Celda): string => {
  if (c === null || c === undefined) return '';
  if (typeof c === 'number') return String(c).replace('.', ',');
  const s = String(c);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function aCSV(filas: Celda[][]): string {
  return filas.map((f) => f.map(esc).join(';')).join('\r\n');
}

export function descargarCSV(nombre: string, filas: Celda[][]): void {
  const blob = new Blob(['﻿' + aCSV(filas)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
