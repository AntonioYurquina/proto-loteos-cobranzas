import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { Button, Campo, Entrada, Modal, Selector, useAviso } from './ui';
import { useAcciones } from './acciones';
import { conv, etiquetaLote } from '../lib/calc';
import { dinero, num } from '../lib/formato';
import { fecha, fechaEnMes, mesDe, sumarDias, sumarMeses } from '../lib/fechas';
import type { Lote, MedioPago, Moneda } from '../types';

export function ModalReserva({ lote, onClose }: { lote: Lote; onClose: () => void }) {
  const { reservar, hoy, der } = useStore();
  const aviso = useAviso();
  const [nombre, setNombre] = useState('');
  const [tel, setTel] = useState('');
  const [dias, setDias] = useState(7);
  const [intento, setIntento] = useState(false);
  const vence = sumarDias(hoy, dias);
  const loteo = der.loteos.get(lote.loteoId)!;
  const errNombre = intento && nombre.trim().length < 3 ? 'Ingresá el nombre del interesado.' : undefined;

  function guardar() {
    setIntento(true);
    if (nombre.trim().length < 3) return;
    reservar(lote.id, { nombre: nombre.trim(), telefono: tel.trim(), fecha: hoy, vence });
    aviso(`${etiquetaLote(lote)} reservado hasta el ${fecha(vence)}.`);
    onClose();
  }
  return (
    <Modal
      titulo="Reservar lote"
      subtitulo={`${loteo.nombre} · ${etiquetaLote(lote)} · ${num(lote.superficie)} m²`}
      onClose={onClose}
      ancho="sm"
      pie={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={guardar}>Confirmar reserva</Button></>}
    >
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
        <Campo etiqueta="Interesado" error={errNombre}>
          {(id) => <Entrada id={id} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre y apellido" autoComplete="off" />}
        </Campo>
        <Campo etiqueta="Teléfono (opcional)">
          {(id) => <Entrada id={id} value={tel} onChange={(e) => setTel(e.target.value)} placeholder="(387) 15-000-0000" inputMode="tel" />}
        </Campo>
        <Campo etiqueta="Duración de la reserva" ayuda={`La reserva vence el ${fecha(vence)}; después de esa fecha el lote queda marcado para liberar.`}>
          {(id) => (
            <Selector id={id} value={dias} onChange={(e) => setDias(Number(e.target.value))}>
              {[3, 7, 15, 30].map((d) => <option key={d} value={d}>{d} días</option>)}
            </Selector>
          )}
        </Campo>
      </form>
    </Modal>
  );
}

const MEDIOS: MedioPago[] = ['Transferencia', 'Efectivo', 'Depósito', 'Cheque'];

export function ModalVenta({ lote, onClose }: { lote: Lote; onClose: () => void }) {
  const { datos, der, hoy, vender, crearComprador } = useStore();
  const aviso = useAviso();
  const { verRecibo } = useAcciones();
  const loteo = der.loteos.get(lote.loteoId)!;
  const [modo, setModo] = useState<'existente' | 'nuevo'>('nuevo');
  const [busca, setBusca] = useState('');
  const [compradorId, setCompradorId] = useState('');
  const [nuevo, setNuevo] = useState({ nombre: lote.reserva?.nombre ?? '', dni: '', cuil: '', telefono: lote.reserva?.telefono ?? '', email: '', domicilio: '' });
  const [moneda, setMoneda] = useState<Moneda>(loteo.monedaLista);
  const precioLista = Math.round(conv(lote.precio, loteo.monedaLista, moneda, datos.ajustes.usdArs) / (moneda === 'ARS' ? 100000 : 100)) * (moneda === 'ARS' ? 100000 : 100);
  const [precioTxt, setPrecioTxt] = useState<string>('');
  const precio = precioTxt === '' ? precioLista : Number(precioTxt);
  const [pctAnt, setPctAnt] = useState(25);
  const [cuotas, setCuotas] = useState(36);
  const [cac, setCac] = useState(loteo.monedaLista === 'ARS');
  const [diaVenc, setDiaVenc] = useState(10);
  const [cobrar, setCobrar] = useState(true);
  const [medio, setMedio] = useState<MedioPago>('Transferencia');
  const [intento, setIntento] = useState(false);

  const paso = moneda === 'USD' ? 10 : 1000;
  const anticipo = Math.round((precio * pctAnt) / 100 / paso) * paso;
  const pasoC = moneda === 'USD' ? 5 : 500;
  const valorCuota = Math.max(0, Math.round((precio - anticipo) / cuotas / pasoC) * pasoC);
  const total = anticipo + valorCuota * cuotas;
  const primerVenc = fechaEnMes(sumarMeses(mesDe(hoy), 1), diaVenc);

  const lista = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return datos.compradores.filter((c) => !q || c.nombre.toLowerCase().includes(q) || c.dni.includes(q)).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [datos.compradores, busca]);

  const errores = {
    comprador: modo === 'existente' ? (compradorId ? undefined : 'Elegí un comprador de la lista.') : nuevo.nombre.trim().length < 3 ? 'Ingresá el nombre y apellido.' : !/^[\d.]{7,10}$/.test(nuevo.dni.trim()) ? 'Ingresá el DNI (7 u 8 dígitos).' : undefined,
    precio: !(precio > 0) ? 'Ingresá un precio válido.' : undefined,
  };

  function confirmar() {
    setIntento(true);
    if (errores.comprador || errores.precio) return;
    let cid = compradorId;
    if (modo === 'nuevo') {
      cid = crearComprador({ ...nuevo, nombre: nuevo.nombre.trim(), dni: nuevo.dni.trim(), domicilio: nuevo.domicilio.trim() || 'Sin informar', email: nuevo.email.trim() || '-', telefono: nuevo.telefono.trim() || '-', cuil: nuevo.cuil.trim() || '-' }).id;
    }
    const r = vender({ loteId: lote.id, compradorId: cid, moneda, precio, anticipo, cuotas, valorCuota, cac: moneda === 'ARS' && cac, diaVenc, cobrarAnticipo: cobrar, medio });
    aviso(`Venta registrada: ${etiquetaLote(lote)} de ${loteo.nombre}.`);
    onClose();
    if (r.pago) verRecibo(r.pago.id);
  }

  return (
    <Modal
      titulo="Vender lote"
      subtitulo={`${loteo.nombre} · ${etiquetaLote(lote)} · ${num(lote.superficie)} m² · lista ${dinero(lote.precio, loteo.monedaLista)}`}
      ancho="lg"
      onClose={onClose}
      pie={<><Button onClick={onClose}>Cancelar</Button><Button variant="primary" onClick={confirmar}>Confirmar venta</Button></>}
    >
      <form className="grid gap-6 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); confirmar(); }}>
        <fieldset className="space-y-3">
          <legend className="mb-1 font-display text-lg font-semibold">1. Comprador</legend>
          <div className="inline-flex rounded-lg border border-line bg-white p-0.5 text-xs font-semibold" role="group" aria-label="Tipo de comprador">
            {(['nuevo', 'existente'] as const).map((m) => (
              <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)} className={`rounded-md px-3 py-1.5 ${modo === m ? 'bg-ink text-white' : 'hover:bg-sand/70'}`}>
                {m === 'nuevo' ? 'Comprador nuevo' : 'Ya cargado'}
              </button>
            ))}
          </div>
          {modo === 'existente' ? (
            <>
              <Campo etiqueta="Buscar por nombre o DNI">{(id) => <Entrada id={id} value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Ej.: Cardozo" />}</Campo>
              <Campo etiqueta="Comprador" error={intento ? errores.comprador : undefined}>
                {(id) => (
                  <Selector id={id} value={compradorId} onChange={(e) => setCompradorId(e.target.value)} size={1}>
                    <option value="">Seleccioná ({lista.length})</option>
                    {lista.map((c) => <option key={c.id} value={c.id}>{c.nombre} · DNI {c.dni}</option>)}
                  </Selector>
                )}
              </Campo>
            </>
          ) : (
            <>
              <Campo etiqueta="Nombre y apellido" error={intento && nuevo.nombre.trim().length < 3 ? 'Ingresá el nombre y apellido.' : undefined}>
                {(id) => <Entrada id={id} value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} autoComplete="off" />}
              </Campo>
              <div className="grid grid-cols-2 gap-3">
                <Campo etiqueta="DNI" error={intento && errores.comprador?.includes('DNI') ? 'Revisá el DNI.' : undefined}>
                  {(id) => <Entrada id={id} value={nuevo.dni} onChange={(e) => setNuevo({ ...nuevo, dni: e.target.value })} inputMode="numeric" placeholder="30.123.456" />}
                </Campo>
                <Campo etiqueta="CUIL (opcional)">{(id) => <Entrada id={id} value={nuevo.cuil} onChange={(e) => setNuevo({ ...nuevo, cuil: e.target.value })} placeholder="20-30123456-7" />}</Campo>
              </div>
              <Campo etiqueta="Teléfono (opcional)">{(id) => <Entrada id={id} value={nuevo.telefono} onChange={(e) => setNuevo({ ...nuevo, telefono: e.target.value })} inputMode="tel" />}</Campo>
            </>
          )}
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-1 font-display text-lg font-semibold">2. Plan de pagos</legend>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Moneda del plan">
              {(id) => (
                <Selector id={id} value={moneda} onChange={(e) => { const m = e.target.value as Moneda; setMoneda(m); setPrecioTxt(''); setCac(m === 'ARS'); }}>
                  <option value="USD">Dólares (US$)</option>
                  <option value="ARS">Pesos ($)</option>
                </Selector>
              )}
            </Campo>
            <Campo etiqueta="Precio acordado" error={intento ? errores.precio : undefined}>
              {(id) => <Entrada id={id} type="number" min={0} step={paso} value={precioTxt === '' ? precioLista : precioTxt} onChange={(e) => setPrecioTxt(e.target.value)} className="num" />}
            </Campo>
            <Campo etiqueta="Anticipo">
              {(id) => (
                <Selector id={id} value={pctAnt} onChange={(e) => setPctAnt(Number(e.target.value))}>
                  {[10, 20, 25, 30, 40, 50].map((p) => <option key={p} value={p}>{p} %</option>)}
                </Selector>
              )}
            </Campo>
            <Campo etiqueta="Cantidad de cuotas">
              {(id) => <Selector id={id} value={cuotas} onChange={(e) => setCuotas(Number(e.target.value))}>{[6, 12, 24, 36, 48, 60].map((n) => <option key={n} value={n}>{n}</option>)}</Selector>}
            </Campo>
            <Campo etiqueta="Vencen el día">
              {(id) => <Selector id={id} value={diaVenc} onChange={(e) => setDiaVenc(Number(e.target.value))}>{[5, 10, 15, 20, 25].map((n) => <option key={n} value={n}>{n} de cada mes</option>)}</Selector>}
            </Campo>
            <div className="flex items-end pb-2">
              <label className={`flex items-center gap-2 text-sm ${moneda === 'USD' ? 'opacity-50' : ''}`}>
                <input type="checkbox" className="h-4 w-4 accent-[#2E5B4B]" checked={moneda === 'ARS' && cac} disabled={moneda === 'USD'} onChange={(e) => setCac(e.target.checked)} />
                Ajuste mensual CAC
              </label>
            </div>
          </div>
          <div className="rounded-xl border border-line bg-white p-3 text-sm">
            <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1">
              <dt className="text-muted">Anticipo</dt><dd className="num text-right font-medium">{dinero(anticipo, moneda)}</dd>
              <dt className="text-muted">{cuotas} cuotas de</dt><dd className="num text-right font-medium">{dinero(valorCuota, moneda)}{moneda === 'ARS' && cac ? ' + CAC' : ''}</dd>
              <dt className="text-muted">Primer vencimiento</dt><dd className="text-right font-medium">{fecha(primerVenc)}</dd>
              <dt className="border-t border-line pt-1 font-semibold">Total del plan</dt><dd className="num border-t border-line pt-1 text-right font-display text-lg font-semibold">{dinero(total, moneda)}</dd>
            </dl>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[#2E5B4B]" checked={cobrar} onChange={(e) => setCobrar(e.target.checked)} />
            Registrar el anticipo cobrado hoy y emitir recibo
          </label>
          {cobrar && (
            <Campo etiqueta="Medio de pago del anticipo">
              {(id) => <Selector id={id} value={medio} onChange={(e) => setMedio(e.target.value as MedioPago)}>{MEDIOS.map((m) => <option key={m}>{m}</option>)}</Selector>}
            </Campo>
          )}
        </fieldset>
      </form>
    </Modal>
  );
}
