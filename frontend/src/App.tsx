import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { Spinner } from './components/ui';

// Route-level code splitting: public visitors only download the active page, not full role dashboards or charts
const PublicExplorePage = lazy(() =>
  import('./pages/PublicExplorePage').then((m) => ({ default: m.PublicExplorePage }))
);
const PublicMatchingPage = lazy(() =>
  import('./pages/PublicMatchingPage').then((m) => ({ default: m.PublicMatchingPage }))
);
const HelpFaqPage = lazy(() =>
  import('./pages/HelpFaqPage').then((m) => ({ default: m.HelpFaqPage }))
);
const LoginPage = lazy(() =>
  import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const RegisterPage = lazy(() =>
  import('./pages/RegisterPage').then((m) => ({ default: m.RegisterPage }))
);
const ProfessorRegisterPage = lazy(() =>
  import('./pages/ProfessorRegisterPage').then((m) => ({ default: m.ProfessorRegisterPage }))
);
const ProjectWorkspacePage = lazy(() =>
  import('./pages/ProjectWorkspacePage').then((m) => ({ default: m.ProjectWorkspacePage }))
);
const StudentDashboard = lazy(() =>
  import('./pages/student/StudentDashboard').then((m) => ({ default: m.StudentDashboard }))
);
const ProfessorDashboard = lazy(() =>
  import('./pages/professor/ProfessorDashboard').then((m) => ({ default: m.ProfessorDashboard }))
);
const AdminDashboard = lazy(() =>
  import('./pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

const PageFallback: React.FC = () => (
  <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
    <Spinner label="Chargement de l'interface..." />
  </div>
);

const AppRoutes: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <Spinner label="Initialisation de PFE CONNECT..." />
      </div>
    );
  }

  const homeByRole = user
    ? user.role === 'ADMIN'
      ? '/admin'
      : user.role === 'PROFESSOR'
      ? '/professor'
      : '/student'
    : '/login';

  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/explore" element={<PublicExplorePage />} />
        <Route path="/catalog" element={<PublicExplorePage />} />
        <Route path="/matching" element={<PublicMatchingPage />} />
        <Route path="/faq" element={<HelpFaqPage />} />
        <Route
          path="/projects/:projectId"
          element={user ? <ProjectWorkspacePage key={user.id} /> : <Navigate to="/login" replace />}
        />
        <Route path="/login" element={user ? <Navigate to={homeByRole} replace /> : <LoginPage />} />
        <Route path="/register" element={user ? <Navigate to={homeByRole} replace /> : <RegisterPage />} />
        <Route
          path="/register/professor"
          element={user ? <Navigate to={homeByRole} replace /> : <ProfessorRegisterPage />}
        />
        <Route
          path="/student/*"
          element={
            user?.role === 'STUDENT' ? (
              <StudentDashboard key={user.id} />
            ) : (
              <Navigate to={homeByRole} replace />
            )
          }
        />
        <Route
          path="/professor/*"
          element={
            user?.role === 'PROFESSOR' ? (
              <ProfessorDashboard key={user.id} />
            ) : (
              <Navigate to={homeByRole} replace />
            )
          }
        />
        <Route
          path="/admin/*"
          element={
            user?.role === 'ADMIN' ? (
              <AdminDashboard key={user.id} />
            ) : (
              <Navigate to={homeByRole} replace />
            )
          }
        />
        <Route path="*" element={<Navigate to={homeByRole} replace />} />
      </Routes>
    </Suspense>
  );
};

export const App: React.FC = () => (
  <BrowserRouter>
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  </BrowserRouter>
);

export default App;
