import { useMemo } from 'react';
import { useStore } from '../store';
import { dinero, dineroCorto } from './formato';
import type { Moneda } from '../types';

/** Formateo y conversión a la moneda de visualización elegida (cotización configurable). */
export function useDinero() {
  const { aVista, datos } = useStore();
  const vista = datos.ajustes.monedaVista;
  return useMemo(
    () => ({
      vista,
      conv: (m: number, de: Moneda) => aVista(m, de),
      fmt: (m: number, de: Moneda) => dinero(aVista(m, de), vista),
      corto: (m: number, de: Moneda) => dineroCorto(aVista(m, de), vista),
      cortoVista: (m: number) => dineroCorto(m, vista),
      fmtVista: (m: number) => dinero(m, vista),
    }),
    [aVista, vista],
  );
}
