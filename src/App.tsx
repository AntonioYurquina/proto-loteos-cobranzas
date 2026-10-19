import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Tablero from './pages/Tablero';
import Mapa from './pages/Mapa';
import Stock from './pages/Stock';
import Compradores from './pages/Compradores';
import Cobranzas from './pages/Cobranzas';
import Caja from './pages/Caja';
import Escrituracion from './pages/Escrituracion';
import Ajustes from './pages/Ajustes';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Tablero />} />
        <Route path="mapa" element={<Mapa />} />
        <Route path="stock" element={<Stock />} />
        <Route path="compradores" element={<Compradores />} />
        <Route path="compradores/:id" element={<Compradores />} />
        <Route path="cobranzas" element={<Cobranzas />} />
        <Route path="caja" element={<Caja />} />
        <Route path="escrituracion" element={<Escrituracion />} />
        <Route path="ajustes" element={<Ajustes />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
