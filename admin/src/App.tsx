import { Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/AdminLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { CatalogPage } from './pages/CatalogPage';
import { LoginPage } from './pages/LoginPage';
import { MovieFormPage } from './pages/MovieFormPage';
import { SeriesDetailPage } from './pages/SeriesDetailPage';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/" element={<CatalogPage />} />
          <Route path="/movies/new" element={<MovieFormPage />} />
          <Route path="/movies/:id/edit" element={<MovieFormPage />} />
          <Route path="/series/new" element={<SeriesDetailPage />} />
          <Route path="/series/:id" element={<SeriesDetailPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
