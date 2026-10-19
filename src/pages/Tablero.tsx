import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, CalendarClock, KeyRound } from 'lucide-react';
import { useStore } from '../store';
import { useDinero } from '../lib/hooks';
import { Badge, Card, CardHeader, PageHeader, Progreso, Stat, Vacio } from '../components/ui';
import { useAcciones } from '../components/acciones';
import { diffDias, fecha, fechaDiaMes, mesCorto, mesDe, mesLargo, rangoMeses, sumarDias, sumarMeses } from '../lib/fechas';
import { dinero, dineroCorto, num, pluralizar, porcentaje } from '../lib/formato';
import { etiquetaLote } from '../lib/calc';

const COL = { ventas: '#B04F27', cobranzas: '#2E5B4B', disp: '#CFE0C6', res: '#E3B93C', ven: '#B04F27', esc: '#34464A' };

export default function Tablero() {
  const { datos, der, hoy } = useStore();
  const { vista, conv, cortoVista, fmtVista, fmt } = useDinero();
  const { cobrar } = useAcciones();
  const mes = mesDe(hoy);

  const k = useMemo(() => {
    const c = { disponible: 0, reservado: 0, vendido: 0, escriturado: 0 };
    for (const l of datos.lotes) c[l.estado]++;
    const planesMes = datos.planes.filter((p) => mesDe(p.fecha) === mes);
    const ventasMes = planesMes.reduce((a, p) => a + conv(p.precioTotal, p.moneda), 0);
    const mesAnt = sumarMeses(mes, -1);
    const planesAnt = datos.planes.filter((p) => mesDe(p.fecha) === mesAnt);
    const datosMoneda = (planId: string) => der.planes.get(planId)!.moneda;
    const cobradoMes = datos.pagos.filter((p) => mesDe(p.fecha) === mes).reduce((a, p) => a + conv(p.importe + p.interes, datosMoneda(p.planId)), 0);
    const cobradoAnt = datos.pagos.filter((p) => mesDe(p.fecha) === mesAnt).reduce((a, p) => a + conv(p.importe + p.interes, datosMoneda(p.planId)), 0);
    const vencidas = der.cuotas.filter((q) => q.estado === 'vencida');
    const montoVencido = vencidas.reduce((a, q) => a + conv(q.total, q.plan.moneda), 0);
    const planesMora = new Set(vencidas.map((q) => q.plan.id));
    const planesActivos = datos.planes.filter((p) => p.etapa !== 'escriturado').length;
    return { c, planesMes: planesMes.length, ventasMes, planesAnt: planesAnt.length, mesAnt, cobradoMes, cobradoAnt, vencidas: vencidas.length, montoVencido, planesMora: planesMora.size, planesActivos };
  }, [datos, der, mes, conv]);

  const serie = useMemo(() => {
    const meses = rangoMeses(sumarMeses(mes, -11), mes);
    return meses.map((m) => ({
      mes: m,
      etiqueta: mesCorto(m),
      Ventas: Math.round(datos.planes.filter((p) => mesDe(p.fecha) === m).reduce((a, p) => a + conv(p.precioTotal, p.moneda), 0)),
      Cobranzas: Math.round(datos.pagos.filter((p) => mesDe(p.fecha) === m).reduce((a, p) => a + conv(p.importe + p.interes, der.planes.get(p.planId)!.moneda), 0)),
    }));
  }, [datos, der, mes, conv]);

  const avance = useMemo(
    () =>
      datos.loteos.map((lo) => {
        const ls = der.lotesDeLoteo.get(lo.id) ?? [];
        const c = { disponible: 0, reservado: 0, vendido: 0, escriturado: 0 };
        for (const l of ls) c[l.estado]++;
        return { lo, total: ls.length, c, pct: ((c.vendido + c.escriturado) / ls.length) * 100 };
      }),
    [datos.loteos, der.lotesDeLoteo],
  );

  const proximas = useMemo(
    () => der.cuotas.filter((q) => q.estado === 'porVencer' && q.vence <= sumarDias(hoy, 7)).sort((a, b) => a.vence.localeCompare(b.vence) || a.plan.id.localeCompare(b.plan.id)),
    [der.cuotas, hoy],
  );
  const morosos = useMemo(
    () =>
      [...der.resumen.values()]
        .filter((r) => r.enMora)
        .sort((a, b) => b.vencidas - a.vencidas || b.importeVencido - a.importeVencido)
        .slice(0, 5),
    [der.resumen],
  );
  const reservas = useMemo(
    () => datos.lotes.filter((l) => l.estado === 'reservado' && l.reserva && l.reserva.vence <= sumarDias(hoy, 7)).sort((a, b) => a.reserva!.vence.localeCompare(b.reserva!.vence)),
    [datos.lotes, hoy],
  );

  const totalLotes = datos.lotes.length;
  const vendidosTot = k.c.vendido + k.c.escriturado;
  const totalProx = proximas.reduce((a, q) => a + conv(q.importe, q.plan.moneda), 0);
  const variacionVentas = k.planesMes - k.planesAnt;

  return (
    <>
      <PageHeader
        titulo="Tablero"
        descripcion={`Resumen de ${datos.loteos.length} loteos activos al ${fecha(hoy)}. Los importes se consolidan en ${vista === 'ARS' ? 'pesos' : 'dólares'} con la cotización configurada.`}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Stat etiqueta="Lotes disponibles" valor={num(k.c.disponible)} detalle={`${porcentaje((k.c.disponible / totalLotes) * 100)} del stock total (${num(totalLotes)})`} tono="ok" />
        <Stat etiqueta="Lotes reservados" valor={num(k.c.reservado)} detalle={reservas.length ? `${reservas.length} con reserva por vencer` : 'Sin reservas por vencer'} />
        <Stat etiqueta="Lotes vendidos" valor={num(vendidosTot)} detalle={`${k.c.escriturado} escriturados · ${k.c.vendido} con escritura pendiente`} />
        <Stat
          etiqueta="Ventas del mes"
          valor={cortoVista(k.ventasMes)}
          detalle={`${pluralizar(k.planesMes, 'lote', 'lotes')} · ${variacionVentas >= 0 ? '+' : ''}${variacionVentas} vs. ${mesLargo(k.mesAnt).split(' ')[0].toLowerCase()}`}
          tono="ok"
        />
        <Stat etiqueta="Cobrado del mes" valor={cortoVista(k.cobradoMes)} detalle={`${mesLargo(k.mesAnt).split(' ')[0]} completo: ${cortoVista(k.cobradoAnt)}`} tono="ok" />
        <Stat
          etiqueta="Cuotas vencidas"
          valor={num(k.vencidas)}
          detalle={`${cortoVista(k.montoVencido)} con interés · mora en ${porcentaje((k.planesMora / k.planesActivos) * 100)} de los planes`}
          tono="alerta"
          icono={<AlertTriangle size={16} />}
        />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader title="Ventas y cobranzas por mes" subtitle={`Últimos 12 meses, en ${vista === 'ARS' ? 'pesos' : 'dólares'}. Ventas = valor total contratado; cobranzas = anticipos y cuotas cobradas.`} />
            <div className="px-2 pb-3 pt-4 sm:px-4">
              <div className="h-[290px]" role="img" aria-label={`Gráfico de barras de ventas y cobranzas de los últimos 12 meses. ${serie.map((s) => `${mesLargo(s.mes)}: ventas ${dineroCorto(s.Ventas, vista)}, cobranzas ${dineroCorto(s.Cobranzas, vista)}`).join('. ')}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={serie} margin={{ top: 6, right: 6, left: 0, bottom: 0 }} barGap={2}>
                    <CartesianGrid vertical={false} stroke="#E4DCCB" />
                    <XAxis dataKey="etiqueta" tick={{ fontSize: 12, fill: '#5B6358' }} tickLine={false} axisLine={{ stroke: '#D9D0BE' }} />
                    <YAxis tickFormatter={(v: number) => dineroCorto(v, vista).replace(/^(US)?\$ /, '')} tick={{ fontSize: 11, fill: '#5B6358' }} tickLine={false} axisLine={false} width={58} />
                    <Tooltip
                      cursor={{ fill: 'rgba(29,41,36,.05)' }}
                      content={({ active, payload, label }) =>
                        active && payload?.length ? (
                          <div className="rounded-lg border border-line bg-card px-3 py-2 text-xs shadow-card">
                            <p className="mb-1 font-semibold capitalize">{label}</p>
                            {payload.map((p) => (
                              <p key={String(p.dataKey)} className="num flex items-center gap-2">
                                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
                                {p.name}: <strong>{dinero(Number(p.value), vista)}</strong>
                              </p>
                            ))}
                          </div>
                        ) : null
                      }
                    />
                    <Legend iconType="square" wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                    <Bar isAnimationActive={false} dataKey="Ventas" fill={COL.ventas} radius={[3, 3, 0, 0]} maxBarSize={22} />
                    <Bar isAnimationActive={false} dataKey="Cobranzas" fill={COL.cobranzas} radius={[3, 3, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Avance de venta por loteo" subtitle="Lotes escriturados, vendidos, reservados y disponibles." actions={<Link to="/mapa" className="text-sm font-semibold text-moss underline-offset-2 hover:underline">Ver mapas</Link>} />
            <ul className="divide-y divide-line/70">
              {avance.map(({ lo, total, c, pct }) => (
                <li key={lo.id} className="px-4 py-3.5">
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                    <Link to={`/mapa?loteo=${lo.id}`} className="font-display text-lg font-semibold hover:underline">{lo.nombre}</Link>
                    <p className="text-sm text-muted">
                      <strong className="num text-ink">{porcentaje(pct)}</strong> vendido · {num(total)} lotes · {lo.localidad}
                    </p>
                  </div>
                  <Progreso
                    etiqueta={`${lo.nombre}: ${c.escriturado} escriturados, ${c.vendido} vendidos, ${c.reservado} reservados, ${c.disponible} disponibles`}
                    partes={[
                      { valor: c.escriturado, color: COL.esc, etiqueta: 'Escriturados' },
                      { valor: c.vendido, color: COL.ven, etiqueta: 'Vendidos' },
                      { valor: c.reservado, color: COL.res, etiqueta: 'Reservados' },
                      { valor: c.disponible, color: COL.disp, etiqueta: 'Disponibles' },
                    ]}
                  />
                  <p className="num mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted">
                    <Leyenda c={COL.esc} t={`${c.escriturado} escriturados`} />
                    <Leyenda c={COL.ven} t={`${c.vendido} vendidos`} />
                    <Leyenda c={COL.res} t={`${c.reservado} reservados`} />
                    <Leyenda c={COL.disp} t={`${c.disponible} disponibles`} />
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader
              title="Vencimientos de los próximos 7 días"
              subtitle={proximas.length ? `${pluralizar(proximas.length, 'cuota', 'cuotas')} · ${fmtVista(totalProx)} a cobrar` : undefined}
              actions={<Link to="/cobranzas" className="text-sm font-semibold text-moss underline-offset-2 hover:underline">Cobranzas</Link>}
            />
            {proximas.length === 0 ? (
              <Vacio titulo="Sin vencimientos esta semana" texto="No hay cuotas por vencer en los próximos 7 días." />
            ) : (
              <ul className="max-h-[340px] divide-y divide-line/70 overflow-y-auto">
                {proximas.map((q) => {
                  const comp = der.compradores.get(q.plan.compradorId)!;
                  const lote = der.lotes.get(q.plan.loteId)!;
                  const d = diffDias(q.vence, hoy);
                  return (
                    <li key={q.key} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="w-12 shrink-0 rounded-lg bg-sand py-1 text-center leading-tight">
                        <p className="num font-display text-lg font-semibold">{q.vence.slice(8)}</p>
                        <p className="text-[10px] uppercase text-muted">{fechaDiaMes(q.vence).split(' ')[1]}</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link to={`/compradores/${comp.id}`} className="block truncate text-sm font-semibold hover:underline">{comp.nombre}</Link>
                        <p className="truncate text-xs text-muted">
                          {der.loteos.get(lote.loteoId)!.nombre} · {etiquetaLote(lote)} · cuota {q.n}/{q.plan.cuotas} · {d === 0 ? 'vence hoy' : `en ${d} d`}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="num text-sm font-semibold">{dinero(q.importe, q.plan.moneda)}</p>
                        <button type="button" onClick={() => cobrar(q.plan.id, q.n)} className="text-xs font-semibold text-moss underline-offset-2 hover:underline">Cobrar</button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Mayor atraso" subtitle="Planes con más cuotas vencidas" />
            {morosos.length === 0 ? (
              <Vacio titulo="Sin morosidad" texto="Ningún plan tiene cuotas vencidas." />
            ) : (
              <ul className="divide-y divide-line/70">
                {morosos.map((r) => {
                  const comp = der.compradores.get(r.plan.compradorId)!;
                  const lote = der.lotes.get(r.plan.loteId)!;
                  const maxDias = Math.max(...r.cuotas.filter((c) => c.estado === 'vencida').map((c) => c.diasAtraso));
                  return (
                    <li key={r.plan.id} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="min-w-0 flex-1">
                        <Link to={`/compradores/${comp.id}`} className="block truncate text-sm font-semibold hover:underline">{comp.nombre}</Link>
                        <p className="truncate text-xs text-muted">{etiquetaLote(lote)} · {der.loteos.get(lote.loteoId)!.nombre}</p>
                      </div>
                      <div className="text-right">
                        <Badge tono={maxDias > 60 ? 'rojo' : 'arcilla'}>{r.vencidas} {r.vencidas === 1 ? 'cuota' : 'cuotas'} · {maxDias} d</Badge>
                        <p className="num mt-0.5 text-xs text-muted">{fmt(r.importeVencido + r.interesVencido, r.plan.moneda)}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Reservas por vencer" subtitle="Vencidas o con vencimiento en los próximos 7 días" />
            {reservas.length === 0 ? (
              <Vacio titulo="Sin reservas por vencer" />
            ) : (
              <ul className="divide-y divide-line/70">
                {reservas.slice(0, 5).map((l) => {
                  const venc = l.reserva!.vence < hoy;
                  return (
                    <li key={l.id} className="flex items-center gap-3 px-4 py-2.5">
                      <KeyRound size={16} className="shrink-0 text-ochre" aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">{l.reserva!.nombre}</p>
                        <p className="truncate text-xs text-muted">{der.loteos.get(l.loteoId)!.nombre} · {etiquetaLote(l)}</p>
                      </div>
                      <div className="text-right">
                        <Badge tono={venc ? 'rojo' : 'ocre'}>{venc ? 'Vencida' : 'Vence'} {fechaDiaMes(l.reserva!.vence)}</Badge>
                        <div><Link to={`/mapa?loteo=${l.loteoId}&lote=${l.id}`} className="text-xs font-semibold text-moss underline-offset-2 hover:underline">Ver en el mapa</Link></div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {reservas.length > 5 && <p className="border-t border-line/70 px-4 py-2 text-xs text-muted">y {reservas.length - 5} más en el <Link to="/mapa" className="font-semibold text-moss underline">mapa de loteo</Link>.</p>}
          </Card>
        </div>
      </div>
      <p className="mt-6 flex items-center gap-2 text-xs text-muted">
        <CalendarClock size={14} aria-hidden /> Todo se calcula en el momento a partir de los datos cargados; las fechas son relativas al día de hoy.
      </p>
    </>
  );
}

function Leyenda({ c, t }: { c: string; t: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="inline-block h-2.5 w-2.5 rounded-sm border border-black/10" style={{ background: c }} aria-hidden />
      {t}
    </span>
  );
}
