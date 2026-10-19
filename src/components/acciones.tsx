import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { useStore } from '../store';
import { Badge, Button, Campo, Entrada, Modal, Selector, useAviso } from './ui';
import { dinero, reciboNro } from '../lib/formato';
import { diffDias, fecha } from '../lib/fechas';
import { interesMora, etiquetaLote } from '../lib/calc';
import { montoEnLetras } from '../lib/letras';
import type { MedioPago } from '../types';

interface Acciones {
  cobrar: (planId: string, cuota?: number) => void;
  verRecibo: (pagoId: string) => void;
}
const Ctx = createContext<Acciones>({ cobrar: () => {}, verRecibo: () => {} });
export const useAcciones = () => useContext(Ctx);

export function AccionesProvider({ children }: { children: ReactNode }) {
  const [pago, setPago] = useState<{ planId: string; cuota?: number } | null>(null);
  const [recibo, setRecibo] = useState<string | null>(null);
  const valor = useMemo<Acciones>(() => ({ cobrar: (planId, cuota) => setPago({ planId, cuota }), verRecibo: (id) => setRecibo(id) }), []);
  return (
    <Ctx.Provider value={valor}>
      {children}
      {pago && <ModalPago planId={pago.planId} cuotaInicial={pago.cuota} onClose={() => setPago(null)} onGuardado={(id) => { setPago(null); setRecibo(id); }} />}
      {recibo && <ModalRecibo pagoId={recibo} onClose={() => setRecibo(null)} />}
    </Ctx.Provider>
  );
}

const MEDIOS: MedioPago[] = ['Efectivo', 'Transferencia', 'Depósito', 'Cheque', 'Débito automático'];

function ModalPago({ planId, cuotaInicial, onClose, onGuardado }: { planId: string; cuotaInicial?: number; onClose: () => void; onGuardado: (pagoId: string) => void }) {
  const { der, datos, hoy, registrarPago } = useStore();
  const aviso = useAviso();
  const rs = der.resumen.get(planId)!;
  const plan = rs.plan;
  const comprador = der.compradores.get(plan.compradorId)!;
  const lote = der.lotes.get(plan.loteId)!;
  const loteo = der.loteos.get(lote.loteoId)!;
  const impagas = rs.cuotas.filter((c) => c.estado !== 'pagada');
  const [cuota, setCuota] = useState<number>(cuotaInicial ?? impagas[0]?.n ?? 0);
  const [fechaPago, setFechaPago] = useState(hoy);
  const [medio, setMedio] = useState<MedioPago>('Transferencia');
  const [condonar, setCondonar] = useState(false);
  const [obs, setObs] = useState('');
  const c = rs.cuotas.find((x) => x.n === cuota);
  const importe = c ? c.importe : 0;
  const dias = c ? Math.max(0, diffDias(fechaPago, c.vence)) : 0;
  const interes = !c || condonar ? 0 : interesMora(importe, dias, datos.ajustes);
  const total = importe + interes;
  const fechaInvalida = !fechaPago || fechaPago > hoy;

  function guardar() {
    if (!c || fechaInvalida) return;
    const p = registrarPago({ planId, cuota: c.n, fecha: fechaPago, importe, interes, medio, obs: obs.trim() || undefined });
    aviso(`Pago registrado. Recibo ${reciboNro(p.recibo)}.`);
    onGuardado(p.id);
  }

  return (
    <Modal
      titulo="Registrar pago"
      subtitulo={`${comprador.nombre} · ${loteo.nombre}, ${etiquetaLote(lote)}`}
      onClose={onClose}
      pie={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="primary" onClick={guardar} disabled={!c || fechaInvalida}>Registrar y emitir recibo</Button>
        </>
      }
    >
      {impagas.length === 0 ? (
        <p className="text-sm">Este plan no tiene cuotas pendientes: está cancelado.</p>
      ) : (
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
          <div className="sm:col-span-2">
            <Campo etiqueta="Cuota a cobrar">
              {(id) => (
                <Selector id={id} value={cuota} onChange={(e) => setCuota(Number(e.target.value))}>
                  {impagas.map((x) => (
                    <option key={x.n} value={x.n}>
                      Cuota {x.n}/{plan.cuotas} · vence {fecha(x.vence)} · {x.estado === 'vencida' ? `vencida hace ${x.diasAtraso} d` : 'a vencer'} · {dinero(x.importe, plan.moneda)}
                    </option>
                  ))}
                </Selector>
              )}
            </Campo>
          </div>
          <Campo etiqueta="Fecha de pago" error={fechaInvalida ? 'La fecha no puede ser futura.' : undefined}>
            {(id) => <Entrada id={id} type="date" value={fechaPago} max={hoy} onChange={(e) => setFechaPago(e.target.value)} />}
          </Campo>
          <Campo etiqueta="Medio de pago">
            {(id) => (
              <Selector id={id} value={medio} onChange={(e) => setMedio(e.target.value as MedioPago)}>
                {MEDIOS.map((m) => <option key={m}>{m}</option>)}
              </Selector>
            )}
          </Campo>
          <div className="sm:col-span-2">
            <Campo etiqueta="Observaciones (opcional)">
              {(id) => <Entrada id={id} value={obs} maxLength={120} onChange={(e) => setObs(e.target.value)} placeholder="Ej.: transferencia del Banco Macro" />}
            </Campo>
          </div>
          <div className="sm:col-span-2 rounded-xl border border-line bg-white p-3 text-sm">
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
              <dt className="text-muted">Importe de la cuota{plan.cac ? ' (ajustado por CAC)' : ''}</dt>
              <dd className="num text-right font-medium">{dinero(importe, plan.moneda)}</dd>
              <dt className="text-muted">Interés por mora ({dias} d de atraso, {datos.ajustes.moraMensual} % mensual)</dt>
              <dd className="num text-right font-medium">{dinero(interes, plan.moneda)}</dd>
              <dt className="border-t border-line pt-1 font-semibold">Total a cobrar</dt>
              <dd className="num border-t border-line pt-1 text-right font-display text-lg font-semibold">{dinero(total, plan.moneda)}</dd>
            </dl>
            {interes > 0 || dias > datos.ajustes.diasGracia ? (
              <label className="mt-2 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={condonar} onChange={(e) => setCondonar(e.target.checked)} className="h-4 w-4 accent-[#2E5B4B]" />
                Condonar el interés por mora en este pago
              </label>
            ) : null}
          </div>
        </form>
      )}
    </Modal>
  );
}

export function ModalRecibo({ pagoId, onClose }: { pagoId: string; onClose: () => void }) {
  const { datos, der } = useStore();
  const pago = datos.pagos.find((p) => p.id === pagoId);
  if (!pago) return null;
  const rs = der.resumen.get(pago.planId)!;
  const plan = rs.plan;
  const comprador = der.compradores.get(plan.compradorId)!;
  const lote = der.lotes.get(plan.loteId)!;
  const loteo = der.loteos.get(lote.loteoId)!;
  const total = pago.importe + pago.interes;
  const concepto = pago.cuota === 0 ? 'Anticipo / seña de compra' : `Cuota ${pago.cuota} de ${plan.cuotas}`;
  return (
    <Modal
      titulo={`Recibo ${reciboNro(pago.recibo)}`}
      subtitulo="Vista previa imprimible"
      ancho="lg"
      onClose={onClose}
      pie={
        <>
          <Button onClick={onClose}>Cerrar</Button>
          <Button variant="primary" onClick={() => window.print()}><Printer size={16} /> Imprimir</Button>
        </>
      }
    >
      <article className="print-doc mx-auto max-w-2xl rounded-lg border border-line bg-white p-6 text-[13px] text-black">
        <header className="flex items-start justify-between gap-4 border-b-2 border-black pb-3">
          <div>
            <p className="font-display text-xl font-semibold">Loteadora Demo S.R.L.</p>
            <p className="text-xs">Salta, Argentina · CUIT 30-00000000-0 (ficticio)</p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase tracking-widest">Recibo</p>
            <p className="num font-display text-xl font-semibold">N° {reciboNro(pago.recibo)}</p>
            <p className="text-xs">Fecha: {fecha(pago.fecha)}</p>
          </div>
        </header>
        <section className="mt-4 space-y-1">
          <p>Recibimos de <strong>{comprador.nombre}</strong> (DNI {comprador.dni}) la suma de:</p>
          <p className="rounded border border-black/30 bg-neutral-50 px-3 py-2 italic">{montoEnLetras(total, plan.moneda)}</p>
        </section>
        <table className="mt-4 w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-black text-xs uppercase tracking-wide">
              <th className="py-1 pr-2">Concepto</th>
              <th className="py-1 text-right">Importe</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-black/20">
              <td className="py-1.5 pr-2">{concepto} · {loteo.nombre}, {etiquetaLote(lote)} ({lote.superficie} m²)</td>
              <td className="num py-1.5 text-right">{dinero(pago.importe, plan.moneda, true)}</td>
            </tr>
            {pago.interes > 0 && (
              <tr className="border-b border-black/20">
                <td className="py-1.5 pr-2">Interés por mora</td>
                <td className="num py-1.5 text-right">{dinero(pago.interes, plan.moneda, true)}</td>
              </tr>
            )}
            <tr>
              <td className="py-2 pr-2 text-right font-semibold">Total</td>
              <td className="num py-2 text-right font-display text-lg font-semibold">{dinero(total, plan.moneda, true)}</td>
            </tr>
          </tbody>
        </table>
        <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
          <div><dt className="inline text-neutral-600">Medio de pago: </dt><dd className="inline">{pago.medio}</dd></div>
          <div><dt className="inline text-neutral-600">Cuotas pagas: </dt><dd className="inline">{rs.pagadas} de {plan.cuotas}</dd></div>
          <div><dt className="inline text-neutral-600">Saldo de cuotas: </dt><dd className="num inline">{dinero(rs.saldoCuotas, plan.moneda)}{plan.cac ? ' (con CAC estimado)' : ''}</dd></div>
          {pago.obs && <div><dt className="inline text-neutral-600">Obs.: </dt><dd className="inline">{pago.obs}</dd></div>}
        </dl>
        <footer className="mt-10 grid grid-cols-2 gap-8 text-center text-xs">
          <div className="border-t border-black pt-1">Firma y aclaración — Cobrador</div>
          <div className="border-t border-black pt-1">Conforme — Comprador</div>
        </footer>
        <p className="mt-5 text-center text-[11px] text-neutral-600">Documento de demostración con datos ficticios, sin validez fiscal ni legal.</p>
      </article>
      <p className="no-print mt-3 text-center text-xs text-muted">
        <Badge tono="neutral">Consecutivo automático</Badge>{' '}
        Próximo recibo disponible: {reciboNro(datos.ajustes.proxRecibo)} ·{' '}
        <Link to={`/compradores/${comprador.id}`} onClick={onClose} className="font-semibold text-moss underline">Ver ficha del comprador</Link>
      </p>
    </Modal>
  );
}
