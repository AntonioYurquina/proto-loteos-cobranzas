# Lindero · Loteos y cobranzas

> **Prototipo de demostración con datos 100 % ficticios.** Los nombres de compradores, DNI, CUIL, teléfonos, correos, montos y lotes son inventados. "Loteadora Demo S.R.L." y su CUIT no existen. Los recibos y reportes son ejemplos sin validez fiscal ni legal.

Aplicación web de una sola página para **controlar el stock de lotes de varios loteos, las fichas de compradores con su plan de cuotas, la cobranza mensual, la caja de cada desarrollo y el pipeline de escrituración**. No tiene backend: todo corre en el navegador y se guarda en `localStorage`.

![Tablero](docs/capturas/01-tablero.png)

## Para quién es

Hipótesis de cliente (sin confirmar): loteadoras y desarrolladoras de Salta y el NOA con **varios loteos activos**, ventas de lotes **en cuotas** (algunas en dólares, otras en pesos con ajuste CAC), entregas futuras y un **equipo administrativo chico** que hoy lleva todo entre planillas, carpetas y recibos a mano.

Dolores que intenta mostrar resueltos:

- saber en un vistazo qué lotes quedan, cuáles están reservados y cuándo vence cada reserva;
- tener la ficha del comprador (documentación, lotes, cronograma, pagos, recibos) en un solo lugar;
- cobrar y conciliar el mes sin perder cuotas vencidas ni calcular la mora a mano;
- ver la caja de cada loteo por separado y consolidada en pesos o dólares;
- saber en qué paso de la escrituración está cada venta y qué le falta.

## Cómo correrlo

Requisitos: Node 20 o superior.

```bash
npm install
npm run dev                  # desarrollo en http://localhost:5173
npm run build                # tsc --noEmit + build de producción en dist/
npx vite preview --port 4103 # sirve el build en http://localhost:4103
```

Todas las rutas usan hash (`/#/mapa`, `/#/cobranzas`...), por lo que `dist/` se puede publicar en cualquier hosting estático, incluso en una subcarpeta.

### Cinta "Prototipo de demostración"

La cinta superior es genérica. Para mostrar un destinatario:

- por dirección: `http://localhost:4103/?para=Nombre`;
- o al compilar: `VITE_PREPARADO_PARA="Nombre" npm run build`.

Sin parámetro ni variable, no aparece ningún nombre.

## Pantallas

| Pantalla | Qué hace |
| --- | --- |
| **Tablero** | KPIs (lotes disponibles, reservados y vendidos; ventas y cobrado del mes; cuotas vencidas y mora), gráfico de ventas vs. cobranzas de 12 meses, avance de venta por loteo, vencimientos de los próximos 7 días con cobro directo, mayor atraso y reservas por vencer. |
| **Mapa de loteo** | Plano esquemático en SVG generado por código (manzanas, lotes numerados, plaza, calles) con color por estado. Clic en un lote abre su ficha: superficie, valor, estado y acciones para **reservar** (con vencimiento), **vender** (comprador + plan de pagos) y **liberar**. Zoom, filtro por estado y "ir al lote". |
| **Stock de lotes** | Tabla filtrable por loteo, manzana, estado, rango de superficie y de precio; orden por columna; **exportación a CSV** de lo filtrado. |
| **Compradores** | Listado con búsqueda y filtros; ficha con checklist de documentos (DNI, CUIL, domicilio, estado civil, boleto firmado, origen de fondos), lotes y planes, **cronograma de cuotas**, registro de pagos con **recibo numerado e imprimible**, y estado de cuenta imprimible/exportable. |
| **Cobranzas** | Cuotas del mes (por vencer, vencidas, pagadas) por loteo, **registro rápido de pago**, **interés por mora configurable**, reporte mensual imprimible y exportable a CSV. |
| **Caja por desarrollo** | Ingresos (cuotas y anticipos, tomados de las cobranzas) y egresos (obra, comisiones, servicios, marketing, honorarios, impuestos) por loteo, con saldo, gráfico mensual y **carga de movimientos**. |
| **Escrituración** | Kanban: boleto → cuotas al día → documentación completa → escritura programada → escriturado. Las tarjetas se mueven con botones y **avanzar valida requisitos** (sin cuotas vencidas, checklist completo, fecha de escritura). |
| **Ajustes** | Cotización USD/ARS, moneda de visualización, mora, proyección CAC, y **Restablecer datos de ejemplo**. |

### Capturas de escritorio (1440 × 900)

| | |
| --- | --- |
| ![Mapa de loteo](docs/capturas/02-mapa-de-loteo.png) | ![Stock](docs/capturas/03-stock-de-lotes.png) |
| ![Compradores](docs/capturas/04-compradores-ficha.png) | ![Cobranzas](docs/capturas/05-cobranzas.png) |
| ![Caja](docs/capturas/06-caja-por-desarrollo.png) | ![Escrituración](docs/capturas/07-escrituracion.png) |
| ![Recibo](docs/capturas/08-recibo-imprimible.png) | ![Reporte mensual](docs/capturas/09-reporte-mensual.png) |

### Celular (390 × 844)

| | | |
| --- | --- | --- |
| ![Tablero móvil](docs/capturas/movil-01-tablero.png) | ![Mapa móvil](docs/capturas/movil-02-mapa.png) | ![Cobranzas móvil](docs/capturas/movil-03-cobranzas.png) |

Las capturas se regeneran con `node scripts/capturas.mjs` (requiere Playwright y el build sirviéndose en el puerto 4103; la ruta de `playwright-core` se puede indicar con `PLAYWRIGHT_PATH`).

## Reglas y cálculos

- **Monedas:** ARS y USD con formato es-AR. Cada plan declara su moneda; para consolidar (tablero, caja, totales) se usa la cotización configurable de Ajustes, y el botón "Ver en $ / US$" del encabezado cambia la moneda de visualización.
- **Ajuste CAC (simulado):** los planes en pesos con CAC actualizan cada cuota según un índice mensual inventado; los meses futuros usan la variación proyectada de Ajustes. Las cuotas ya cobradas conservan el importe cobrado.
- **Mora:** interés = importe × tasa mensual × días de atraso ÷ 30, después de los días de gracia. Se recalcula al cambiar la configuración; el interés ya cobrado en un pago no cambia (se puede condonar al cobrar).
- **Recibos:** consecutivo automático `0001-00000001`, con monto en letras.
- **Fechas relativas a hoy:** los datos de ejemplo se generan con `new Date()` (mismas semillas, distinta fecha), de modo que siempre hay vencimientos próximos, reservas por vencer y algo de mora. Todo lo que se ve se calcula desde esos datos.

## Qué es simulado

- Todos los datos: 3 loteos (120, 80 y 60 lotes), 45 compradores, ~66 planes, ~400 pagos de 12+ meses, egresos de caja y la serie CAC.
- La cotización, el índice CAC y las tasas de mora son valores de ejemplo.
- Los planos son esquemas generados por código, no representan mensuras reales.
- Sin backend, sin usuarios, sin integración con bancos, ARCA, escribanías ni facturación. Los recibos no son comprobantes válidos.
- Los datos viven en `localStorage` de cada navegador; si pasan más de 45 días desde su generación se regeneran solos. "Restablecer datos de ejemplo" los vuelve a crear en cualquier momento.

## Qué le preguntaría al cliente

1. ¿Cuántos loteos manejan hoy, cuántos lotes por loteo y dónde llevan el stock (planilla, plano en papel, sistema)? ¿Quién lo actualiza cuando se reserva o se vende?
2. ¿Cómo arman los planes de pago (anticipo, cantidad de cuotas, moneda) y cómo calculan el ajuste CAC o el dólar de cada cuota? ¿Qué pasa cuando alguien quiere adelantar o refinanciar?
3. ¿Cómo hacen hoy la cobranza del mes: quién avisa los vencimientos, cómo emiten los recibos y cómo concilian transferencias y efectivo?
4. ¿Qué necesitan ver para decidir cuándo se puede escriturar (cuotas al día, documentación, escribanía) y quién coordina ese proceso?
5. ¿Qué reportes les piden hoy socios, contador o bancos (caja por loteo, mora, ventas por mes) y cuánto tiempo les lleva armarlos?

## Tecnología

Vite + React 18 + TypeScript (estricto) + Tailwind CSS 3, React Router (hash), Recharts para los gráficos y SVG propio para los planos. Tipografías Fraunces y DM Sans empaquetadas con `@fontsource` (sin pedidos externos). Accesibilidad: navegación por teclado, foco visible, diálogos modales con trampa de foco y cierre con Esc, tablas con encabezados, regiones `aria-live` y alternativas textuales para los gráficos.

Estructura: `src/data/seed.ts` (generador de datos), `src/lib/calc.ts` (cuotas, mora, CAC, conversión), `src/store.tsx` (estado + persistencia), `src/pages/*` (pantallas), `src/components/*`.
