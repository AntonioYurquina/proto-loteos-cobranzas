import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronDown, Download, FileText, Mail, MapPin, Phone, Printer, Receipt as ReceiptIcon, TriangleAlert, XCircle } from 'lucide-react';
import { useStore } from '../store';
import { useDinero } from '../lib/hooks';
import { useAcciones } from './acciones';
import { Badge, BarraSimple, Button, Card, CardHeader, Modal, Stat, Vacio, useAviso } from './ui';
import { DOCS, ETAPAS, docsRecibidos, etiquetaLote, type Cuota, type ResumenPlan } from '../lib/calc';
import { dinero, num, reciboNro } from '../lib/formato';
import { fecha, fechaDiaMes } from '../lib/fechas';
import { descargarCSV } from '../lib/csv';
import type { Comprador, EstadoDoc } from '../types';

const ESTADOS_DOC: { v: EstadoDoc; t: string }[] = [
  { v: 'pendiente', t: 'Pendiente' },
  { v: 'recibido', t: 'Recibido' },
  { v: 'observado', t: 'Observado' },
];

export function BadgeCuota({ c }: { c: Cuota }) {
  if (c.estado === 'pagada') return <Badge tono="verde"><CheckCircle2 size={12} aria-hidden /> Pagada</Badge>;
  if (c.estado === 'vencida') return <Badge tono={c.diasAtraso > 60 ? 'rojo' : 'arcilla'}><TriangleAlert size={12} aria-hidden /> Vencida · {c.diasAtraso} d</Badge>;
  return <Badge tono="neutral">A vencer</Badge>;
}

export default function FichaComprador({ comprador }: { comprador: Comprador }) {
  const { der, datos, setDoc } = useStore();
  const { cortoVista, conv } = useDinero();
  const [cuenta, setCuenta] = useState(false);
  const planes = der.planesDeComprador.get(comprador.id) ?? [];
  const rs = planes.map((p) => der.resumen.get(p.id)!);
  const docs = docsRecibidos(comprador);

  const contratado = rs.reduce((a, r) => a + conv(r.plan.precioTotal, r.plan.moneda), 0);
  const pagado = rs.reduce((a, r) => a + conv(r.pagadoTotal, r.plan.moneda), 0);
  const saldo = rs.reduce((a, r) => a + conv(r.saldoCuotas, r.plan.moneda), 0);
  const vencido = rs.reduce((a, r) => a + conv(r.importeVencido + r.interesVencido, r.plan.moneda), 0);
  const cuotasVencidas = rs.reduce((a, r) => a + r.vencidas, 0);
  const pagos = datos.pagos.filter((p) => planes.some((pl) => pl.id === p.planId)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.recibo - a.recibo);

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Ficha de comprador · alta {fecha(comprador.alta)}</p>
            <h2 className="font-display text-3xl font-semibold leading-tight">{comprador.nombre}</h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {cuotasVencidas > 0 ? <Badge tono="rojo"><TriangleAlert size={12} aria-hidden /> En mora · {cuotasVencidas} {cuotasVencidas === 1 ? 'cuota' : 'cuotas'}</Badge> : <Badge tono="verde"><CheckCircle2 size={12} aria-hidden /> Al día</Badge>}
              <Badge tono={docs === DOCS.length ? 'verde' : 'ocre'}>Documentación {docs}/{DOCS.length}</Badge>
              <Badge>{planes.length} {planes.length === 1 ? 'lote' : 'lotes'}</Badge>
            </div>
          </div>
          <Button onClick={() => setCuenta(true)}><FileText size={16} /> Estado de cuenta</Button>
        </div>
        <dl className="grid gap-x-6 gap-y-2 border-t border-line/70 px-5 py-3 text-sm sm:grid-cols-2 xl:grid-cols-4">
          <div><dt className="text-xs text-muted">DNI</dt><dd className="num font-medium">{comprador.dni}</dd></div>
          <div><dt className="text-xs text-muted">CUIL</dt><dd className="num font-medium">{comprador.cuil}</dd></div>
          <div className="flex items-start gap-1.5"><Phone size={14} className="mt-0.5 text-muted" aria-hidden /><div><dt className="sr-only">Teléfono</dt><dd className="num">{comprador.telefono}</dd></div></div>
          <div className="flex min-w-0 items-start gap-1.5"><Mail size={14} className="mt-0.5 shrink-0 text-muted" aria-hidden /><div className="min-w-0"><dt className="sr-only">Correo</dt><dd className="truncate">{comprador.email}</dd></div></div>
          <div className="flex items-start gap-1.5 sm:col-span-2"><MapPin size={14} className="mt-0.5 shrink-0 text-muted" aria-hidden /><div><dt className="sr-only">Domicilio</dt><dd>{comprador.domicilio}</dd></div></div>
        </dl>
      </Card>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat etiqueta="Contratado" valor={cortoVista(contratado)} detalle="Valor base de los planes" />
        <Stat etiqueta="Pagado" valor={cortoVista(pagado)} detalle={`${Math.round((pagado / (contratado || 1)) * 100)} % del total`} tono="ok" />
        <Stat etiqueta="Saldo de cuotas" valor={cortoVista(saldo)} detalle="Incluye CAC estimado" />
        <Stat etiqueta="Vencido con interés" valor={cortoVista(vencido)} detalle={cuotasVencidas ? `${cuotasVencidas} cuotas impagas` : 'Sin deuda vencida'} tono={vencido > 0 ? 'alerta' : 'ok'} />
      </div>

      <div className="grid gap-4 3xl:grid-cols-[330px_minmax(0,1fr)]">
        <Card className="self-start">
          <CardHeader title="Documentación requerida" subtitle={`${docs} de ${DOCS.length} recibidos`} />
          <div className="px-4 pt-3"><BarraSimple pct={(docs / DOCS.length) * 100} etiqueta="Documentación recibida" color="#2E5B4B" /></div>
          <ul className="grid gap-x-8 px-4 pb-2 md:grid-cols-2 3xl:block">
            {DOCS.map((d) => {
              const est = comprador.docs[d.key];
              return (
                <li key={d.key} className="border-b border-line/60 py-2.5">
                  <div className="flex items-start gap-2">
                    {est === 'recibido' ? <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-moss" aria-hidden /> : est === 'observado' ? <TriangleAlert size={16} className="mt-0.5 shrink-0 text-ochre" aria-hidden /> : <XCircle size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden />}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-tight">{d.label}</p>
                      <p className="text-xs text-muted">{d.ayuda}</p>
                      <div className="mt-1.5 inline-flex rounded-md border border-line bg-white p-0.5" role="group" aria-label={`Estado de ${d.label}`}>
                        {ESTADOS_DOC.map((o) => (
                          <button key={o.v} type="button" aria-pressed={est === o.v} onClick={() => setDoc(comprador.id, d.key, o.v)}
                            className={`rounded px-2 py-1 text-[11px] font-semibold ${est === o.v ? (o.v === 'recibido' ? 'bg-moss text-white' : o.v === 'observado' ? 'bg-ochre text-ink' : 'bg-ink text-white') : 'text-muted hover:bg-sand/70'}`}>
                            {o.t}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="min-w-0 space-y-4">
          {rs.length === 0 ? (
            <Card><Vacio titulo="Sin lotes asociados" texto="Este comprador todavía no tiene una venta registrada. Vendé un lote desde el mapa." accion={<Link to="/mapa" className="text-sm font-semibold text-moss underline">Ir al mapa</Link>} /></Card>
          ) : (
            rs.map((r, i) => <PlanCard key={r.plan.id} r={r} abierto={i === 0} />)
          )}

          <Card>
            <CardHeader title="Registro de pagos y recibos" subtitle={`${pagos.length} pagos registrados`} />
            {pagos.length === 0 ? (
              <Vacio titulo="Todavía no hay pagos" texto="Los pagos que registres se listan acá con su recibo numerado." />
            ) : (
              <div className="scroll-x max-h-[360px] overflow-y-auto">
                <table className="w-full min-w-[560px] border-collapse">
                  <caption className="sr-only">Pagos del comprador</caption>
                  <thead className="sticky top-0 border-b border-line bg-sand/80 backdrop-blur"><tr>
                    <th scope="col" className="th">Fecha</th><th scope="col" className="th">Concepto</th><th scope="col" className="th text-right">Total</th><th scope="col" className="th">Medio</th><th scope="col" className="th">Recibo</th>
                  </tr></thead>
                  <tbody className="divide-y divide-line/60">
                    {pagos.map((p) => {
                      const pl = der.planes.get(p.planId)!;
                      const l = der.lotes.get(pl.loteId)!;
                      return (
                        <tr key={p.id}>
                          <td className="td num whitespace-nowrap">{fecha(p.fecha)}</td>
                          <td className="td">{p.cuota === 0 ? 'Anticipo' : `Cuota ${p.cuota}/${pl.cuotas}`} <span className="text-xs text-muted">· {l.manzana}-{l.numero}</span></td>
                          <td className="td num text-right">{dinero(p.importe + p.interes, pl.moneda)}{p.interes > 0 && <span className="block text-xs text-clay">incl. mora {dinero(p.interes, pl.moneda)}</span>}</td>
                          <td className="td text-muted">{p.medio}</td>
                          <td className="td"><ReciboBtn id={p.id} nro={p.recibo} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      </div>
      {cuenta && <ModalEstadoCuenta comprador={comprador} rs={rs} onClose={() => setCuenta(false)} />}
    </div>
  );
}

function ReciboBtn({ id, nro }: { id: string; nro: number }) {
  const { verRecibo } = useAcciones();
  return (
    <button type="button" onClick={() => verRecibo(id)} className="num inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-moss underline-offset-2 hover:underline" aria-label={`Ver recibo ${reciboNro(nro)}`}>
      <ReceiptIcon size={14} aria-hidden /> {reciboNro(nro)}
    </button>
  );
}

function PlanCard({ r, abierto }: { r: ResumenPlan; abierto: boolean }) {
  const { der, anularVenta } = useStore();
  const { cobrar } = useAcciones();
  const aviso = useAviso();
  const [open, setOpen] = useState(abierto);
  const contenedor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open || !contenedor.current) return;
    const fila = contenedor.current.querySelector<HTMLElement>('[data-prox]');
    if (fila) contenedor.current.scrollTop = Math.max(0, fila.offsetTop - 110);
  }, [open]);
  const [confirma, setConfirma] = useState(false);
  const { plan } = r;
  const lote = der.lotes.get(plan.loteId)!;
  const loteo = der.loteos.get(lote.loteoId)!;
  const etapa = ETAPAS.find((e) => e.key === plan.etapa)!;
  const hayPagoCuota = r.cuotas.some((c) => c.pago);
  const puedeAnular = !hayPagoCuota && plan.etapa !== 'escriturado';
  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{loteo.nombre}</p>
          <h3 className="font-display text-xl font-semibold leading-tight">
            <Link to={`/mapa?loteo=${loteo.id}&lote=${lote.id}`} className="hover:underline">{etiquetaLote(lote)}</Link>
            <span className="ml-2 text-sm font-normal text-muted">{num(lote.superficie)} m²</span>
          </h3>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge tono={plan.moneda === 'USD' ? 'verde' : 'ocre'}>{plan.moneda === 'USD' ? 'Plan en dólares' : 'Plan en pesos'}</Badge>
            {plan.cac && <Badge tono="ocre">Ajuste CAC</Badge>}
            <Badge tono={plan.etapa === 'escriturado' ? 'pizarra' : 'neutral'}>{etapa.label}</Badge>
            {r.enMora && <Badge tono="rojo">{r.vencidas} {r.vencidas === 1 ? 'vencida' : 'vencidas'}</Badge>}
          </div>
        </div>
        <div className="text-right text-sm">
          <p className="num font-display text-xl font-semibold">{dinero(plan.precioTotal, plan.moneda)}</p>
          <p className="text-xs text-muted">Anticipo {dinero(plan.anticipo, plan.moneda)} + {plan.cuotas} × {dinero(plan.valorCuota, plan.moneda)}</p>
          <p className="text-xs text-muted">Venta del {fecha(plan.fecha)}</p>
        </div>
      </div>
      <div className="px-4 pb-3">
        <div className="mb-1 flex justify-between text-xs text-muted"><span>{r.pagadas} de {plan.cuotas} cuotas pagas</span><span>{r.proxima ? `Próxima: cuota ${r.proxima.n} el ${fecha(r.proxima.vence)}` : 'Plan cancelado'}</span></div>
        <BarraSimple pct={(r.pagadas / plan.cuotas) * 100} etiqueta={`Avance del plan ${etiquetaLote(lote)}`} color={r.enMora ? '#B04F27' : '#2E5B4B'} />
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line/70 bg-sand/30 px-4 py-2">
        <Button size="sm" variant="primary" onClick={() => cobrar(plan.id)} disabled={!r.proxima}><ReceiptIcon size={14} /> Registrar pago</Button>
        <Button size="sm" onClick={() => setOpen(!open)} aria-expanded={open}><ChevronDown size={14} className={open ? 'rotate-180' : ''} /> {open ? 'Ocultar' : 'Ver'} cronograma</Button>
        {puedeAnular ? (
          <Button size="sm" variant="danger" className="ml-auto" onClick={() => setConfirma(true)}>Anular venta</Button>
        ) : (
          <span className="ml-auto text-xs text-muted">{plan.etapa === 'escriturado' ? 'Escriturado: no se puede anular.' : 'Con cuotas pagas: no se puede anular.'}</span>
        )}
      </div>
      {open && (
        <div ref={contenedor} className="scroll-x max-h-[420px] overflow-y-auto border-t border-line/70">
          <table className="w-full min-w-[520px] border-collapse">
            <caption className="sr-only">Cronograma de cuotas del lote {etiquetaLote(lote)}</caption>
            <thead className="sticky top-0 border-b border-line bg-sand/80 backdrop-blur"><tr>
              <th scope="col" className="th">Cuota</th><th scope="col" className="th">Vence</th><th scope="col" className="th text-right">Importe</th><th scope="col" className="th">Estado</th><th scope="col" className="th"><span className="sr-only">Acción</span></th>
            </tr></thead>
            <tbody className="divide-y divide-line/50">
              <tr className="bg-white/60">
                <td className="td font-medium">Anticipo</td>
                <td className="td num">{fecha(plan.fecha)}</td>
                <td className="td num text-right">{dinero(plan.anticipo, plan.moneda)}</td>
                <td className="td">{r.anticipoPago ? <Badge tono="verde"><CheckCircle2 size={12} aria-hidden /> Cobrado</Badge> : <Badge tono="ocre">Pendiente</Badge>}</td>
                <td className="td text-right">{r.anticipoPago ? <ReciboBtn id={r.anticipoPago.id} nro={r.anticipoPago.recibo} /> : null}</td>
              </tr>
              {r.cuotas.map((c) => (
                <tr key={c.key} data-prox={r.proxima?.n === c.n ? '' : undefined} className={c.estado === 'vencida' ? 'bg-clay-soft/50' : ''}>
                  <td className="td num font-medium">{c.n} / {plan.cuotas}</td>
                  <td className="td num whitespace-nowrap">{fecha(c.vence)}</td>
                  <td className="td num text-right">{dinero(c.importe, plan.moneda)}{c.interes > 0 && <span className="block text-xs text-clay">+ mora {dinero(c.interes, plan.moneda)}</span>}</td>
                  <td className="td"><BadgeCuota c={c} />{c.pago && <span className="ml-1.5 text-xs text-muted">{fechaDiaMes(c.pago.fecha)}</span>}</td>
                  <td className="td text-right">
                    {c.pago ? <ReciboBtn id={c.pago.id} nro={c.pago.recibo} /> : <Button size="sm" onClick={() => cobrar(plan.id, c.n)}>Cobrar</Button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {confirma && (
        <Modal titulo="Anular venta" subtitulo={`${loteo.nombre} · ${etiquetaLote(lote)}`} ancho="sm" onClose={() => setConfirma(false)}
          pie={<><Button onClick={() => setConfirma(false)}>Cancelar</Button><Button variant="accent" onClick={() => { anularVenta(plan.id); aviso('Venta anulada: el lote vuelve a estar disponible.'); setConfirma(false); }}>Anular venta</Button></>}>
          <p className="text-sm">Se elimina el plan de pagos, el anticipo registrado y la comisión asociada. El lote vuelve a quedar disponible. Esta acción no se puede deshacer (salvo restableciendo los datos de ejemplo).</p>
        </Modal>
      )}
    </Card>
  );
}

function ModalEstadoCuenta({ comprador, rs, onClose }: { comprador: Comprador; rs: ResumenPlan[]; onClose: () => void }) {
  const { der, hoy } = useStore();
  const exportar = () => {
    const filas: (string | number)[][] = [['Plan', 'Cuota', 'Vencimiento', 'Moneda', 'Importe', 'Interes mora', 'Estado', 'Fecha de pago', 'Recibo']];
    for (const r of rs) {
      const l = der.lotes.get(r.plan.loteId)!;
      const nom = `${der.loteos.get(l.loteoId)!.nombre} ${l.manzana}-${l.numero}`;
      if (r.anticipoPago) filas.push([nom, 'Anticipo', fecha(r.plan.fecha), r.plan.moneda, r.anticipoPago.importe, 0, 'Pagada', fecha(r.anticipoPago.fecha), reciboNro(r.anticipoPago.recibo)]);
      for (const c of r.cuotas) filas.push([nom, `${c.n}/${r.plan.cuotas}`, fecha(c.vence), r.plan.moneda, c.importe, c.interes, c.estado === 'pagada' ? 'Pagada' : c.estado === 'vencida' ? 'Vencida' : 'A vencer', c.pago ? fecha(c.pago.fecha) : '', c.pago ? reciboNro(c.pago.recibo) : '']);
    }
    descargarCSV(`estado-de-cuenta-${comprador.dni.replace(/\./g, '')}.csv`, filas);
  };
  return (
    <Modal titulo="Estado de cuenta" subtitulo={comprador.nombre} ancho="xl" onClose={onClose}
      pie={<><Button onClick={onClose}>Cerrar</Button><Button onClick={exportar}><Download size={16} /> Exportar CSV</Button><Button variant="primary" onClick={() => window.print()}><Printer size={16} /> Imprimir</Button></>}>
      <article className="print-doc text-[13px] text-black">
        <header className="flex items-start justify-between border-b-2 border-black pb-2">
          <div><p className="font-display text-xl font-semibold">Loteadora Demo S.R.L.</p><p className="text-xs">Estado de cuenta al {fecha(hoy)}</p></div>
          <div className="text-right text-xs"><p className="font-semibold">{comprador.nombre}</p><p>DNI {comprador.dni} · CUIL {comprador.cuil}</p></div>
        </header>
        {rs.map((r) => {
          const l = der.lotes.get(r.plan.loteId)!;
          return (
            <section key={r.plan.id} className="mt-4 break-inside-avoid">
              <h3 className="font-display text-base font-semibold">{der.loteos.get(l.loteoId)!.nombre} · {etiquetaLote(l)} ({l.superficie} m²)</h3>
              <p className="text-xs">Plan en {r.plan.moneda === 'USD' ? 'dólares' : 'pesos'}{r.plan.cac ? ' con ajuste CAC' : ''}: total {dinero(r.plan.precioTotal, r.plan.moneda)} · {r.pagadas}/{r.plan.cuotas} cuotas pagas · vencido {dinero(r.importeVencido + r.interesVencido, r.plan.moneda)} · saldo de cuotas {dinero(r.saldoCuotas, r.plan.moneda)}</p>
              <table className="mt-1 w-full border-collapse text-xs">
                <thead><tr className="border-b border-black text-left"><th className="py-0.5">Cuota</th><th>Vence</th><th className="text-right">Importe</th><th className="text-right">Mora</th><th className="pl-3">Estado</th><th>Recibo</th></tr></thead>
                <tbody>
                  {r.cuotas.filter((c) => c.estado !== 'porVencer' || c.n === r.proxima?.n || c.vence <= hoy).map((c) => (
                    <tr key={c.key} className="border-b border-black/10">
                      <td className="py-0.5">{c.n}/{r.plan.cuotas}</td><td>{fecha(c.vence)}</td>
                      <td className="num text-right">{dinero(c.importe, r.plan.moneda)}</td><td className="num text-right">{c.interes ? dinero(c.interes, r.plan.moneda) : '—'}</td>
                      <td className="pl-3">{c.estado === 'pagada' ? `Pagada ${fecha(c.pago!.fecha)}` : c.estado === 'vencida' ? `Vencida (${c.diasAtraso} d)` : 'A vencer'}</td>
                      <td className="num">{c.pago ? reciboNro(c.pago.recibo) : ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-[11px] text-neutral-600">Se muestran las cuotas vencidas, pagas y la próxima a vencer.</p>
            </section>
          );
        })}
        <p className="mt-6 text-center text-[11px] text-neutral-600">Documento de demostración con datos ficticios, sin validez fiscal ni legal.</p>
      </article>
    </Modal>
  );
}
