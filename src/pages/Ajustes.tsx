import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { useStore } from '../store';
import { Button, Campo, Card, CardHeader, Entrada, PageHeader, Segmentado } from '../components/ui';
import { ConfirmarReset } from '../components/Layout';
import { dinero, porcentaje } from '../lib/formato';
import { mesLargo, mesDe, rangoMeses, sumarMeses } from '../lib/fechas';
import { resolverPreparadoPara } from '../config';

export default function Ajustes() {
  const { datos, der, hoy, setAjustes } = useStore();
  const [reset, setReset] = useState(false);
  const a = datos.ajustes;
  const meses = rangoMeses(sumarMeses(mesDe(hoy), -11), mesDe(hoy));
  const acumulado = der.indice(mesDe(hoy)) / der.indice(sumarMeses(mesDe(hoy), -12)) - 1;
  const para = resolverPreparadoPara();
  return (
    <>
      <PageHeader titulo="Ajustes" descripcion="Parámetros que afectan a todo el prototipo: cotización, mora, ajuste CAC y datos de ejemplo." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Moneda y cotización" subtitle="Cada plan declara su moneda; la cotización se usa para consolidar tableros y caja." />
          <div className="space-y-4 p-4">
            <Campo etiqueta="Cotización: 1 dólar equivale a (pesos)" ayuda="Valor ficticio de referencia; cambialo y los importes consolidados se recalculan al instante.">
              {(id) => <Entrada id={id} type="number" min={1} step={10} className="num" value={a.usdArs} onChange={(e) => setAjustes({ usdArs: Math.max(1, Number(e.target.value)) })} />}
            </Campo>
            <div>
              <p className="label">Consolidar y mostrar en</p>
              <Segmentado etiqueta="Moneda de visualización" valor={a.monedaVista} onChange={(m) => setAjustes({ monedaVista: m })} opciones={[{ valor: 'ARS', etiqueta: 'Pesos ($)' }, { valor: 'USD', etiqueta: 'Dólares (US$)' }]} />
            </div>
            <p className="rounded-lg bg-sand/60 p-3 text-sm">US$ 1 = <strong className="num">{dinero(a.usdArs, 'ARS')}</strong> · $ 1.000.000 = <strong className="num">{dinero(Math.round((1_000_000 / a.usdArs) * 100) / 100, 'USD', true)}</strong></p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Interés por mora" subtitle="Se aplica a cuotas impagas pasados los días de gracia." />
          <div className="grid grid-cols-2 gap-4 p-4">
            <Campo etiqueta="Tasa mensual (%)">{(id) => <Entrada id={id} type="number" min={0} max={20} step={0.5} className="num" value={a.moraMensual} onChange={(e) => setAjustes({ moraMensual: Math.max(0, Math.min(20, Number(e.target.value))) })} />}</Campo>
            <Campo etiqueta="Días de gracia">{(id) => <Entrada id={id} type="number" min={0} max={60} className="num" value={a.diasGracia} onChange={(e) => setAjustes({ diasGracia: Math.max(0, Math.min(60, Math.round(Number(e.target.value)))) })} />}</Campo>
            <p className="col-span-2 text-sm text-muted">El cálculo es proporcional por día: importe × tasa × días ÷ 30. Los intereses ya cobrados en pagos anteriores no cambian.</p>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Ajuste CAC (simulado)" subtitle="Los planes en pesos con ajuste actualizan cada cuota según la variación mensual del índice." />
          <div className="grid gap-4 p-4 md:grid-cols-[280px_1fr]">
            <div className="space-y-3">
              <Campo etiqueta="Variación mensual proyectada (%)" ayuda="Se usa para las cuotas de meses futuros.">{(id) => <Entrada id={id} type="number" min={0} max={15} step={0.1} className="num" value={a.cacProyectado} onChange={(e) => setAjustes({ cacProyectado: Math.max(0, Math.min(15, Number(e.target.value))) })} />}</Campo>
              <p className="text-sm">Acumulado últimos 12 meses: <strong className="num">{porcentaje(acumulado * 100)}</strong></p>
              <p className="text-xs text-muted">Serie inventada para la demostración: no refleja el índice oficial de la Cámara Argentina de la Construcción.</p>
            </div>
            <div className="scroll-x">
              <table className="w-full min-w-[420px] border-collapse text-sm">
                <caption className="sr-only">Variación mensual del índice CAC simulado</caption>
                <thead><tr className="border-b border-line"><th scope="col" className="th">Mes</th><th scope="col" className="th text-right">Variación</th><th scope="col" className="th text-right">Índice (base 100)</th></tr></thead>
                <tbody className="divide-y divide-line/50">{meses.map((m) => (
                  <tr key={m}><td className="td py-1.5">{mesLargo(m)}</td><td className="td num py-1.5 text-right">{porcentaje(datos.cac[m] ?? a.cacProyectado)}</td><td className="td num py-1.5 text-right">{der.indice(m).toLocaleString('es-AR', { maximumFractionDigits: 1 })}</td></tr>
                ))}</tbody>
              </table>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Datos de ejemplo" subtitle="Todo lo que ves es ficticio." />
          <div className="grid gap-4 p-4 md:grid-cols-2">
            <div className="space-y-2 text-sm">
              <p>Loteos, lotes, compradores, pagos y movimientos se generan por código con fechas relativas al día de hoy. Los cambios que hagas se guardan en este navegador (localStorage); no hay servidor.</p>
              <p className="text-muted">Nombres de compradores, DNI, CUIL, teléfonos y correos son inventados. El proveedor “Loteadora Demo S.R.L.” y su CUIT no existen.</p>
              <Button variant="accent" onClick={() => setReset(true)}><RotateCcw size={16} /> Restablecer datos de ejemplo</Button>
            </div>
            <div className="rounded-lg bg-sand/60 p-3 text-sm">
              <p className="font-semibold">Personalizar la cinta del prototipo</p>
              <p className="mt-1 text-muted">Agregá <code className="rounded bg-white px-1">?para=Nombre</code> a la dirección, o definí <code className="rounded bg-white px-1">VITE_PREPARADO_PARA</code> al compilar.</p>
              <p className="mt-2">Ahora: <strong>{para ? `Preparado para ${para}` : 'cinta genérica, sin destinatario'}</strong></p>
            </div>
          </div>
        </Card>
      </div>
      {reset && <ConfirmarReset onClose={() => setReset(false)} />}
    </>
  );
}
