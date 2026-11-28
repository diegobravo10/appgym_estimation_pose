import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import RequireAuth from '../features/auth/RequireAuth';
import DashboardPage from '../pages/app/DashboardPage';
import EvaluationPage from '../pages/app/EvaluationPage';
import HistoryPage from '../pages/app/HistoryPage';
import LivePage from '../pages/app/LivePage';
import LiveSetupPage from '../pages/app/LiveSetupPage';
import ProfilePage from '../pages/app/ProfilePage';
import UploadPage from '../pages/app/UploadPage';
import AuthPage from '../pages/public/AuthPage';
import ExerciseDetailPage from '../pages/public/ExerciseDetailPage';
import ExercisesPage from '../pages/public/ExercisesPage';
import HomePage from '../pages/public/HomePage';
import HowItWorksPage from '../pages/public/HowItWorksPage';
import NotFoundPage from '../pages/public/NotFoundPage';
import AppLayout from './AppLayout';
import PublicLayout from './PublicLayout';

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollTop />
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="ejercicios" element={<ExercisesPage />} />
          <Route path="ejercicios/:slug" element={<ExerciseDetailPage />} />
          <Route path="como-funciona" element={<HowItWorksPage />} />
          <Route path="iniciar-sesion" element={<AuthPage mode="login" />} />
          <Route path="registro" element={<AuthPage mode="register" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        <Route path="app" element={<RequireAuth />}>
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="en-vivo" element={<LiveSetupPage />} />
            <Route path="en-vivo/sesion" element={<LivePage />} />
            <Route path="subir-video" element={<UploadPage />} />
            <Route path="historial" element={<HistoryPage />} />
            <Route path="historial/:id" element={<EvaluationPage />} />
            <Route path="perfil" element={<ProfilePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </>
  );
}
