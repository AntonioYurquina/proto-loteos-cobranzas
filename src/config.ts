/**
 * Configuración del prototipo.
 *
 * `preparadoPara` es la lista de destinatarios conocidos. En pantalla sólo se
 * muestra una cinta genérica "Prototipo de demostración"; el nombre del
 * destinatario aparece únicamente si se indica:
 *   - por URL:  ?para=Nombre
 *   - o por variable de entorno al compilar: VITE_PREPARADO_PARA="Nombre"
 * Si el valor coincide (sin importar mayúsculas ni tildes) con alguno de los
 * nombres de la lista, se usa el nombre completo de la lista.
 */
export const preparadoPara: string[] = [];

export const producto = {
  nombre: 'Lindero',
  subtitulo: 'Loteos y cobranzas',
};

const normalizar = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

function limpiar(s: string): string {
  return s.replace(/[<>]/g, '').slice(0, 60).trim();
}

export function resolverPreparadoPara(search: string = typeof window !== 'undefined' ? window.location.search : ''): string {
  const params = new URLSearchParams(search);
  const crudo = params.get('para') ?? (import.meta.env.VITE_PREPARADO_PARA as string | undefined) ?? '';
  const valor = limpiar(crudo);
  if (!valor) return '';
  const n = normalizar(valor);
  const coincide = preparadoPara.find((p) => normalizar(p).includes(n) || n.includes(normalizar(p)));
  return coincide ?? valor;
}
