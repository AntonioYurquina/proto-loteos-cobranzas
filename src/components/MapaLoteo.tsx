import { useMemo } from 'react';
import type { EstadoLote, Lote, Loteo } from '../types';
import { ESTADO_LOTE_LABEL } from '../lib/calc';

export const COLOR_ESTADO: Record<EstadoLote, { fill: string; stroke: string; text: string }> = {
  disponible: { fill: '#D4E4CB', stroke: '#6E8F66', text: '#1D2924' },
  reservado: { fill: '#F0D27A', stroke: '#A97C0E', text: '#1D2924' },
  vendido: { fill: '#B04F27', stroke: '#7D3414', text: '#FFFFFF' },
  escriturado: { fill: '#34464A', stroke: '#1D2924', text: '#FFFFFF' },
};

const CALLE = 60;
const MARGEN = 46;
const PASILLO = 6;

export function geometria(loteo: Loteo) {
  const wide = loteo.manzanas[0].lotes <= 12;
  const lw = wide ? 46 : 30;
  const lh = wide ? 54 : 40;
  const maxFila = Math.max(...loteo.manzanas.map((m) => Math.ceil(m.lotes / 2)));
  const cellW = maxFila * lw;
  const cellH = lh * 2 + PASILLO;
  const W = MARGEN * 2 + loteo.cols * cellW + (loteo.cols - 1) * CALLE;
  const H = MARGEN * 2 + loteo.rows * cellH + (loteo.rows - 1) * CALLE + 14;
  return { lw, lh, cellW, cellH, W, H, fs: wide ? 14 : 11.5 };
}

interface Props {
  loteo: Loteo;
  lotes: Lote[];
  hoy: string;
  seleccionado?: string;
  visibles: Set<EstadoLote>;
  onSelect: (id: string) => void;
}

export default function MapaLoteo({ loteo, lotes, hoy, seleccionado, visibles, onSelect }: Props) {
  const g = useMemo(() => geometria(loteo), [loteo]);
  const porId = useMemo(() => new Map(lotes.map((l) => [l.id, l])), [lotes]);
  const calles = ['Calle Los Cebiles', 'Pasaje Las Tipas', 'Calle Los Lapachos'];
  const avenidas = ['Av. Principal', 'Calle Los Cardones', 'Calle del Mirador', 'Calle Las Higueras'];

  return (
    <svg
      viewBox={`0 0 ${g.W} ${g.H}`}
      className="block h-auto w-full select-none"
      role="group"
      aria-label={`Plano esquemático del loteo ${loteo.nombre}, ${lotes.length} lotes`}
      style={{ fontFamily: '"DM Sans Variable", system-ui, sans-serif' }}
    >
      <defs>
        <pattern id="rayas" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#F0D27A" />
          <rect width="2.4" height="6" fill="#C9951A" opacity=".55" />
        </pattern>
        <pattern id="puntos" width="7" height="7" patternUnits="userSpaceOnUse">
          <rect width="7" height="7" fill="#34464A" />
          <circle cx="3.5" cy="3.5" r="0.9" fill="#5B7479" />
        </pattern>
      </defs>
      <rect x="0" y="0" width={g.W} height={g.H} rx="14" fill="#E9E1CF" />
      <rect x="10" y="10" width={g.W - 20} height={g.H - 20} rx="10" fill="none" stroke="#C9BFA6" strokeDasharray="5 5" />

      {/* calles horizontales y verticales */}
      {Array.from({ length: loteo.rows - 1 }, (_, r) => {
        const y = MARGEN + (r + 1) * g.cellH + r * CALLE + 16;
        return (
          <text key={`h${r}`} x={g.W / 2} y={y + 4} textAnchor="middle" fontSize="10" fill="#8C8365" letterSpacing="2.5" style={{ textTransform: 'uppercase' }}>
            {avenidas[r % avenidas.length]}
          </text>
        );
      })}
      {Array.from({ length: loteo.cols - 1 }, (_, c) => {
        const x = MARGEN + (c + 1) * g.cellW + c * CALLE + CALLE / 2;
        return (
          <text key={`v${c}`} transform={`translate(${x + 4} ${g.H / 2}) rotate(-90)`} textAnchor="middle" fontSize="10" fill="#8C8365" letterSpacing="2.5" style={{ textTransform: 'uppercase' }}>
            {calles[c % calles.length]}
          </text>
        );
      })}

      {/* espacios verdes */}
      {loteo.espacios.map((e) => {
        const x = MARGEN + e.col * (g.cellW + CALLE);
        const y = MARGEN + e.row * (g.cellH + CALLE);
        return (
          <g key={e.label}>
            <rect x={x} y={y} width={g.cellW} height={g.cellH} rx="10" fill="#C9DAB9" stroke="#7E9D70" />
            {[0.2, 0.42, 0.66, 0.84].map((fx, i) => (
              <circle key={i} cx={x + g.cellW * fx} cy={y + g.cellH * (i % 2 ? 0.3 : 0.68)} r={9 + (i % 2) * 3} fill="#9DBA8B" stroke="#7E9D70" />
            ))}
            <text x={x + g.cellW / 2} y={y + g.cellH / 2 + 4} textAnchor="middle" fontSize="13" fontWeight="700" fill="#34503A">{e.label}</text>
          </g>
        );
      })}

      {/* manzanas */}
      {loteo.manzanas.map((mz) => {
        const bx = MARGEN + mz.col * (g.cellW + CALLE);
        const by = MARGEN + mz.row * (g.cellH + CALLE);
        const arriba = Math.ceil(mz.lotes / 2);
        const wBloque = arriba * g.lw;
        return (
          <g key={mz.letra}>
            <text x={bx} y={by - 8} fontSize="12" fontWeight="700" fill="#1D2924" letterSpacing="1">MANZANA {mz.letra}</text>
            <rect x={bx - 3} y={by - 3} width={wBloque + 6} height={g.cellH + 6} rx="4" fill="#FCFAF5" stroke="#CFC5AC" />
            {Array.from({ length: mz.lotes }, (_, i) => {
              const n = i + 1;
              const l = porId.get(`${loteo.id}-${mz.letra}${n}`);
              if (!l) return null;
              const fila = n <= arriba ? 0 : 1;
              const idx = fila === 0 ? n - 1 : n - arriba - 1;
              const x = bx + idx * g.lw;
              const y = by + fila * (g.lh + PASILLO);
              const col = COLOR_ESTADO[l.estado];
              const sel = seleccionado === l.id;
              const visible = visibles.has(l.estado);
              const vencida = l.estado === 'reservado' && !!l.reserva && l.reserva.vence < hoy;
              const fill = l.estado === 'reservado' ? 'url(#rayas)' : l.estado === 'escriturado' ? 'url(#puntos)' : col.fill;
              const label = `Lote ${mz.letra}-${n}: ${ESTADO_LOTE_LABEL[l.estado]}${vencida ? ', reserva vencida' : ''}, ${l.superficie} metros cuadrados`;
              return (
                <g
                  key={l.id}
                  role="button"
                  tabIndex={visible ? 0 : -1}
                  aria-label={label}
                  aria-pressed={sel}
                  opacity={visible ? 1 : 0.18}
                  onClick={() => visible && onSelect(l.id)}
                  onKeyDown={(e) => { if (visible && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onSelect(l.id); } }}
                  style={{ cursor: visible ? 'pointer' : 'default' }}
                  className="outline-none [&:focus-visible>rect:first-of-type]:stroke-[#B04F27] [&:focus-visible>rect:first-of-type]:stroke-[3]"
                >
                  <title>{label}</title>
                  <rect x={x + 1} y={y + 1} width={g.lw - 2} height={g.lh - 2} rx="2.5" fill={fill} stroke={sel ? '#B04F27' : col.stroke} strokeWidth={sel ? 3.2 : 1} />
                  {l.estado === 'reservado' && <rect x={x + g.lw / 2 - g.fs * 0.95} y={y + g.lh / 2 - g.fs * 0.62} width={g.fs * 1.9} height={g.fs * 1.24} rx="3" fill="#FCFAF5" opacity=".9" />}
                  <text x={x + g.lw / 2} y={y + g.lh / 2 + g.fs * 0.36} textAnchor="middle" fontSize={g.fs} fontWeight="700" fill={l.estado === 'reservado' ? '#1D2924' : col.text}>{n}</text>
                  {vencida && <circle cx={x + g.lw - 6} cy={y + 7} r="3.6" fill="#C4453A" stroke="#fff" strokeWidth="1" />}
                  {l.esquina && l.estado === 'disponible' && <path d={`M${x + 2} ${y + 2}h7v2h-5v5h-2z`} fill="#6E8F66" />}
                </g>
              );
            })}
          </g>
        );
      })}

      {/* selección: se dibuja encima para que no la tapen los vecinos */}
      {seleccionado && (() => {
        const s = porId.get(seleccionado);
        if (!s) return null;
        const mz = loteo.manzanas.find((m) => m.letra === s.manzana)!;
        const arriba = Math.ceil(mz.lotes / 2);
        const fila = s.numero <= arriba ? 0 : 1;
        const idx = fila === 0 ? s.numero - 1 : s.numero - arriba - 1;
        const x = MARGEN + mz.col * (g.cellW + CALLE) + idx * g.lw;
        const y = MARGEN + mz.row * (g.cellH + CALLE) + fila * (g.lh + PASILLO);
        return (
          <g pointerEvents="none" aria-hidden>
            <rect x={x - 2} y={y - 2} width={g.lw + 4} height={g.lh + 4} rx="4" fill="none" stroke="#FFFFFF" strokeWidth="5" />
            <rect x={x - 2} y={y - 2} width={g.lw + 4} height={g.lh + 4} rx="4" fill="none" stroke="#C98F18" strokeWidth="3" />
            <rect x={x + 1} y={y + 1} width={g.lw - 2} height={g.lh - 2} rx="2.5" fill="none" stroke="#1D2924" strokeWidth="2" />
          </g>
        );
      })()}

      {/* norte y acceso */}
      <g transform={`translate(${g.W - 34} 34)`} aria-hidden>
        <circle r="16" fill="#FCFAF5" stroke="#CFC5AC" />
        <path d="M0 -11 L5 5 L0 2 L-5 5 Z" fill="#1D2924" />
        <text y="-17" textAnchor="middle" fontSize="9" fontWeight="700" fill="#1D2924" transform="translate(0 -3)">N</text>
      </g>
      <g transform={`translate(${g.W / 2} ${g.H - 18})`} aria-hidden>
        <path d="M-60 0h120" stroke="#8C8365" strokeWidth="1" strokeDasharray="3 3" />
        <text y="-5" textAnchor="middle" fontSize="10" fill="#8C8365" letterSpacing="2.5">ACCESO — {loteo.nombre.toUpperCase()}</text>
      </g>
    </svg>
  );
}
