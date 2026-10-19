import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Download, FilterX } from 'lucide-react';
import { useStore } from '../store';
import { useDinero } from '../lib/hooks';
import { Badge, Button, Card, Campo, Entrada, PageHeader, Selector, Vacio, type Tono } from '../components/ui';
import { ESTADO_LOTE_LABEL, ESTADOS_LOTE } from '../lib/calc';
import { dinero, m2, num } from '../lib/formato';
import { descargarCSV } from '../lib/csv';
import { fecha } from '../lib/fechas';
import type { EstadoLote } from '../types';

const TONO: Record<EstadoLote, Tono> = { disponible: 'verde', reservado: 'ocre', vendido: 'arcilla', escriturado: 'pizarra' };
type Col = 'loteo' | 'lote' | 'superficie' | 'precio' | 'estado';
const PAGINA = 40;

export default function Stock() {
  const { datos, der } = useStore();
  const { vista, conv, fmt } = useDinero();
  const [loteo, setLoteo] = useState('');
  const [manzana, setManzana] = useState('');
  const [estado, setEstado] = useState<'' | EstadoLote>('');
  const [sMin, setSMin] = useState('');
  const [sMax, setSMax] = useState('');
  const [pMin, setPMin] = useState('');
  const [pMax, setPMax] = useState('');
  const [orden, setOrden] = useState<{ col: Col; asc: boolean }>({ col: 'loteo', asc: true });
  const [visibles, setVisibles] = useState(PAGINA);

  const manzanas = useMemo(() => {
    const set = new Set<string>();
    datos.loteos.filter((l) => !loteo || l.id === loteo).forEach((l) => l.manzanas.forEach((m) => set.add(m.letra)));
    return [...set].sort();
  }, [datos.loteos, loteo]);

  const filas = useMemo(() => {
    const smin = sMin === '' ? -Infinity : Number(sMin), smax = sMax === '' ? Infinity : Number(sMax);
    const pmin = pMin === '' ? -Infinity : Number(pMin), pmax = pMax === '' ? Infinity : Number(pMax);
    const res = datos.lotes
      .map((l) => ({ l, lo: der.loteos.get(l.loteoId)!, pv: conv(l.precio, der.loteos.get(l.loteoId)!.monedaLista) }))
      .filter(({ l, pv }) =>
        (!loteo || l.loteoId === loteo) && (!manzana || l.manzana === manzana) && (!estado || l.estado === estado) &&
        l.superficie >= smin && l.superficie <= smax && pv >= pmin && pv <= pmax,
      );
    const dir = orden.asc ? 1 : -1;
    res.sort((a, b) => {
      let c = 0;
      switch (orden.col) {
        case 'loteo': c = a.lo.nombre.localeCompare(b.lo.nombre, 'es') || a.l.manzana.localeCompare(b.l.manzana) || a.l.numero - b.l.numero; break;
        case 'lote': c = a.l.manzana.localeCompare(b.l.manzana) || a.l.numero - b.l.numero; break;
        case 'superficie': c = a.l.superficie - b.l.superficie; break;
        case 'precio': c = a.pv - b.pv; break;
        case 'estado': c = ESTADOS_LOTE.indexOf(a.l.estado) - ESTADOS_LOTE.indexOf(b.l.estado); break;
      }
      return c * dir;
    });
    return res;
  }, [datos.lotes, der.loteos, conv, loteo, manzana, estado, sMin, sMax, pMin, pMax, orden]);

  const hayFiltros = loteo || manzana || estado || sMin || sMax || pMin || pMax;
  const limpiar = () => { setLoteo(''); setManzana(''); setEstado(''); setSMin(''); setSMax(''); setPMin(''); setPMax(''); setVisibles(PAGINA); };
  const ordenar = (col: Col) => setOrden((o) => (o.col === col ? { col, asc: !o.asc } : { col, asc: true }));

  function exportar() {
    const enc = ['Loteo', 'Manzana', 'Lote', 'Superficie (m2)', 'Frente (m)', 'Fondo (m)', 'Esquina', 'Moneda de lista', 'Valor de lista', `Valor en ${vista}`, 'Estado', 'Comprador / reserva', 'Reserva vence'];
    const filasCsv = filas.map(({ l, lo, pv }) => {
      const comp = l.compradorId ? der.compradores.get(l.compradorId)?.nombre : l.reserva?.nombre;
      return [lo.nombre, l.manzana, l.numero, l.superficie, l.frente, l.fondo, l.esquina ? 'Sí' : 'No', lo.monedaLista, l.precio, Math.round(pv), ESTADO_LOTE_LABEL[l.estado], comp ?? '', l.reserva ? fecha(l.reserva.vence) : ''];
    });
    descargarCSV(`stock-de-lotes-${der.hoy}.csv`, [enc, ...filasCsv]);
  }

  const Th = ({ col, children, derecha }: { col: Col; children: string; derecha?: boolean }) => (
    <th scope="col" className={`th ${derecha ? 'text-right' : ''}`} aria-sort={orden.col === col ? (orden.asc ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => ordenar(col)} className={`inline-flex items-center gap-1 uppercase tracking-wider hover:text-ink ${derecha ? 'flex-row-reverse' : ''}`}>
        {children}
        {orden.col === col && (orden.asc ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />)}
      </button>
    </th>
  );

  return (
    <>
      <PageHeader
        titulo="Stock de lotes"
        descripcion="Todos los lotes de todos los loteos, con filtros combinables. La exportación respeta lo que ves en pantalla."
        acciones={<Button variant="primary" onClick={exportar} disabled={!filas.length}><Download size={16} /> Exportar CSV ({num(filas.length)})</Button>}
      />

      <Card className="mb-4">
        <form className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6" onSubmit={(e) => e.preventDefault()} aria-label="Filtros de stock">
          <Campo etiqueta="Loteo">
            {(id) => (
              <Selector id={id} value={loteo} onChange={(e) => { setLoteo(e.target.value); setManzana(''); setVisibles(PAGINA); }}>
                <option value="">Todos</option>
                {datos.loteos.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}
              </Selector>
            )}
          </Campo>
          <Campo etiqueta="Manzana">
            {(id) => (
              <Selector id={id} value={manzana} onChange={(e) => { setManzana(e.target.value); setVisibles(PAGINA); }}>
                <option value="">Todas</option>
                {manzanas.map((m) => <option key={m}>{m}</option>)}
              </Selector>
            )}
          </Campo>
          <Campo etiqueta="Estado">
            {(id) => (
              <Selector id={id} value={estado} onChange={(e) => { setEstado(e.target.value as '' | EstadoLote); setVisibles(PAGINA); }}>
                <option value="">Todos</option>
                {ESTADOS_LOTE.map((e) => <option key={e} value={e}>{ESTADO_LOTE_LABEL[e]}</option>)}
              </Selector>
            )}
          </Campo>
          <div className="grid grid-cols-2 gap-2">
            <Campo etiqueta="m² desde">{(id) => <Entrada id={id} type="number" min={0} inputMode="numeric" value={sMin} onChange={(e) => setSMin(e.target.value)} placeholder="250" />}</Campo>
            <Campo etiqueta="m² hasta">{(id) => <Entrada id={id} type="number" min={0} inputMode="numeric" value={sMax} onChange={(e) => setSMax(e.target.value)} placeholder="600" />}</Campo>
          </div>
          <div className="grid grid-cols-2 gap-2 lg:col-span-2">
            <Campo etiqueta={`Precio desde (${vista === 'USD' ? 'US$' : '$'})`}>{(id) => <Entrada id={id} type="number" min={0} inputMode="numeric" value={pMin} onChange={(e) => setPMin(e.target.value)} placeholder={vista === 'USD' ? '15000' : '20000000'} />}</Campo>
            <Campo etiqueta={`Precio hasta (${vista === 'USD' ? 'US$' : '$'})`}>{(id) => <Entrada id={id} type="number" min={0} inputMode="numeric" value={pMax} onChange={(e) => setPMax(e.target.value)} placeholder={vista === 'USD' ? '30000' : '45000000'} />}</Campo>
          </div>
        </form>
        <div className="flex items-center justify-between border-t border-line/70 px-4 py-2 text-sm">
          <p aria-live="polite"><strong className="num">{num(filas.length)}</strong> de {num(datos.lotes.length)} lotes</p>
          <Button size="sm" variant="ghost" onClick={limpiar} disabled={!hayFiltros}><FilterX size={14} /> Limpiar filtros</Button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {filas.length === 0 ? (
          <Vacio titulo="Ningún lote coincide" texto="Probá ampliando el rango de superficie o precio, o quitá algún filtro." accion={<Button onClick={limpiar}>Limpiar filtros</Button>} />
        ) : (
          <div className="scroll-x">
            <table className="w-full min-w-[820px] border-collapse">
              <caption className="sr-only">Lotes filtrados</caption>
              <thead className="border-b border-line bg-sand/50">
                <tr>
                  <Th col="loteo">Loteo</Th>
                  <Th col="lote">Lote</Th>
                  <Th col="superficie" derecha>Superficie</Th>
                  <Th col="precio" derecha>Valor de lista</Th>
                  <Th col="estado">Estado</Th>
                  <th scope="col" className="th">Comprador / reserva</th>
                  <th scope="col" className="th"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {filas.slice(0, visibles).map(({ l, lo }) => {
                  const comp = l.compradorId ? der.compradores.get(l.compradorId) : undefined;
                  return (
                    <tr key={l.id} className="hover:bg-sand/30">
                      <td className="td font-medium">{lo.nombre}</td>
                      <td className="td num">Mz {l.manzana} · {l.numero}{l.esquina && <span className="ml-1.5 text-xs text-muted">esquina</span>}</td>
                      <td className="td num text-right">{m2(l.superficie)}</td>
                      <td className="td num text-right">
                        {dinero(l.precio, lo.monedaLista)}
                        {lo.monedaLista !== vista && <span className="block text-xs text-muted">{fmt(l.precio, lo.monedaLista)}</span>}
                      </td>
                      <td className="td"><Badge tono={TONO[l.estado]}>{ESTADO_LOTE_LABEL[l.estado]}</Badge></td>
                      <td className="td">
                        {comp ? <Link to={`/compradores/${comp.id}`} className="hover:underline">{comp.nombre}</Link> : l.reserva ? <span>{l.reserva.nombre} <span className="text-xs text-muted">· hasta {fecha(l.reserva.vence)}</span></span> : <span className="text-muted">—</span>}
                      </td>
                      <td className="td text-right"><Link to={`/mapa?loteo=${l.loteoId}&lote=${l.id}`} className="whitespace-nowrap text-sm font-semibold text-moss underline-offset-2 hover:underline">Ver en el mapa</Link></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {filas.length > visibles && (
          <div className="border-t border-line/70 p-3 text-center">
            <Button onClick={() => setVisibles((v) => v + PAGINA)}>Mostrar {Math.min(PAGINA, filas.length - visibles)} más ({num(filas.length - visibles)} restantes)</Button>
          </div>
        )}
      </Card>
    </>
  );
}
