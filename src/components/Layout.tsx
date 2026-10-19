import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom';
import { Map as MapIcon, Menu, LayoutGrid, Table2, Users, Receipt, Wallet, Stamp, Settings, RotateCcw, X } from 'lucide-react';
import { producto, resolverPreparadoPara } from '../config';
import { useStore } from '../store';
import { Button, Modal, Segmentado, useAviso } from './ui';
import { fechaLarga } from '../lib/fechas';
import { dinero } from '../lib/formato';

export function Marca({ claro = true }: { claro?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <svg width="34" height="34" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill={claro ? '#E8E0D0' : '#1D2924'} />
        <path d="M11 25V13l5-6 5 6v12z" fill={claro ? '#1D2924' : '#E8E0D0'} />
        <path d="M11 13h10" stroke="#B04F27" strokeWidth="2" />
        <path d="M8 25h16" stroke="#C98F18" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <div className="leading-tight">
        <p className={`font-display text-xl font-semibold ${claro ? 'text-paper' : 'text-ink'}`}>{producto.nombre}</p>
        <p className={`text-[11px] uppercase tracking-[0.14em] ${claro ? 'text-sage' : 'text-muted'}`}>{producto.subtitulo}</p>
      </div>
    </div>
  );
}

const NAV = [
  { to: '/', etiqueta: 'Tablero', icono: LayoutGrid, fin: true },
  { to: '/mapa', etiqueta: 'Mapa de loteo', icono: MapIcon },
  { to: '/stock', etiqueta: 'Stock de lotes', icono: Table2 },
  { to: '/compradores', etiqueta: 'Compradores', icono: Users },
  { to: '/cobranzas', etiqueta: 'Cobranzas', icono: Receipt, badge: true },
  { to: '/caja', etiqueta: 'Caja por desarrollo', icono: Wallet },
  { to: '/escrituracion', etiqueta: 'Escrituración', icono: Stamp },
  { to: '/ajustes', etiqueta: 'Ajustes', icono: Settings },
];

export function ConfirmarReset({ onClose }: { onClose: () => void }) {
  const { restablecer } = useStore();
  const aviso = useAviso();
  return (
    <Modal
      titulo="Restablecer datos de ejemplo"
      onClose={onClose}
      ancho="sm"
      pie={
        <>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            variant="accent"
            onClick={() => { restablecer(); aviso('Datos de ejemplo restablecidos.'); onClose(); }}
          >
            <RotateCcw size={15} /> Restablecer
          </Button>
        </>
      }
    >
      <p className="text-sm">
        Se descartan todos los cambios que hiciste (ventas, pagos, reservas, movimientos y ajustes) y se vuelven a generar los datos ficticios con fechas relativas a hoy.
      </p>
    </Modal>
  );
}

export default function Layout() {
  const { datos, der, setAjustes } = useStore();
  const [menu, setMenu] = useState(false);
  const [reset, setReset] = useState(false);
  const loc = useLocation();
  const para = useMemo(() => resolverPreparadoPara(), []);
  useEffect(() => setMenu(false), [loc.pathname]);
  useEffect(() => { window.scrollTo(0, 0); }, [loc.pathname]);
  const vencidas = der.cuotas.filter((c) => c.estado === 'vencida').length;

  const sidebar = (
    <div className="contour flex h-full flex-col bg-ink text-paper">
      <div className="flex items-center justify-between px-5 pb-4 pt-5">
        <Marca />
        <button type="button" className="rounded-lg p-1.5 text-sage hover:bg-white/10 lg:hidden" aria-label="Cerrar menú" onClick={() => setMenu(false)}>
          <X size={20} />
        </button>
      </div>
      <nav aria-label="Secciones" className="flex-1 space-y-0.5 overflow-y-auto px-3">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.fin}
            className={({ isActive }) =>
              `group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${isActive ? 'bg-paper text-ink' : 'text-paper/85 hover:bg-white/10'}`
            }
          >
            <n.icono size={18} aria-hidden />
            <span className="flex-1">{n.etiqueta}</span>
            {n.badge && vencidas > 0 && (
              <span className="num rounded-full bg-clay px-1.5 py-0.5 text-[11px] font-bold text-white" aria-label={`${vencidas} cuotas vencidas`}>{vencidas}</span>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-3 border-t border-white/10 px-5 py-4 text-xs text-paper/75">
        <p>
          <strong className="text-ochre">Datos ficticios.</strong> Nombres, montos y lotes son inventados para esta demostración.
        </p>
        <button
          type="button"
          onClick={() => setReset(true)}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2 font-semibold text-paper hover:bg-white/10"
        >
          <RotateCcw size={14} /> Restablecer datos de ejemplo
        </button>
      </div>
    </div>
  );

  return (
    <>
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      <div className="no-print bg-ochre px-3 py-1 text-center text-[11px] font-semibold uppercase tracking-[0.12em] text-ink">
        Prototipo de demostración · Datos ficticios{para ? <> · Preparado para {para}</> : null}
      </div>
      <div className="flex min-h-[calc(100vh-24px)]">
        <aside className="no-print hidden w-64 shrink-0 bg-ink lg:block"><div className="sticky top-0 h-[calc(100vh-24px)]">{sidebar}</div></aside>
        {menu && (
          <div className="no-print fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-ink/60" onClick={() => setMenu(false)} aria-hidden />
            <aside className="anim-in absolute inset-y-0 left-0 w-72 max-w-[85vw]">{sidebar}</aside>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <header className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-line/80 bg-paper/90 px-4 py-2.5 backdrop-blur sm:px-6">
            <div className="flex items-center gap-3">
              <button type="button" aria-label="Abrir menú" aria-expanded={menu} className="rounded-lg border border-line bg-white p-2 lg:hidden" onClick={() => setMenu(true)}>
                <Menu size={18} />
              </button>
              <p className="hidden text-sm text-muted first-letter:uppercase sm:block">{fechaLarga(der.hoy)}</p>
              <div className="lg:hidden"><Marca claro={false} /></div>
            </div>
            <div className="flex items-center gap-3">
              <Link to="/ajustes" className="hidden text-xs text-muted underline-offset-2 hover:underline sm:inline" title="Cotización configurable en Ajustes">
                US$ 1 = {dinero(datos.ajustes.usdArs, 'ARS')}
              </Link>
              <Segmentado
                etiqueta="Moneda de visualización"
                valor={datos.ajustes.monedaVista}
                opciones={[{ valor: 'ARS', etiqueta: 'Ver en $' }, { valor: 'USD', etiqueta: 'Ver en US$' }]}
                onChange={(m) => setAjustes({ monedaVista: m })}
              />
            </div>
          </header>
          <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6">
            <Outlet />
          </main>
          <footer className="no-print px-6 pb-8 text-center text-xs text-muted">
            {producto.nombre} · prototipo con datos ficticios · sin servidor: todo se guarda en este navegador.
          </footer>
        </div>
      </div>
      {reset && <ConfirmarReset onClose={() => setReset(false)} />}
    </>
  );
}
