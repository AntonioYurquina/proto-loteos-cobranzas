const U = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const D = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const C = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

function menorMil(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'cien';
  const c = Math.floor(n / 100);
  const r = n % 100;
  const partes: string[] = [];
  if (c) partes.push(C[c]);
  if (r) {
    if (r < 30) partes.push(U[r]);
    else {
      const d = Math.floor(r / 10), u = r % 10;
      partes.push(u ? `${D[d]} y ${U[u]}` : D[d]);
    }
  }
  return partes.join(' ');
}

export function numeroALetras(n: number): string {
  n = Math.floor(Math.abs(n));
  if (n === 0) return 'cero';
  const millones = Math.floor(n / 1_000_000);
  const miles = Math.floor((n % 1_000_000) / 1000);
  const resto = n % 1000;
  const partes: string[] = [];
  if (millones) partes.push(millones === 1 ? 'un millón' : `${menorMil(millones).replace(/uno$/, 'un')} millones`);
  if (miles) partes.push(miles === 1 ? 'mil' : `${menorMil(miles).replace(/uno$/, 'un').replace(/veintiuno$/, 'veintiún')} mil`);
  if (resto) partes.push(menorMil(resto));
  return partes.join(' ');
}

export function montoEnLetras(monto: number, moneda: 'ARS' | 'USD'): string {
  const ent = Math.floor(monto);
  const cent = Math.round((monto - ent) * 100);
  const texto = numeroALetras(ent);
  const nombre = moneda === 'USD' ? (ent === 1 ? 'dólar estadounidense' : 'dólares estadounidenses') : ent === 1 ? 'peso' : 'pesos';
  const de = ent >= 1_000_000 && ent % 1_000_000 === 0 ? ' de' : '';
  const s = `${texto}${de} ${nombre}${cent ? ` con ${String(cent).padStart(2, '0')}/100` : ''}`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}
