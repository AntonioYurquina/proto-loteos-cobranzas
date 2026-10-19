import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, ZoomIn, ZoomOut, KeyRound, ShoppingBag, Undo2, User, Maximize2 } from 'lucide-react';
import { useStore } from '../store';
import { useDinero } from '../lib/hooks';
import MapaLoteo, { COLOR_ESTADO } from '../components/MapaLoteo';
import { Badge, Button, Card, PageHeader, Segmentado, Modal, useAviso, useMediaQuery, type Tono } from '../components/ui';
import { ModalReserva, ModalVenta } from '../components/ventas';
import { ESTADOS_LOTE, ESTADO_LOTE_LABEL, ETAPAS, etiquetaLote } from '../lib/calc';
import { dinero, m2, num } from '../lib/formato';
import { diffDias, fecha } from '../lib/fechas';
import type { EstadoLote, Lote } from '../types';

const TONO: Record<EstadoLote, Tono> = { disponible: 'verde', reservado: 'ocre', vendido: 'arcilla', escriturado: 'pizarra' };

export default function Mapa() {
  const { datos, der, hoy, liberar } = useStore();
  const aviso = useAviso();
  const [sp, setSp] = useSearchParams();
  const loteoId = sp.get('loteo') && datos.loteos.some((l) => l.id === sp.get('loteo')) ? sp.get('loteo')! : datos.loteos[0].id;
  const loteo = datos.loteos.find((l) => l.id === loteoId)!;
  const lotes = der.lotesDeLoteo.get(loteoId) ?? [];
  const selId = sp.get('lote') ?? undefined;
  const sel = lotes.find((l) => l.id === selId);
  const [visibles, setVisibles] = useState<Set<EstadoLote>>(new Set(ESTADOS_LOTE));
  const [zoom, setZoom] = useState(1);
  const [busca, setBusca] = useState('');
  const [errBusca, setErrBusca] = useState('');
  const [modal, setModal] = useState<null | 'reservar' | 'vender' | 'liberar'>(null);
  const grande = useMediaQuery('(min-width: 1024px)');

  const conteo = useMemo(() => {
    const c: Record<EstadoLote, number> = { disponible: 0, reservado: 0, vendido: 0, escriturado: 0 };
    for (const l of lotes) c[l.estado]++;
    return c;
  }, [lotes]);

  useEffect(() => { setErrBusca(''); }, [loteoId]);

  const cambiar = (loteoNuevo: string, lote?: string) => {
    const n = new URLSearchParams();
    n.set('loteo', loteoNuevo);
    if (lote) n.set('lote', lote);
    setSp(n, { replace: true });
  };
  const alternar = (e: EstadoLote) => {
    const n = new Set(visibles);
    if (n.has(e)) n.delete(e); else n.add(e);
    setVisibles(n.size ? n : new Set(ESTADOS_LOTE));
  };

  function irA(e: React.FormEvent) {
    e.preventDefault();
    const m = busca.trim().toUpperCase().match(/^([A-Z])\s*[-\s·]?\s*(\d{1,2})$/);
    const l = m ? lotes.find((x) => x.manzana === m[1] && x.numero === Number(m[2])) : undefined;
    if (!l) { setErrBusca('No existe ese lote. Probá con el formato C-7.'); return; }
    setErrBusca('');
    setVisibles(new Set(ESTADOS_LOTE));
    cambiar(loteoId, l.id);
  }

  const panel = sel ? (
    <PanelLote
      lote={sel}
      onReservar={() => setModal('reservar')}
      onVender={() => setModal('vender')}
      onLiberar={() => setModal('liberar')}
      onCerrar={() => cambiar(loteoId)}
    />
  ) : (
    <ResumenLoteo conteo={conteo} total={lotes.length} descripcion={loteo.descripcion} entrega={loteo.entrega} hoy={hoy} />
  );

  return (
    <>
      <PageHeader
        titulo="Mapa de loteo"
        descripcion="Plano esquemático generado por código. Tocá un lote para ver su ficha y operar: reservar, vender o liberar."
        acciones={
          <form onSubmit={irA} className="flex items-start gap-2" role="search">
            <div>
              <label htmlFor="ir-lote" className="sr-only">Ir al lote</label>
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
                <input id="ir-lote" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Ir al lote: C-7" className="input w-40 pl-8" aria-describedby={errBusca ? 'err-lote' : undefined} />
              </div>
              {errBusca && <p id="err-lote" role="alert" className="mt-1 max-w-[180px] text-xs font-medium text-clay">{errBusca}</p>}
            </div>
            <Button type="submit">Ir</Button>
          </form>
        }
      />

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <Segmentado
          etiqueta="Loteo"
          valor={loteoId}
          opciones={datos.loteos.map((l) => ({ valor: l.id, etiqueta: l.nombre }))}
          onChange={(v) => cambiar(v)}
        />
        <div className="flex items-center gap-1.5" role="group" aria-label="Zoom del plano">
          <Button size="sm" onClick={() => setZoom((z) => Math.max(1, +(z - 0.25).toFixed(2)))} aria-label="Alejar" disabled={zoom <= 1}><ZoomOut size={15} /></Button>
          <span className="num w-12 text-center text-xs font-semibold" aria-live="polite">{Math.round(zoom * 100)} %</span>
          <Button size="sm" onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))} aria-label="Acercar" disabled={zoom >= 2.5}><ZoomIn size={15} /></Button>
          <Button size="sm" onClick={() => setZoom(1)} aria-label="Ajustar a la pantalla"><Maximize2 size={15} /></Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="min-w-0 overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-line/70 px-4 py-3" role="group" aria-label="Filtrar por estado">
            <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-muted">Mostrar</span>
            {ESTADOS_LOTE.map((e) => (
              <button
                key={e}
                type="button"
                aria-pressed={visibles.has(e)}
                onClick={() => alternar(e)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold transition ${visibles.has(e) ? 'border-ink/40 bg-white' : 'border-line bg-sand/50 text-muted line-through'}`}
              >
                <span className="inline-block h-3.5 w-3.5 rounded-[3px] border" style={{ background: e === 'reservado' ? 'repeating-linear-gradient(45deg,#F0D27A 0 3px,#C9951A 3px 5px)' : COLOR_ESTADO[e].fill, borderColor: COLOR_ESTADO[e].stroke }} aria-hidden />
                {ESTADO_LOTE_LABEL[e]} <span className="num font-bold">{conteo[e]}</span>
              </button>
            ))}
          </div>
          <div className="scroll-x p-3">
            <div style={{ width: `${zoom * 100}%`, minWidth: 640 }}>
              <MapaLoteo loteo={loteo} lotes={lotes} hoy={hoy} seleccionado={selId} visibles={visibles} onSelect={(id) => cambiar(loteoId, id)} />
            </div>
          </div>
          <p className="border-t border-line/70 px-4 py-2 text-xs text-muted">
            <span className="lg:hidden">Deslizá el plano hacia los costados o usá el zoom. </span>El punto rojo marca una reserva vencida. Los lotes de esquina disponibles llevan una marca verde en la esquina. Plano esquemático, no a escala.
          </p>
        </Card>

        {grande ? (
          <aside aria-label="Detalle del lote" className="min-w-0 lg:sticky lg:top-4 lg:self-start">{panel}</aside>
        ) : sel ? (
          <Modal titulo={`${loteo.nombre} · ${etiquetaLote(sel)}`} onClose={() => cambiar(loteoId)} ancho="sm">
            {panel}
          </Modal>
        ) : null}
      </div>

      {modal === 'reservar' && sel && <ModalReserva lote={sel} onClose={() => setModal(null)} />}
      {modal === 'vender' && sel && <ModalVenta lote={sel} onClose={() => setModal(null)} />}
      {modal === 'liberar' && sel && (
        <Modal
          titulo="Liberar lote"
          subtitulo={`${loteo.nombre} · ${etiquetaLote(sel)}`}
          ancho="sm"
          onClose={() => setModal(null)}
          pie={<>
            <Button onClick={() => setModal(null)}>Cancelar</Button>
            <Button variant="accent" onClick={() => { liberar(sel.id); aviso(`${etiquetaLote(sel)} liberado: vuelve a estar disponible.`); setModal(null); }}>Liberar lote</Button>
          </>}
        >
          <p className="text-sm">Se elimina la reserva de <strong>{sel.reserva?.nombre}</strong> y el lote vuelve a figurar como disponible.</p>
        </Modal>
      )}
    </>
  );
}

function ResumenLoteo({ conteo, total, descripcion, entrega, hoy }: { conteo: Record<EstadoLote, number>; total: number; descripcion: string; entrega: string; hoy: string }) {
  const vendidos = conteo.vendido + conteo.escriturado;
  return (
    <Card>
      <div className="px-4 py-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Ningún lote seleccionado</p>
        <p className="mt-1 font-display text-xl font-semibold">Elegí un lote del plano</p>
        <p className="mt-2 text-sm text-muted">{descripcion}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg bg-sand/60 p-2.5"><dt className="text-xs text-muted">Lotes en total</dt><dd className="num font-display text-xl font-semibold">{num(total)}</dd></div>
          <div className="rounded-lg bg-sand/60 p-2.5"><dt className="text-xs text-muted">Vendidos</dt><dd className="num font-display text-xl font-semibold">{num(vendidos)}</dd></div>
          <div className="rounded-lg bg-sand/60 p-2.5"><dt className="text-xs text-muted">Disponibles</dt><dd className="num font-display text-xl font-semibold">{num(conteo.disponible)}</dd></div>
          <div className="rounded-lg bg-sand/60 p-2.5"><dt className="text-xs text-muted">Reservados</dt><dd className="num font-display text-xl font-semibold">{num(conteo.reservado)}</dd></div>
        </dl>
        <p className="mt-4 text-xs text-muted">
          Entrega de infraestructura estimada: <strong className="text-ink">{fecha(entrega)}</strong> ({diffDias(entrega, hoy)} días).
        </p>
      </div>
    </Card>
  );
}

function PanelLote({ lote, onReservar, onVender, onLiberar, onCerrar }: { lote: Lote; onReservar: () => void; onVender: () => void; onLiberar: () => void; onCerrar: () => void }) {
  const { der, hoy } = useStore();
  const { fmt } = useDinero();
  const loteo = der.loteos.get(lote.loteoId)!;
  const plan = lote.planId ? der.planes.get(lote.planId) : undefined;
  const rs = plan ? der.resumen.get(plan.id) : undefined;
  const comprador = lote.compradorId ? der.compradores.get(lote.compradorId) : undefined;
  const vencida = lote.estado === 'reservado' && lote.reserva && lote.reserva.vence < hoy;
  const etapa = plan ? ETAPAS.find((e) => e.key === plan.etapa) : undefined;
  return (
    <Card>
      <div className="flex items-start justify-between gap-2 border-b border-line/70 px-4 py-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{loteo.nombre}</p>
          <h2 className="font-display text-2xl font-semibold leading-tight">Manzana {lote.manzana} · Lote {lote.numero}</h2>
        </div>
        <Badge tono={TONO[lote.estado]}>{ESTADO_LOTE_LABEL[lote.estado]}</Badge>
      </div>
      <div className="space-y-4 px-4 py-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
          <div><dt className="text-xs text-muted">Superficie</dt><dd className="num font-semibold">{m2(lote.superficie)}</dd></div>
          <div><dt className="text-xs text-muted">Medidas</dt><dd className="num font-semibold">{lote.frente} × {lote.fondo} m{lote.esquina ? ' · esquina' : ''}</dd></div>
          <div><dt className="text-xs text-muted">Valor de lista</dt><dd className="num font-semibold">{dinero(lote.precio, loteo.monedaLista)}</dd></div>
          <div><dt className="text-xs text-muted">Valor por m²</dt><dd className="num font-semibold">{dinero(lote.precio / lote.superficie, loteo.monedaLista)}</dd></div>
          <div className="col-span-2"><dt className="text-xs text-muted">Equivalente en la moneda de visualización</dt><dd className="num font-semibold">{fmt(lote.precio, loteo.monedaLista)}</dd></div>
        </dl>

        {lote.estado === 'reservado' && lote.reserva && (
          <div className={`rounded-lg border p-3 text-sm ${vencida ? 'border-[#c4453a]/40 bg-[#f6d9d4]' : 'border-ochre/40 bg-ochre-soft'}`}>
            <p className="flex items-center gap-1.5 font-semibold"><KeyRound size={15} aria-hidden /> Reservado por {lote.reserva.nombre}</p>
            <p className="mt-1 text-xs">{lote.reserva.telefono || 'Sin teléfono'} · desde el {fecha(lote.reserva.fecha)}</p>
            <p className="mt-1 text-xs font-semibold">{vencida ? `Reserva vencida el ${fecha(lote.reserva.vence)} (hace ${diffDias(hoy, lote.reserva.vence)} d)` : `Vence el ${fecha(lote.reserva.vence)} (${diffDias(lote.reserva.vence, hoy)} d)`}</p>
          </div>
        )}

        {comprador && plan && rs && (
          <div className="rounded-lg border border-line bg-white p-3 text-sm">
            <p className="flex items-center gap-1.5 font-semibold"><User size={15} aria-hidden /> <Link to={`/compradores/${comprador.id}`} className="underline-offset-2 hover:underline">{comprador.nombre}</Link></p>
            <p className="mt-1 text-xs text-muted">
              Plan en {plan.moneda === 'USD' ? 'dólares' : 'pesos'}{plan.cac ? ' con ajuste CAC' : ''} · {rs.pagadas}/{plan.cuotas} cuotas pagas · {dinero(plan.precioTotal, plan.moneda)}
            </p>
            {rs.enMora && <p className="mt-1 text-xs font-semibold text-clay">{rs.vencidas} {rs.vencidas === 1 ? 'cuota vencida' : 'cuotas vencidas'}</p>}
            {etapa && <p className="mt-1 text-xs">Escrituración: <strong>{etapa.label}</strong></p>}
          </div>
        )}

        <div className="flex flex-col gap-2">
          {lote.estado === 'disponible' && (
            <>
              <Button variant="primary" onClick={onVender}><ShoppingBag size={16} /> Vender y armar plan de pagos</Button>
              <Button onClick={onReservar}><KeyRound size={16} /> Reservar con vencimiento</Button>
            </>
          )}
          {lote.estado === 'reservado' && (
            <>
              <Button variant="primary" onClick={onVender}><ShoppingBag size={16} /> Convertir en venta</Button>
              <Button variant="danger" onClick={onLiberar}><Undo2 size={16} /> Liberar lote</Button>
            </>
          )}
          {(lote.estado === 'vendido' || lote.estado === 'escriturado') && comprador && (
            <>
              <Link to={`/compradores/${comprador.id}`} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-moss-dark/40 bg-moss px-3.5 py-2 text-sm font-semibold text-white hover:bg-moss-dark">Abrir ficha y cronograma</Link>
              <Link to="/escrituracion" className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-sm font-semibold hover:bg-sand/60">Ver en escrituración</Link>
              <p className="text-xs text-muted">Un lote vendido no se libera desde el mapa: la anulación de una venta se gestiona desde la ficha del comprador.</p>
            </>
          )}
          <Button variant="ghost" size="sm" onClick={onCerrar}>Quitar selección</Button>
        </div>
      </div>
    </Card>
  );
}
