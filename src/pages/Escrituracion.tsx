import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, ChevronLeft, ChevronRight, FileCheck2, TriangleAlert } from 'lucide-react';
import { useStore } from '../store';
import { useDinero } from '../lib/hooks';
import { Badge, BarraSimple, Button, Campo, Entrada, Modal, PageHeader, Selector, Vacio, useAviso } from '../components/ui';
import { DOCS, ETAPAS, docsRecibidos, etiquetaLote, type ResumenPlan } from '../lib/calc';
import { fecha, sumarDias } from '../lib/fechas';
import { dinero } from '../lib/formato';
import type { Etapa } from '../types';

const KEYS = ETAPAS.map((e) => e.key) as Etapa[];

export default function Escrituracion() {
  const { datos, der, hoy, moverEtapa } = useStore();
  const { fmt } = useDinero();
  const aviso = useAviso();
  const [loteo, setLoteo] = useState('');
  const [bloqueo, setBloqueo] = useState<{ r: ResumenPlan; destino: Etapa; razones: string[] } | null>(null);
  const [agenda, setAgenda] = useState<{ r: ResumenPlan } | null>(null);
  const [fechaEsc, setFechaEsc] = useState(sumarDias(hoy, 21));
  const [escribania, setEscribania] = useState('Escribanía Demo Nº 12');

  const rs = useMemo(
    () => [...der.resumen.values()].filter((r) => !loteo || der.lotes.get(r.plan.loteId)!.loteoId === loteo),
    [der.resumen, der.lotes, loteo],
  );

  function requisitos(r: ResumenPlan, destino: Etapa): string[] {
    const comp = der.compradores.get(r.plan.compradorId)!;
    const faltan: string[] = [];
    const idx = KEYS.indexOf(destino);
    if (idx >= 1 && r.vencidas > 0) faltan.push(`Tiene ${r.vencidas} ${r.vencidas === 1 ? 'cuota vencida' : 'cuotas vencidas'} (${dinero(r.importeVencido + r.interesVencido, r.plan.moneda)} con interés).`);
    if (idx >= 2) {
      const pend = DOCS.filter((d) => comp.docs[d.key] !== 'recibido').map((d) => d.label);
      if (pend.length) faltan.push(`Documentación incompleta: ${pend.join(', ')}.`);
    }
    return faltan;
  }

  function mover(r: ResumenPlan, destino: Etapa) {
    const idxActual = KEYS.indexOf(r.plan.etapa);
    const idxDestino = KEYS.indexOf(destino);
    if (idxDestino > idxActual) {
      const razones = requisitos(r, destino);
      if (razones.length) { setBloqueo({ r, destino, razones }); return; }
      if (destino === 'programada') { setAgenda({ r }); setFechaEsc(sumarDias(hoy, 21)); return; }
    }
    moverEtapa(r.plan.id, destino);
    const lote = der.lotes.get(r.plan.loteId)!;
    aviso(`${etiquetaLote(lote)} pasó a "${ETAPAS[idxDestino].label}".`);
  }

  return (
    <>
      <PageHeader
        titulo="Escrituración"
        descripcion="Pipeline de cada venta hasta la escritura. Movés las tarjetas con los botones; avanzar exige cuotas al día y documentación completa."
        acciones={
          <div className="w-52"><label htmlFor="f-loteo" className="sr-only">Filtrar por loteo</label>
            <Selector id="f-loteo" value={loteo} onChange={(e) => setLoteo(e.target.value)}><option value="">Todos los loteos</option>{datos.loteos.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}</Selector></div>
        }
      />
      <div className="scroll-x -mx-4 px-4 pb-3 sm:mx-0 sm:px-0">
        <div className="grid min-w-[1180px] grid-cols-5 gap-3 xl:min-w-0">
          {ETAPAS.map((et, i) => {
            const items = rs.filter((r) => r.plan.etapa === et.key).sort((a, b) => Number(b.enMora) - Number(a.enMora) || a.plan.fecha.localeCompare(b.plan.fecha));
            return (
              <section key={et.key} aria-labelledby={`col-${et.key}`} className="flex min-w-0 flex-col rounded-xl border border-line bg-sand/50">
                <header className="min-h-[84px] border-b border-line/70 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 id={`col-${et.key}`} className="font-display text-base font-semibold leading-tight"><span className="mr-1.5 text-muted">{i + 1}.</span>{et.label}</h2>
                    <span className="num rounded-full bg-ink px-2 py-0.5 text-xs font-bold text-white" aria-label={`${items.length} tarjetas`}>{items.length}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">{et.ayuda}</p>
                </header>
                <ul className="flex max-h-[640px] flex-1 flex-col gap-2 overflow-y-auto p-2">
                  {items.length === 0 && <li><Vacio titulo="Sin tarjetas" texto="Ninguna venta está en esta etapa." /></li>}
                  {items.map((r) => {
                    const comp = der.compradores.get(r.plan.compradorId)!;
                    const lote = der.lotes.get(r.plan.loteId)!;
                    const lo = der.loteos.get(lote.loteoId)!;
                    const docs = docsRecibidos(comp);
                    return (
                      <li key={r.plan.id} className="rounded-lg border border-line bg-card p-3 shadow-sm">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{lo.nombre}</p>
                        <p className="font-display text-base font-semibold leading-tight">{etiquetaLote(lote)}</p>
                        <Link to={`/compradores/${comp.id}`} className="mt-0.5 block truncate text-sm hover:underline">{comp.nombre}</Link>
                        <p className="num mt-1 text-xs text-muted">{dinero(r.plan.precioTotal, r.plan.moneda)} · {fmt(r.saldoCuotas, r.plan.moneda)} de saldo</p>
                        <div className="mt-2"><BarraSimple pct={(r.pagadas / r.plan.cuotas) * 100} etiqueta="Cuotas pagas" color={r.enMora ? '#B04F27' : '#2E5B4B'} /></div>
                        <div className="mt-2 flex flex-wrap gap-1">
                          <Badge tono="neutral">{r.pagadas}/{r.plan.cuotas} cuotas</Badge>
                          <Badge tono={docs === DOCS.length ? 'verde' : 'ocre'}><FileCheck2 size={11} aria-hidden /> {docs}/{DOCS.length}</Badge>
                          {r.enMora && <Badge tono="rojo"><TriangleAlert size={11} aria-hidden /> {r.vencidas} venc.</Badge>}
                          {r.plan.etapa === 'programada' && r.plan.escrituraFecha && <Badge tono="verde"><CalendarCheck size={11} aria-hidden /> {fecha(r.plan.escrituraFecha)}</Badge>}
                          {r.plan.etapa === 'escriturado' && <Badge tono="pizarra">Inscripta</Badge>}
                        </div>
                        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                          <Button size="sm" disabled={i === 0} onClick={() => mover(r, KEYS[i - 1])} aria-label={i > 0 ? `Mover ${etiquetaLote(lote)} a ${ETAPAS[i - 1].label}` : 'Primera etapa'} title={i > 0 ? `Volver a: ${ETAPAS[i - 1].label}` : undefined}><ChevronLeft size={14} /> Atrás</Button>
                          <Button size="sm" variant="primary" disabled={i === KEYS.length - 1} onClick={() => mover(r, KEYS[i + 1])} aria-label={i < KEYS.length - 1 ? `Mover ${etiquetaLote(lote)} a ${ETAPAS[i + 1].label}` : 'Última etapa'} title={i < KEYS.length - 1 ? `Avanzar a: ${ETAPAS[i + 1].label}` : undefined}>Avanzar <ChevronRight size={14} /></Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </div>

      {bloqueo && (
        <Modal titulo="Todavía no se puede avanzar" subtitulo={`${etiquetaLote(der.lotes.get(bloqueo.r.plan.loteId)!)} → ${ETAPAS[KEYS.indexOf(bloqueo.destino)].label}`} ancho="sm" onClose={() => setBloqueo(null)}
          pie={<><Button onClick={() => setBloqueo(null)}>Entendido</Button><Link to={`/compradores/${bloqueo.r.plan.compradorId}`} className="inline-flex items-center rounded-lg border border-moss-dark/40 bg-moss px-3.5 py-2 text-sm font-semibold text-white hover:bg-moss-dark">Abrir ficha del comprador</Link></>}>
          <p className="mb-2 text-sm">Para pasar a esta etapa falta resolver:</p>
          <ul className="list-disc space-y-1.5 pl-5 text-sm">{bloqueo.razones.map((x) => <li key={x}>{x}</li>)}</ul>
        </Modal>
      )}
      {agenda && (
        <Modal titulo="Programar escritura" subtitulo={etiquetaLote(der.lotes.get(agenda.r.plan.loteId)!)} ancho="sm" onClose={() => setAgenda(null)}
          pie={<><Button onClick={() => setAgenda(null)}>Cancelar</Button><Button variant="primary" disabled={!fechaEsc || fechaEsc < hoy} onClick={() => { moverEtapa(agenda.r.plan.id, 'programada', fechaEsc); aviso(`Escritura programada para el ${fecha(fechaEsc)} (${escribania}).`); setAgenda(null); }}>Programar</Button></>}>
          <div className="space-y-4">
            <Campo etiqueta="Fecha de la escritura" error={fechaEsc < hoy ? 'Elegí una fecha desde hoy.' : undefined}>{(id) => <Entrada id={id} type="date" min={hoy} value={fechaEsc} onChange={(e) => setFechaEsc(e.target.value)} />}</Campo>
            <Campo etiqueta="Escribanía">{(id) => <Selector id={id} value={escribania} onChange={(e) => setEscribania(e.target.value)}>{['Escribanía Demo Nº 12', 'Escribanía Demo Nº 27', 'Escribanía Demo Nº 5'].map((x) => <option key={x}>{x}</option>)}</Selector>}</Campo>
          </div>
        </Modal>
      )}
    </>
  );
}
