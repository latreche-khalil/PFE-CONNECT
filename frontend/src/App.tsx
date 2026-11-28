import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { HelpFaqPage } from './pages/HelpFaqPage';
import { PresentationPage } from './pages/PresentationPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ProjectWorkspacePage } from './pages/ProjectWorkspacePage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { ProfessorDashboard } from './pages/professor/ProfessorDashboard';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { Spinner } from './components/ui';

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
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/presentation" element={<PresentationPage />} />
      <Route path="/faq" element={<HelpFaqPage />} />
      <Route
        path="/projects/:projectId"
        element={user ? <ProjectWorkspacePage key={user.id} /> : <Navigate to="/login" replace />}
      />
      <Route path="/login" element={user ? <Navigate to={homeByRole} replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to={homeByRole} replace /> : <RegisterPage />} />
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
