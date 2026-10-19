import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownRight, ArrowUpRight, Download, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../store';
import { useDinero } from '../lib/hooks';
import { Badge, BarraSimple, Button, Campo, Card, CardHeader, Entrada, Modal, PageHeader, Segmentado, Selector, Stat, Vacio, useAviso } from '../components/ui';
import { descargarCSV } from '../lib/csv';
import { dinero, dineroCorto, num } from '../lib/formato';
import { fecha, mesCorto, mesDe, mesLargo, rangoMeses, sumarMeses } from '../lib/fechas';
import { etiquetaLote } from '../lib/calc';
import type { Moneda } from '../types';

interface Fila { id: string; fecha: string; loteoId: string; tipo: 'ingreso' | 'egreso'; categoria: string; concepto: string; monto: number; moneda: Moneda; manual: boolean; planId?: string }

const CAT_ING = ['Aporte de capital', 'Otros ingresos'];
const CAT_EGR = ['Obra', 'Comisiones', 'Servicios', 'Marketing', 'Honorarios', 'Impuestos y sellados'];
type Periodo = '12m' | 'mes' | 'todo';

export default function Caja() {
  const { datos, der, hoy, eliminarMovimiento } = useStore();
  const { conv, vista, fmtVista, cortoVista } = useDinero();
  const aviso = useAviso();
  const [loteo, setLoteo] = useState('');
  const [periodo, setPeriodo] = useState<Periodo>('12m');
  const [tipo, setTipo] = useState<'' | 'ingreso' | 'egreso'>('');
  const [cat, setCat] = useState('');
  const [visibles, setVisibles] = useState(25);
  const [nuevo, setNuevo] = useState(false);
  const mesHoy = mesDe(hoy);

  const todas = useMemo<Fila[]>(() => {
    const deCobros: Fila[] = datos.pagos.map((p) => {
      const pl = der.planes.get(p.planId)!;
      const l = der.lotes.get(pl.loteId)!;
      const comp = der.compradores.get(pl.compradorId)!;
      return { id: p.id, fecha: p.fecha, loteoId: l.loteoId, tipo: 'ingreso', categoria: p.cuota === 0 ? 'Anticipo' : 'Cuota', concepto: `${p.cuota === 0 ? 'Anticipo' : `Cuota ${p.cuota}/${pl.cuotas}`} · ${comp.nombre} · ${etiquetaLote(l)}`, monto: p.importe + p.interes, moneda: pl.moneda, manual: false, planId: pl.id };
    });
    const manuales: Fila[] = datos.movimientos.map((m) => ({ ...m, manual: true }));
    return [...deCobros, ...manuales].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id.localeCompare(a.id));
  }, [datos.pagos, datos.movimientos, der]);

  const delLoteo = useMemo(() => todas.filter((f) => !loteo || f.loteoId === loteo), [todas, loteo]);
  const signo = (f: Fila) => (f.tipo === 'ingreso' ? 1 : -1) * conv(f.monto, f.moneda);
  const saldoTotal = (id: string) => todas.filter((f) => f.loteoId === id).reduce((a, f) => a + signo(f), 0);

  const enPeriodo = useMemo(() => delLoteo.filter((f) => (periodo === 'todo' ? true : periodo === 'mes' ? mesDe(f.fecha) === mesHoy : mesDe(f.fecha) >= sumarMeses(mesHoy, -11))), [delLoteo, periodo, mesHoy]);
  const ing = enPeriodo.filter((f) => f.tipo === 'ingreso').reduce((a, f) => a + conv(f.monto, f.moneda), 0);
  const egr = enPeriodo.filter((f) => f.tipo === 'egreso').reduce((a, f) => a + conv(f.monto, f.moneda), 0);

  const serie = useMemo(() => {
    const meses = rangoMeses(sumarMeses(mesHoy, -11), mesHoy);
    let acum = delLoteo.filter((f) => mesDe(f.fecha) < meses[0]).reduce((a, f) => a + signo(f), 0);
    return meses.map((m) => {
      const fs = delLoteo.filter((f) => mesDe(f.fecha) === m);
      const i = fs.filter((f) => f.tipo === 'ingreso').reduce((a, f) => a + conv(f.monto, f.moneda), 0);
      const e = fs.filter((f) => f.tipo === 'egreso').reduce((a, f) => a + conv(f.monto, f.moneda), 0);
      acum += i - e;
      return { mes: m, etiqueta: mesCorto(m), Ingresos: Math.round(i), Egresos: Math.round(e), Saldo: Math.round(acum) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [delLoteo, mesHoy, conv]);

  const porCategoria = useMemo(() => {
    const m = new Map<string, number>();
    enPeriodo.filter((f) => f.tipo === 'egreso').forEach((f) => m.set(f.categoria, (m.get(f.categoria) ?? 0) + conv(f.monto, f.moneda)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [enPeriodo, conv]);

  const filas = useMemo(() => enPeriodo.filter((f) => (!tipo || f.tipo === tipo) && (!cat || f.categoria === cat)), [enPeriodo, tipo, cat]);
  const categorias = useMemo(() => [...new Set(delLoteo.map((f) => f.categoria))].sort(), [delLoteo]);

  function exportar() {
    descargarCSV(`caja-${loteo || 'todos'}-${hoy}.csv`, [
      ['Fecha', 'Loteo', 'Tipo', 'Categoria', 'Concepto', 'Moneda', 'Monto', `Monto en ${vista}`],
      ...filas.map((f) => [fecha(f.fecha), der.loteos.get(f.loteoId)!.nombre, f.tipo === 'ingreso' ? 'Ingreso' : 'Egreso', f.categoria, f.concepto, f.moneda, f.monto, Math.round(conv(f.monto, f.moneda))]),
    ]);
  }

  const etiquetaPeriodo = periodo === 'mes' ? mesLargo(mesHoy) : periodo === '12m' ? 'últimos 12 meses' : 'todo el historial';

  return (
    <>
      <PageHeader
        titulo="Caja por desarrollo"
        descripcion="Ingresos (cuotas y anticipos, tomados de las cobranzas) y egresos (obra, comisiones, servicios) de cada loteo."
        acciones={<><Button onClick={exportar} disabled={!filas.length}><Download size={16} /> Exportar CSV</Button><Button variant="primary" onClick={() => setNuevo(true)}><Plus size={16} /> Cargar movimiento</Button></>}
      />

      <div className="grid gap-3 md:grid-cols-3">
        {datos.loteos.map((lo) => {
          const s = saldoTotal(lo.id);
          const activo = loteo === lo.id;
          return (
            <button key={lo.id} type="button" aria-pressed={activo} onClick={() => { setLoteo(activo ? '' : lo.id); setVisibles(25); }}
              className={`card px-4 py-3 text-left transition ${activo ? 'ring-2 ring-moss' : 'hover:bg-white'}`}>
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-display text-lg font-semibold leading-tight">{lo.nombre}</p>
                <span className="text-xs text-muted">{activo ? 'Filtrando' : 'Tocar para filtrar'}</span>
              </div>
              <p className="text-xs text-muted">Saldo de caja acumulado</p>
              <p className={`num font-display text-2xl font-semibold ${s < 0 ? 'text-clay' : ''}`}>{fmtVista(s)}</p>
              <ResumenMonedas loteoId={lo.id} movs={todas} />
            </button>
          );
        })}
      </div>

      <div className="mb-3 mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Mostrando: <strong className="text-ink">{loteo ? der.loteos.get(loteo)!.nombre : 'todos los loteos'}</strong> · {etiquetaPeriodo}</p>
        <Segmentado etiqueta="Período" valor={periodo} onChange={(p) => { setPeriodo(p); setVisibles(25); }} opciones={[{ valor: 'mes', etiqueta: 'Este mes' }, { valor: '12m', etiqueta: '12 meses' }, { valor: 'todo', etiqueta: 'Todo' }]} />
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Stat etiqueta="Ingresos" valor={cortoVista(ing)} detalle={`${num(enPeriodo.filter((f) => f.tipo === 'ingreso').length)} movimientos`} tono="ok" icono={<ArrowUpRight size={16} />} />
        <Stat etiqueta="Egresos" valor={cortoVista(egr)} detalle={`${num(enPeriodo.filter((f) => f.tipo === 'egreso').length)} movimientos`} tono="alerta" icono={<ArrowDownRight size={16} />} />
        <Stat etiqueta="Resultado del período" valor={cortoVista(ing - egr)} detalle={ing ? `${Math.round(((ing - egr) / ing) * 100)} % de los ingresos` : 'Sin ingresos'} tono={ing - egr >= 0 ? 'ok' : 'alerta'} />
        <Stat etiqueta="Saldo acumulado" valor={cortoVista(loteo ? saldoTotal(loteo) : datos.loteos.reduce((a, l) => a + saldoTotal(l.id), 0))} detalle="Desde la apertura de la caja" />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Ingresos, egresos y saldo" subtitle={`Últimos 12 meses en ${vista === 'ARS' ? 'pesos' : 'dólares'}; la línea es el saldo acumulado.`} />
          <div className="px-2 pb-3 pt-4 sm:px-4">
            <div className="h-[280px]" role="img" aria-label={`Gráfico mensual de ingresos, egresos y saldo acumulado. ${serie.map((s) => `${mesLargo(s.mes)}: ingresos ${dineroCorto(s.Ingresos, vista)}, egresos ${dineroCorto(s.Egresos, vista)}, saldo ${dineroCorto(s.Saldo, vista)}`).join('. ')}`}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={serie} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#E4DCCB" />
                  <XAxis dataKey="etiqueta" tick={{ fontSize: 12, fill: '#5B6358' }} tickLine={false} axisLine={{ stroke: '#D9D0BE' }} />
                  <YAxis tickFormatter={(v: number) => dineroCorto(v, vista).replace(/^(US)?\$ /, '')} tick={{ fontSize: 11, fill: '#5B6358' }} tickLine={false} axisLine={false} width={58} />
                  <Tooltip cursor={{ fill: 'rgba(29,41,36,.05)' }} content={({ active, payload, label }) => active && payload?.length ? (
                    <div className="rounded-lg border border-line bg-card px-3 py-2 text-xs shadow-card">
                      <p className="mb-1 font-semibold capitalize">{label}</p>
                      {payload.map((p) => <p key={String(p.dataKey)} className="num flex items-center gap-2"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />{p.name}: <strong>{dinero(Number(p.value), vista)}</strong></p>)}
                    </div>) : null} />
                  <Legend iconType="square" wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                  <Bar isAnimationActive={false} dataKey="Ingresos" fill="#2E5B4B" radius={[3, 3, 0, 0]} maxBarSize={20} />
                  <Bar isAnimationActive={false} dataKey="Egresos" fill="#C98F18" radius={[3, 3, 0, 0]} maxBarSize={20} />
                  <Line isAnimationActive={false} type="monotone" dataKey="Saldo" stroke="#1D2924" strokeWidth={2} dot={{ r: 2.5, fill: '#1D2924' }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>
        <Card>
          <CardHeader title="Egresos por categoría" subtitle={etiquetaPeriodo} />
          {porCategoria.length === 0 ? <Vacio titulo="Sin egresos en el período" /> : (
            <ul className="space-y-3 px-4 py-4">
              {porCategoria.map(([c, v]) => (
                <li key={c}>
                  <div className="mb-1 flex justify-between text-sm"><span>{c}</span><span className="num font-semibold">{fmtVista(v)}</span></div>
                  <BarraSimple pct={(v / (porCategoria[0][1] || 1)) * 100} color="#C98F18" etiqueta={`${c}: ${fmtVista(v)}`} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-4 overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 border-b border-line/70 p-4">
          <h2 className="mr-auto font-display text-lg font-semibold">Movimientos</h2>
          <div className="w-40"><Campo etiqueta="Tipo">{(id) => <Selector id={id} value={tipo} onChange={(e) => { setTipo(e.target.value as '' | 'ingreso' | 'egreso'); setVisibles(25); }}><option value="">Todos</option><option value="ingreso">Ingresos</option><option value="egreso">Egresos</option></Selector>}</Campo></div>
          <div className="w-48"><Campo etiqueta="Categoría">{(id) => <Selector id={id} value={cat} onChange={(e) => { setCat(e.target.value); setVisibles(25); }}><option value="">Todas</option>{categorias.map((c) => <option key={c}>{c}</option>)}</Selector>}</Campo></div>
        </div>
        {filas.length === 0 ? <Vacio titulo="Sin movimientos" texto="No hay movimientos con estos filtros. Probá con otro período o cargá uno nuevo." accion={<Button variant="primary" onClick={() => setNuevo(true)}>Cargar movimiento</Button>} /> : (
          <div className="scroll-x">
            <table className="w-full min-w-[760px] border-collapse">
              <caption className="sr-only">Movimientos de caja</caption>
              <thead className="border-b border-line bg-sand/50"><tr>
                <th scope="col" className="th">Fecha</th><th scope="col" className="th">Loteo</th><th scope="col" className="th">Categoría</th><th scope="col" className="th">Concepto</th><th scope="col" className="th text-right">Monto</th><th scope="col" className="th"><span className="sr-only">Acciones</span></th>
              </tr></thead>
              <tbody className="divide-y divide-line/60">
                {filas.slice(0, visibles).map((f) => (
                  <tr key={f.id}>
                    <td className="td num whitespace-nowrap">{fecha(f.fecha)}</td>
                    <td className="td whitespace-nowrap">{der.loteos.get(f.loteoId)!.nombre}</td>
                    <td className="td"><Badge tono={f.tipo === 'ingreso' ? 'verde' : 'ocre'}>{f.categoria}</Badge></td>
                    <td className="td max-w-[360px] truncate" title={f.concepto}>{f.planId && f.manual === false ? <Link to={`/compradores/${der.planes.get(f.planId)!.compradorId}`} className="hover:underline">{f.concepto}</Link> : f.concepto}</td>
                    <td className={`td num text-right font-semibold ${f.tipo === 'egreso' ? 'text-[#7d3414]' : 'text-moss-dark'}`}>{f.tipo === 'egreso' ? '−' : '+'} {dinero(f.monto, f.moneda)}</td>
                    <td className="td text-right">{f.manual && <button type="button" aria-label={`Eliminar movimiento ${f.concepto}`} onClick={() => { eliminarMovimiento(f.id); aviso('Movimiento eliminado.', 'info'); }} className="rounded p-1.5 text-muted hover:bg-clay-soft hover:text-clay"><Trash2 size={15} /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filas.length > visibles && <div className="border-t border-line/70 p-3 text-center"><Button onClick={() => setVisibles((v) => v + 25)}>Mostrar más ({num(filas.length - visibles)} restantes)</Button></div>}
        <p className="border-t border-line/70 px-4 py-2 text-xs text-muted">Los ingresos por cuotas y anticipos se generan solos al registrar pagos; los demás movimientos se cargan a mano y se pueden eliminar.</p>
      </Card>
      {nuevo && <ModalMovimiento loteoInicial={loteo || datos.loteos[0].id} onClose={() => setNuevo(false)} />}
    </>
  );
}

function ResumenMonedas({ loteoId, movs }: { loteoId: string; movs: Fila[] }) {
  const saldo = (m: Moneda) => movs.filter((f) => f.loteoId === loteoId && f.moneda === m).reduce((a, f) => a + (f.tipo === 'ingreso' ? f.monto : -f.monto), 0);
  return <p className="num mt-1 text-xs text-muted">En origen: {dinero(saldo('ARS'), 'ARS')} · {dinero(saldo('USD'), 'USD')}</p>;
}

function ModalMovimiento({ loteoInicial, onClose }: { loteoInicial: string; onClose: () => void }) {
  const { datos, hoy, agregarMovimiento } = useStore();
  const aviso = useAviso();
  const [f, setF] = useState({ loteoId: loteoInicial, tipo: 'egreso' as 'ingreso' | 'egreso', categoria: 'Obra', concepto: '', monto: '', moneda: 'ARS' as Moneda, fecha: hoy });
  const [intento, setIntento] = useState(false);
  const cats = f.tipo === 'egreso' ? CAT_EGR : CAT_ING;
  const monto = Number(f.monto);
  const err = { concepto: f.concepto.trim().length < 3 ? 'Describí el movimiento.' : undefined, monto: !(monto > 0) ? 'Ingresá un monto mayor a cero.' : undefined, fecha: !f.fecha || f.fecha > hoy ? 'La fecha no puede ser futura.' : undefined };
  function guardar() {
    setIntento(true);
    if (err.concepto || err.monto || err.fecha) return;
    agregarMovimiento({ loteoId: f.loteoId, fecha: f.fecha, tipo: f.tipo, categoria: f.categoria, concepto: f.concepto.trim(), monto, moneda: f.moneda });
    aviso(`${f.tipo === 'egreso' ? 'Egreso' : 'Ingreso'} cargado en ${datos.loteos.find((l) => l.id === f.loteoId)!.nombre}.`);
    onClose();
  }
  return (
    <Modal titulo="Cargar movimiento" ancho="md" onClose={onClose} pie={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={guardar}>Guardar movimiento</Button></>}>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
        <Campo etiqueta="Loteo">{(id) => <Selector id={id} value={f.loteoId} onChange={(e) => setF({ ...f, loteoId: e.target.value })}>{datos.loteos.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}</Selector>}</Campo>
        <Campo etiqueta="Tipo">{(id) => <Selector id={id} value={f.tipo} onChange={(e) => { const t = e.target.value as 'ingreso' | 'egreso'; setF({ ...f, tipo: t, categoria: (t === 'egreso' ? CAT_EGR : CAT_ING)[0] }); }}><option value="egreso">Egreso</option><option value="ingreso">Ingreso</option></Selector>}</Campo>
        <Campo etiqueta="Categoría">{(id) => <Selector id={id} value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })}>{cats.map((c) => <option key={c}>{c}</option>)}</Selector>}</Campo>
        <Campo etiqueta="Fecha" error={intento ? err.fecha : undefined}>{(id) => <Entrada id={id} type="date" max={hoy} value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} />}</Campo>
        <div className="sm:col-span-2"><Campo etiqueta="Concepto" error={intento ? err.concepto : undefined}>{(id) => <Entrada id={id} value={f.concepto} onChange={(e) => setF({ ...f, concepto: e.target.value })} placeholder="Ej.: Certificado de obra N° 4 - cordón cuneta" maxLength={90} />}</Campo></div>
        <Campo etiqueta="Monto" error={intento ? err.monto : undefined}>{(id) => <Entrada id={id} type="number" min={0} step="any" inputMode="decimal" className="num" value={f.monto} onChange={(e) => setF({ ...f, monto: e.target.value })} />}</Campo>
        <Campo etiqueta="Moneda">{(id) => <Selector id={id} value={f.moneda} onChange={(e) => setF({ ...f, moneda: e.target.value as Moneda })}><option value="ARS">Pesos ($)</option><option value="USD">Dólares (US$)</option></Selector>}</Campo>
      </form>
    </Modal>
  );
}
