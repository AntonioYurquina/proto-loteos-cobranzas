import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, FileText, Printer, Percent } from 'lucide-react';
import { useStore } from '../store';
import { useDinero } from '../lib/hooks';
import { useAcciones } from '../components/acciones';
import { BadgeCuota } from '../components/FichaComprador';
import { BarraSimple, Button, Card, CardHeader, Campo, Entrada, Modal, PageHeader, Segmentado, Selector, Stat, Vacio } from '../components/ui';
import { etiquetaLote, type Cuota } from '../lib/calc';
import { dinero, num, reciboNro } from '../lib/formato';
import { fecha, mesDe, mesLargo, sumarDias, sumarMeses } from '../lib/fechas';
import { descargarCSV } from '../lib/csv';

type FiltroEstado = 'todas' | 'vencida' | 'porVencer' | 'pagada';

export default function Cobranzas() {
  const { datos, der, hoy, setAjustes } = useStore();
  const { fmtVista, cortoVista, conv, vista } = useDinero();
  const { cobrar } = useAcciones();
  const mesHoy = mesDe(hoy);
  const [mes, setMes] = useState(mesHoy);
  const [loteo, setLoteo] = useState('');
  const [estado, setEstado] = useState<FiltroEstado>('todas');
  const [atrasos, setAtrasos] = useState(true);
  const [q, setQ] = useState('');
  const [reporte, setReporte] = useState(false);

  const delMes = useMemo(() => der.cuotas.filter((c) => mesDe(c.vence) === mes), [der.cuotas, mes]);
  const loteoDe = (c: Cuota) => der.lotes.get(c.plan.loteId)!.loteoId;

  const filas = useMemo(() => {
    const t = q.trim().toLowerCase();
    const base = der.cuotas.filter((c) => mesDe(c.vence) === mes || (atrasos && mes === mesHoy && c.estado === 'vencida' && mesDe(c.vence) < mes));
    return base
      .filter((c) => (!loteo || loteoDe(c) === loteo) && (estado === 'todas' || c.estado === estado) && (!t || der.compradores.get(c.plan.compradorId)!.nombre.toLowerCase().includes(t)))
      .sort((a, b) => {
        const ord = { vencida: 0, porVencer: 1, pagada: 2 } as const;
        return ord[a.estado] - ord[b.estado] || (a.estado === 'vencida' ? b.diasAtraso - a.diasAtraso : a.vence.localeCompare(b.vence));
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [der.cuotas, mes, mesHoy, atrasos, loteo, estado, q]);

  const pagosMes = useMemo(() => datos.pagos.filter((p) => mesDe(p.fecha) === mes), [datos.pagos, mes]);
  const cobradoMes = pagosMes.reduce((a, p) => a + conv(p.importe + p.interes, der.planes.get(p.planId)!.moneda), 0);
  const interesCobrado = pagosMes.reduce((a, p) => a + conv(p.interes, der.planes.get(p.planId)!.moneda), 0);
  const pendienteMes = delMes.filter((c) => c.estado !== 'pagada').reduce((a, c) => a + conv(c.importe, c.plan.moneda), 0);
  const vencidasTodas = der.cuotas.filter((c) => c.estado === 'vencida');
  const vencidoTotal = vencidasTodas.reduce((a, c) => a + conv(c.importe, c.plan.moneda), 0);
  const interesDevengado = vencidasTodas.reduce((a, c) => a + conv(c.interes, c.plan.moneda), 0);
  const exigibleMes = delMes.reduce((a, c) => a + conv(c.importe, c.plan.moneda), 0);
  const cobradoDeMes = delMes.filter((c) => c.estado === 'pagada').reduce((a, c) => a + conv(c.importe, c.plan.moneda), 0);

  const porLoteo = datos.loteos.map((lo) => {
    const cs = delMes.filter((c) => loteoDe(c) === lo.id);
    const tot = cs.reduce((a, c) => a + conv(c.importe, c.plan.moneda), 0);
    const pag = cs.filter((c) => c.estado === 'pagada').reduce((a, c) => a + conv(c.importe, c.plan.moneda), 0);
    const venc = der.cuotas.filter((c) => c.estado === 'vencida' && loteoDe(c) === lo.id);
    const prox = der.cuotas.filter((c) => c.estado === 'porVencer' && c.vence <= sumarDias(hoy, 7) && loteoDe(c) === lo.id);
    return { prox: prox.length, proxMonto: prox.reduce((a, c) => a + conv(c.importe, c.plan.moneda), 0), lo, n: cs.length, nPag: cs.filter((c) => c.estado === 'pagada').length, tot, pag, nVenc: venc.length, vencMonto: venc.reduce((a, c) => a + conv(c.total, c.plan.moneda), 0) };
  });

  function exportarTabla() {
    const enc = ['Comprador', 'Loteo', 'Lote', 'Cuota', 'Vencimiento', 'Moneda', 'Importe', 'Interes mora', 'Total', 'Estado', 'Dias de atraso', 'Fecha de pago', 'Recibo'];
    const rows = filas.map((c) => {
      const l = der.lotes.get(c.plan.loteId)!;
      return [der.compradores.get(c.plan.compradorId)!.nombre, der.loteos.get(l.loteoId)!.nombre, `${l.manzana}-${l.numero}`, `${c.n}/${c.plan.cuotas}`, fecha(c.vence), c.plan.moneda, c.importe, c.interes, c.total, c.estado === 'pagada' ? 'Pagada' : c.estado === 'vencida' ? 'Vencida' : 'A vencer', c.diasAtraso, c.pago ? fecha(c.pago.fecha) : '', c.pago ? reciboNro(c.pago.recibo) : ''];
    });
    descargarCSV(`cobranzas-${mes}.csv`, [enc, ...rows]);
  }

  return (
    <>
      <PageHeader
        titulo="Cobranzas"
        descripcion="Cuotas por vencer y vencidas, registro rápido de pagos con recibo numerado y reporte mensual."
        acciones={
          <>
            <Button onClick={() => setReporte(true)}><FileText size={16} /> Reporte mensual</Button>
            <Button variant="primary" onClick={exportarTabla} disabled={!filas.length}><Download size={16} /> Exportar CSV</Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center rounded-lg border border-line bg-white shadow-sm" role="group" aria-label="Mes">
          <button type="button" className="p-2 hover:bg-sand/60" aria-label="Mes anterior" onClick={() => setMes(sumarMeses(mes, -1))}><ChevronLeft size={18} /></button>
          <span className="w-44 text-center font-display text-lg font-semibold" aria-live="polite">{mesLargo(mes)}</span>
          <button type="button" className="p-2 hover:bg-sand/60" aria-label="Mes siguiente" onClick={() => setMes(sumarMeses(mes, 1))}><ChevronRight size={18} /></button>
        </div>
        {mes !== mesHoy && <Button size="sm" variant="ghost" onClick={() => setMes(mesHoy)}>Volver a este mes</Button>}
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat etiqueta="Cobrado en el mes" valor={cortoVista(cobradoMes)} detalle={`${num(pagosMes.length)} pagos · mora cobrada ${fmtVista(interesCobrado)}`} tono="ok" />
        <Stat etiqueta="Pendiente del mes" valor={cortoVista(pendienteMes)} detalle={`${num(delMes.filter((c) => c.estado !== 'pagada').length)} de ${num(delMes.length)} cuotas con vencimiento en el mes`} />
        <Stat etiqueta="Vencido acumulado" valor={cortoVista(vencidoTotal)} detalle={`${num(vencidasTodas.length)} cuotas impagas de todos los meses`} tono="alerta" />
        <Stat etiqueta="Interés por mora devengado" valor={cortoVista(interesDevengado)} detalle={`Sobre cuotas vencidas, a ${datos.ajustes.moraMensual} % mensual`} tono="alerta" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-3 md:grid-cols-3">
          {porLoteo.map(({ lo, n, nPag, tot, pag, nVenc, vencMonto, prox, proxMonto }) => (
            <Card key={lo.id} className="px-4 py-3">
              <p className="font-display text-lg font-semibold leading-tight">{lo.nombre}</p>
              <p className="mt-1 text-xs text-muted">{nPag} de {n} cuotas del mes cobradas</p>
              <div className="mt-2"><BarraSimple pct={tot ? (pag / tot) * 100 : 0} etiqueta={`Cobranza del mes en ${lo.nombre}`} /></div>
              <p className="num mt-1.5 text-sm"><strong>{fmtVista(pag)}</strong> <span className="text-muted">de {fmtVista(tot)}</span></p>
              <p className={`mt-1 text-xs ${nVenc ? 'font-semibold text-clay' : 'text-muted'}`}>{nVenc ? `${nVenc} vencidas · ${fmtVista(vencMonto)}` : 'Sin cuotas vencidas'}</p>
              <p className="mt-1 text-xs text-muted">Próximos 7 días: {prox} {prox === 1 ? 'cuota' : 'cuotas'} · {fmtVista(proxMonto)}</p>
            </Card>
          ))}
        </div>
        <Card className="self-start">
          <CardHeader title={<span className="inline-flex items-center gap-1.5"><Percent size={16} aria-hidden /> Interés por mora</span>} subtitle="Se aplica a toda cuota impaga pasada la gracia. Cambialo y todo se recalcula." />
          <div className="grid grid-cols-2 gap-3 p-4">
            <Campo etiqueta="Tasa mensual (%)">
              {(id) => <Entrada id={id} type="number" min={0} max={20} step={0.5} className="num" value={datos.ajustes.moraMensual} onChange={(e) => setAjustes({ moraMensual: Math.max(0, Math.min(20, Number(e.target.value))) })} />}
            </Campo>
            <Campo etiqueta="Días de gracia">
              {(id) => <Entrada id={id} type="number" min={0} max={60} step={1} className="num" value={datos.ajustes.diasGracia} onChange={(e) => setAjustes({ diasGracia: Math.max(0, Math.min(60, Math.round(Number(e.target.value)))) })} />}
            </Campo>
            <p className="col-span-2 text-xs text-muted">Interés = importe × tasa × días de atraso ÷ 30. Ejemplo: una cuota de {dinero(500, 'USD')} con 20 días de atraso devenga {dinero(Math.round(500 * (datos.ajustes.moraMensual / 100) * (20 / 30)) * (20 > datos.ajustes.diasGracia ? 1 : 0), 'USD')}.</p>
          </div>
        </Card>
      </div>

      <Card className="mt-4 overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 border-b border-line/70 p-4">
          <div className="min-w-[180px] flex-1"><Campo etiqueta="Buscar comprador">{(id) => <Entrada id={id} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o apellido" />}</Campo></div>
          <div className="w-52">
            <Campo etiqueta="Loteo">{(id) => <Selector id={id} value={loteo} onChange={(e) => setLoteo(e.target.value)}><option value="">Todos</option>{datos.loteos.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}</Selector>}</Campo>
          </div>
          <Segmentado etiqueta="Estado de la cuota" valor={estado} onChange={setEstado} opciones={[{ valor: 'todas', etiqueta: 'Todas' }, { valor: 'vencida', etiqueta: 'Vencidas' }, { valor: 'porVencer', etiqueta: 'Por vencer' }, { valor: 'pagada', etiqueta: 'Pagadas' }]} />
          {mes === mesHoy && (
            <label className="flex items-center gap-2 pb-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[#2E5B4B]" checked={atrasos} onChange={(e) => setAtrasos(e.target.checked)} /> Incluir atrasos de meses anteriores
            </label>
          )}
        </div>
        {filas.length === 0 ? (
          <Vacio titulo="No hay cuotas para mostrar" texto="Cambiá el mes, el loteo o el estado para ver otras cuotas." />
        ) : (
          <div className="scroll-x max-h-[620px] overflow-y-auto">
            <table className="w-full min-w-[900px] border-collapse">
              <caption className="sr-only">Cuotas de {mesLargo(mes)}</caption>
              <thead className="sticky top-0 z-10 border-b border-line bg-sand/90 backdrop-blur">
                <tr>
                  <th scope="col" className="th">Comprador</th><th scope="col" className="th">Lote</th><th scope="col" className="th">Cuota</th><th scope="col" className="th">Vence</th>
                  <th scope="col" className="th text-right">Importe</th><th scope="col" className="th text-right">Mora</th><th scope="col" className="th text-right">Total</th><th scope="col" className="th">Estado</th><th scope="col" className="th"><span className="sr-only">Acción</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {filas.map((c) => {
                  const comp = der.compradores.get(c.plan.compradorId)!;
                  const l = der.lotes.get(c.plan.loteId)!;
                  return (
                    <tr key={c.key} className={c.estado === 'vencida' ? 'bg-clay-soft/40' : ''}>
                      <td className="td font-medium"><Link to={`/compradores/${comp.id}`} className="hover:underline">{comp.nombre}</Link></td>
                      <td className="td"><span className="block leading-tight">{etiquetaLote(l)}</span><span className="text-xs text-muted">{der.loteos.get(l.loteoId)!.nombre}</span></td>
                      <td className="td num whitespace-nowrap">{c.n}/{c.plan.cuotas}{c.plan.cac && <span className="ml-1 rounded bg-ochre-soft px-1 text-[10px] font-bold text-[#6d4b05]">CAC</span>}</td>
                      <td className="td num whitespace-nowrap">{fecha(c.vence)}</td>
                      <td className="td num text-right">{dinero(c.importe, c.plan.moneda)}</td>
                      <td className="td num text-right">{c.interes ? dinero(c.interes, c.plan.moneda) : <span className="text-muted">—</span>}</td>
                      <td className="td num text-right font-semibold">{dinero(c.total, c.plan.moneda)}</td>
                      <td className="td"><BadgeCuota c={c} /></td>
                      <td className="td text-right">{c.pago ? <span className="num text-xs text-muted">{reciboNro(c.pago.recibo)}</span> : <Button size="sm" variant={c.estado === 'vencida' ? 'primary' : 'secondary'} onClick={() => cobrar(c.plan.id, c.n)}>Cobrar</Button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-line/70 px-4 py-2 text-xs text-muted">{num(filas.length)} cuotas. Importes en la moneda de cada plan; los totales de arriba se consolidan en {vista === 'ARS' ? 'pesos' : 'dólares'}.</p>
      </Card>
      {reporte && <ModalReporte mes={mes} exigible={exigibleMes} cobradoCuotas={cobradoDeMes} onClose={() => setReporte(false)} />}
    </>
  );
}

function ModalReporte({ mes, exigible, cobradoCuotas, onClose }: { mes: string; exigible: number; cobradoCuotas: number; onClose: () => void }) {
  const { datos, der, hoy } = useStore();
  const { fmtVista, conv, vista } = useDinero();
  const pagos = datos.pagos.filter((p) => mesDe(p.fecha) === mes).sort((a, b) => a.fecha.localeCompare(b.fecha) || a.recibo - b.recibo);
  const info = (p: (typeof pagos)[number]) => {
    const pl = der.planes.get(p.planId)!;
    const l = der.lotes.get(pl.loteId)!;
    return { pl, l, lo: der.loteos.get(l.loteoId)!, comp: der.compradores.get(pl.compradorId)! };
  };
  const total = (m: 'ARS' | 'USD', campo: 'importe' | 'interes') => pagos.filter((p) => der.planes.get(p.planId)!.moneda === m).reduce((a, p) => a + p[campo], 0);
  const porLoteo = datos.loteos.map((lo) => {
    const ps = pagos.filter((p) => info(p).lo.id === lo.id);
    return { lo, n: ps.length, ars: ps.filter((p) => info(p).pl.moneda === 'ARS').reduce((a, p) => a + p.importe + p.interes, 0), usd: ps.filter((p) => info(p).pl.moneda === 'USD').reduce((a, p) => a + p.importe + p.interes, 0), cons: ps.reduce((a, p) => a + conv(p.importe + p.interes, info(p).pl.moneda), 0) };
  });
  const consolidado = pagos.reduce((a, p) => a + conv(p.importe + p.interes, der.planes.get(p.planId)!.moneda), 0);
  const impagas = der.cuotas.filter((c) => mesDe(c.vence) === mes && c.estado === 'vencida');

  function exportar() {
    const enc = ['Fecha', 'Recibo', 'Comprador', 'Loteo', 'Lote', 'Concepto', 'Moneda', 'Importe', 'Interes mora', 'Total', 'Medio'];
    const rows = pagos.map((p) => { const { pl, l, lo, comp } = info(p); return [fecha(p.fecha), reciboNro(p.recibo), comp.nombre, lo.nombre, `${l.manzana}-${l.numero}`, p.cuota === 0 ? 'Anticipo' : `Cuota ${p.cuota}/${pl.cuotas}`, pl.moneda, p.importe, p.interes, p.importe + p.interes, p.medio]; });
    descargarCSV(`reporte-cobranzas-${mes}.csv`, [enc, ...rows]);
  }

  return (
    <Modal titulo={`Reporte de cobranzas · ${mesLargo(mes)}`} subtitulo="Imprimible y exportable" ancho="xl" onClose={onClose}
      pie={<><Button onClick={onClose}>Cerrar</Button><Button onClick={exportar} disabled={!pagos.length}><Download size={16} /> Exportar CSV</Button><Button variant="primary" onClick={() => window.print()}><Printer size={16} /> Imprimir</Button></>}>
      <article className="print-doc text-[13px] text-black">
        <header className="flex items-start justify-between border-b-2 border-black pb-2">
          <div><p className="font-display text-xl font-semibold">Loteadora Demo S.R.L.</p><p className="text-xs">Reporte mensual de cobranzas · {mesLargo(mes)} · emitido el {fecha(hoy)}</p></div>
          <p className="text-right text-xs">Cotización de referencia:<br /><strong className="num">US$ 1 = {dinero(datos.ajustes.usdArs, 'ARS')}</strong></p>
        </header>

        <section className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Resumen t="Pagos registrados" v={String(pagos.length)} />
          <Resumen t="Cobrado en pesos" v={dinero(total('ARS', 'importe') + total('ARS', 'interes'), 'ARS')} />
          <Resumen t="Cobrado en dólares" v={dinero(total('USD', 'importe') + total('USD', 'interes'), 'USD')} />
          <Resumen t={`Total consolidado (${vista})`} v={fmtVista(consolidado)} />
        </section>
        <p className="mt-2 text-xs">Cuotas con vencimiento en el mes: {fmtVista(exigible)} · cobradas: {fmtVista(cobradoCuotas)} ({exigible ? Math.round((cobradoCuotas / exigible) * 100) : 0} %) · cuotas del mes aún vencidas: {impagas.length}.</p>

        <h3 className="mt-4 font-display text-base font-semibold">Por loteo</h3>
        <table className="mt-1 w-full border-collapse text-xs">
          <thead><tr className="border-b border-black text-left"><th className="py-0.5">Loteo</th><th className="text-right">Pagos</th><th className="text-right">En pesos</th><th className="text-right">En dólares</th><th className="text-right">Consolidado</th></tr></thead>
          <tbody>{porLoteo.map((r) => (
            <tr key={r.lo.id} className="border-b border-black/10"><td className="py-0.5">{r.lo.nombre}</td><td className="num text-right">{r.n}</td><td className="num text-right">{dinero(r.ars, 'ARS')}</td><td className="num text-right">{dinero(r.usd, 'USD')}</td><td className="num text-right">{fmtVista(r.cons)}</td></tr>
          ))}</tbody>
        </table>

        <h3 className="mt-4 font-display text-base font-semibold">Detalle de pagos</h3>
        {pagos.length === 0 ? <p className="mt-1 text-xs">No hay pagos registrados en este mes.</p> : (
          <table className="mt-1 w-full border-collapse text-xs">
            <thead><tr className="border-b border-black text-left"><th className="py-0.5">Fecha</th><th>Recibo</th><th>Comprador</th><th>Lote</th><th>Concepto</th><th className="text-right">Importe</th><th className="text-right">Mora</th></tr></thead>
            <tbody>{pagos.map((p) => { const { pl, l, lo, comp } = info(p); return (
              <tr key={p.id} className="break-inside-avoid border-b border-black/10">
                <td className="num py-0.5 whitespace-nowrap">{fecha(p.fecha)}</td><td className="num whitespace-nowrap">{reciboNro(p.recibo)}</td><td>{comp.nombre}</td>
                <td className="whitespace-nowrap">{lo.nombre.split(' ')[0]} {l.manzana}-{l.numero}</td><td>{p.cuota === 0 ? 'Anticipo' : `Cuota ${p.cuota}/${pl.cuotas}`}</td>
                <td className="num text-right whitespace-nowrap">{dinero(p.importe, pl.moneda)}</td><td className="num text-right whitespace-nowrap">{p.interes ? dinero(p.interes, pl.moneda) : '—'}</td>
              </tr>); })}</tbody>
          </table>
        )}
        <p className="mt-6 text-center text-[11px] text-neutral-600">Documento de demostración con datos ficticios, sin validez fiscal ni legal.</p>
      </article>
    </Modal>
  );
}

function Resumen({ t, v }: { t: string; v: string }) {
  return <div className="rounded border border-black/30 px-2.5 py-1.5"><p className="text-[10px] uppercase tracking-wide text-neutral-600">{t}</p><p className="num font-display text-base font-semibold">{v}</p></div>;
}


