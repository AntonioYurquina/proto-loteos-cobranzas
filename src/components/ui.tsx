import {
  createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState,
  type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type InputHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, X, Info, AlertTriangle } from 'lucide-react';

// ---------- Botones ----------
type Variante = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent';
const VARIANTES: Record<Variante, string> = {
  primary: 'bg-moss text-white hover:bg-moss-dark border border-moss-dark/40 shadow-sm',
  secondary: 'bg-white text-ink hover:bg-sand/60 border border-line shadow-sm',
  ghost: 'text-ink hover:bg-sand/70 border border-transparent',
  danger: 'bg-white text-clay hover:bg-clay-soft border border-clay/40',
  accent: 'bg-clay text-white hover:bg-[#963f1c] border border-clay shadow-sm',
};
interface BtnProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variante;
  size?: 'sm' | 'md';
}
export function Button({ variant = 'secondary', size = 'md', className = '', type = 'button', ...rest }: BtnProps) {
  const t = size === 'sm' ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-sm';
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${t} ${VARIANTES[variant]} ${className}`}
      {...rest}
    />
  );
}

// ---------- Etiquetas ----------
export type Tono = 'neutral' | 'verde' | 'arcilla' | 'ocre' | 'pizarra' | 'rojo';
const TONOS: Record<Tono, string> = {
  neutral: 'bg-sand text-ink border-line',
  verde: 'bg-moss-soft text-moss-dark border-moss/30',
  arcilla: 'bg-clay-soft text-[#7d3414] border-clay/30',
  ocre: 'bg-ochre-soft text-[#6d4b05] border-ochre/40',
  pizarra: 'bg-slate2 text-white border-slate2',
  rojo: 'bg-[#f6d9d4] text-[#8a1f12] border-[#c4453a]/40',
};
export function Badge({ tono = 'neutral', children, className = '' }: { tono?: Tono; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${TONOS[tono]} ${className}`}>
      {children}
    </span>
  );
}

// ---------- Contenedores ----------
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>;
}
export function CardHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line/70 px-4 py-3">
      <div>
        <h2 className="text-base font-semibold leading-tight">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageHeader({ titulo, descripcion, acciones }: { titulo: string; descripcion?: ReactNode; acciones?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[1.65rem] font-semibold leading-tight sm:text-3xl">{titulo}</h1>
        {descripcion && <p className="mt-1 max-w-2xl text-sm text-muted">{descripcion}</p>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  );
}

export function Stat({
  etiqueta, valor, detalle, tono = 'neutral', icono,
}: { etiqueta: string; valor: ReactNode; detalle?: ReactNode; tono?: 'neutral' | 'alerta' | 'ok'; icono?: ReactNode }) {
  const borde = tono === 'alerta' ? 'border-l-clay' : tono === 'ok' ? 'border-l-moss' : 'border-l-ochre';
  return (
    <div className={`card border-l-4 ${borde} px-4 py-3`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{etiqueta}</p>
        {icono && <span className="text-muted" aria-hidden>{icono}</span>}
      </div>
      <p className="num mt-1 whitespace-nowrap font-display text-2xl font-semibold leading-tight sm:text-[1.7rem]">{valor}</p>
      {detalle && <p className="mt-0.5 text-xs text-muted">{detalle}</p>}
    </div>
  );
}

export function Progreso({ partes, etiqueta }: { partes: { valor: number; color: string; etiqueta: string }[]; etiqueta: string }) {
  const total = partes.reduce((a, p) => a + p.valor, 0) || 1;
  return (
    <div role="img" aria-label={etiqueta} className="flex h-3 w-full overflow-hidden rounded-full bg-sand">
      {partes.map((p) => (
        <div key={p.etiqueta} title={`${p.etiqueta}: ${p.valor}`} style={{ width: `${(p.valor / total) * 100}%`, background: p.color }} />
      ))}
    </div>
  );
}

export function BarraSimple({ pct, color = '#2E5B4B', etiqueta }: { pct: number; color?: string; etiqueta: string }) {
  return (
    <div role="progressbar" aria-label={etiqueta} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full overflow-hidden rounded-full bg-sand">
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </div>
  );
}

export function Vacio({ titulo, texto, accion }: { titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
      <svg width="56" height="40" viewBox="0 0 56 40" fill="none" stroke="#B9AE95" strokeWidth="1.5" aria-hidden>
        <path d="M2 30c8-10 14 4 22-4s14-12 30-2" />
        <path d="M2 36c8-10 14 4 22-4s14-12 30-2" />
        <rect x="22" y="4" width="12" height="14" rx="2" />
      </svg>
      <p className="mt-3 font-display text-lg font-semibold">{titulo}</p>
      {texto && <p className="mt-1 max-w-sm text-sm text-muted">{texto}</p>}
      {accion && <div className="mt-3">{accion}</div>}
    </div>
  );
}

// ---------- Formularios ----------
export function Campo({ etiqueta, children, ayuda, error }: { etiqueta: string; children: (id: string) => ReactNode; ayuda?: string; error?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="label">{etiqueta}</label>
      {children(id)}
      {ayuda && !error && <p className="mt-1 text-xs text-muted">{ayuda}</p>}
      {error && <p role="alert" className="mt-1 text-xs font-medium text-clay">{error}</p>}
    </div>
  );
}
export function Entrada(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`input ${props.className ?? ''}`} />;
}
export function Selector(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`input pr-8 ${props.className ?? ''}`} />;
}

export function Segmentado<T extends string>({
  valor, opciones, onChange, etiqueta,
}: { valor: T; opciones: { valor: T; etiqueta: string }[]; onChange: (v: T) => void; etiqueta: string }) {
  return (
    <div role="group" aria-label={etiqueta} className="inline-flex rounded-lg border border-line bg-white p-0.5 shadow-sm">
      {opciones.map((o) => (
        <button
          key={o.valor}
          type="button"
          aria-pressed={valor === o.valor}
          onClick={() => onChange(o.valor)}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${valor === o.valor ? 'bg-ink text-white' : 'text-ink hover:bg-sand/70'}`}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  );
}

// ---------- Modal ----------
interface ModalProps {
  titulo: string;
  subtitulo?: string;
  onClose: () => void;
  children: ReactNode;
  pie?: ReactNode;
  ancho?: 'sm' | 'md' | 'lg' | 'xl';
}
const ANCHOS = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };
export function Modal({ titulo, subtitulo, onClose, children, pie, ancho = 'md' }: ModalProps) {
  const panel = useRef<HTMLDivElement>(null);
  const idT = useId();
  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    const foco = panel.current?.querySelector<HTMLElement>('[data-autofocus], input:not([type=hidden]), select, textarea') ?? panel.current;
    foco?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'Tab' && panel.current) {
        const els = Array.from(panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'));
        if (!els.length) return;
        const first = els[0], last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previo?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return createPortal(
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idT}
        tabIndex={-1}
        className={`modal-panel anim-in flex max-h-[94vh] w-full flex-col rounded-t-2xl border border-line bg-card shadow-2xl sm:rounded-2xl ${ANCHOS[ancho]}`}
      >
        <div className="no-print flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 id={idT} className="text-xl font-semibold leading-tight">{titulo}</h2>
            {subtitulo && <p className="mt-0.5 text-sm text-muted">{subtitulo}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-1.5 text-muted hover:bg-sand hover:text-ink">
            <X size={20} />
          </button>
        </div>
        <div className="modal-body min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {pie && <div className="no-print flex flex-wrap items-center justify-end gap-2 border-t border-line bg-sand/40 px-5 py-3">{pie}</div>}
      </div>
    </div>,
    document.body,
  );
}

// ---------- Avisos ----------
type TipoAviso = 'ok' | 'info' | 'error';
interface Aviso { id: number; texto: string; tipo: TipoAviso }
const AvisoCtx = createContext<(texto: string, tipo?: TipoAviso) => void>(() => {});
export const useAviso = () => useContext(AvisoCtx);

export function AvisosProvider({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Aviso[]>([]);
  const mostrar = useCallback((texto: string, tipo: TipoAviso = 'ok') => {
    const id = Date.now() + Math.random();
    setLista((l) => [...l, { id, texto, tipo }]);
    setTimeout(() => setLista((l) => l.filter((a) => a.id !== id)), 4800);
  }, []);
  const valor = useMemo(() => mostrar, [mostrar]);
  return (
    <AvisoCtx.Provider value={valor}>
      {children}
      {createPortal(
        <div className="toast-region pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite" role="status">
          {lista.map((a) => (
            <div key={a.id} className="anim-in pointer-events-auto flex max-w-md items-start gap-2 rounded-xl border border-ink/20 bg-ink px-4 py-3 text-sm text-white shadow-xl">
              {a.tipo === 'ok' ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-sage" /> : a.tipo === 'error' ? <AlertTriangle size={18} className="mt-0.5 shrink-0 text-ochre" /> : <Info size={18} className="mt-0.5 shrink-0 text-sage" />}
              <span>{a.texto}</span>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </AvisoCtx.Provider>
  );
}

export function useMediaQuery(q: string): boolean {
  const [v, setV] = useState(() => (typeof window !== 'undefined' ? window.matchMedia(q).matches : false));
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setV(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [q]);
  return v;
}
