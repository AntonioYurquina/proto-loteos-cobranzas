import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Search, TriangleAlert } from 'lucide-react';
import { useStore } from '../store';
import { Badge, Card, PageHeader, Vacio, useMediaQuery } from '../components/ui';
import FichaComprador from '../components/FichaComprador';
import { DOCS, docsRecibidos } from '../lib/calc';

type Filtro = 'todos' | 'mora' | 'docs' | 'multi';

export default function Compradores() {
  const { id } = useParams();
  const { datos, der } = useStore();
  const nav = useNavigate();
  const grande = useMediaQuery('(min-width: 1024px)');
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');

  const filas = useMemo(() => {
    const t = q.trim().toLowerCase();
    return datos.compradores
      .map((c) => {
        const planes = der.planesDeComprador.get(c.id) ?? [];
        const vencidas = planes.reduce((a, p) => a + der.resumen.get(p.id)!.vencidas, 0);
        return { c, planes: planes.length, vencidas, docs: docsRecibidos(c) };
      })
      .filter(({ c, planes, vencidas, docs }) =>
        (!t || c.nombre.toLowerCase().includes(t) || c.dni.replace(/\./g, '').includes(t.replace(/\./g, ''))) &&
        (filtro === 'todos' || (filtro === 'mora' && vencidas > 0) || (filtro === 'docs' && docs < DOCS.length) || (filtro === 'multi' && planes > 1)),
      )
      .sort((a, b) => a.c.nombre.localeCompare(b.c.nombre, 'es'));
  }, [datos.compradores, der, q, filtro]);

  const actual = id ? datos.compradores.find((c) => c.id === id) : undefined;
  if (id && !actual) return <Navigate to="/compradores" replace />;
  // En pantallas grandes se muestra siempre una ficha: por defecto, el primer comprador en mora.
  if (grande && !id && filas.length) {
    const primero = filas.find((f) => f.vencidas > 0) ?? filas[0];
    return <Navigate to={`/compradores/${primero.c.id}`} replace />;
  }

  const lista = (
    <Card className="flex max-h-[calc(100vh-190px)] min-h-[320px] flex-col lg:sticky lg:top-4">
      <div className="space-y-2 border-b border-line/70 p-3">
        <div className="relative">
          <label htmlFor="buscar-comprador" className="sr-only">Buscar comprador por nombre o DNI</label>
          <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input id="buscar-comprador" className="input pl-8" placeholder="Buscar por nombre o DNI" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar compradores">
          {([['todos', 'Todos'], ['mora', 'En mora'], ['docs', 'Docs incompletos'], ['multi', 'Varios lotes']] as [Filtro, string][]).map(([v, t]) => (
            <button key={v} type="button" aria-pressed={filtro === v} onClick={() => setFiltro(v)} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${filtro === v ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:bg-sand/60'}`}>{t}</button>
          ))}
        </div>
        <p className="text-xs text-muted" aria-live="polite">{filas.length} de {datos.compradores.length} compradores</p>
      </div>
      {filas.length === 0 ? (
        <Vacio titulo="Sin resultados" texto="Ningún comprador coincide con la búsqueda o el filtro." />
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-line/60 overflow-y-auto">
          {filas.map(({ c, planes, vencidas, docs }) => (
            <li key={c.id}>
              <Link to={`/compradores/${c.id}`} aria-current={c.id === id ? 'page' : undefined} className={`block px-3 py-2.5 hover:bg-sand/50 ${c.id === id ? 'bg-moss-soft/70 shadow-[inset_3px_0_0_#2E5B4B]' : ''}`}>
                <p className="truncate text-sm font-semibold">{c.nombre}</p>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                  <span className="num">DNI {c.dni}</span>
                  <span>· {planes} {planes === 1 ? 'lote' : 'lotes'}</span>
                  {vencidas > 0 && <Badge tono="rojo"><TriangleAlert size={11} aria-hidden /> {vencidas} venc.</Badge>}
                  {docs < DOCS.length && <Badge tono="ocre">Docs {docs}/{DOCS.length}</Badge>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  return (
    <>
      {!actual || grande ? (
        <PageHeader titulo="Compradores" descripcion="Fichas con documentación, lotes, cronograma de cuotas, estado de cuenta y recibos numerados." />
      ) : null}
      {actual && !grande ? (
        <button type="button" onClick={() => nav('/compradores')} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-moss"><ChevronLeft size={16} /> Volver al listado</button>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        {(grande || !actual) && <div className="min-w-0">{lista}</div>}
        {actual ? <div className="min-w-0"><FichaComprador key={actual.id} comprador={actual} /></div> : grande ? <Card><Vacio titulo="Sin compradores" texto="Cargá una venta desde el mapa para crear el primer comprador." /></Card> : null}
      </div>
    </>
  );
}
