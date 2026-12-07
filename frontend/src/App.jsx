import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ROLES } from './constants/domain';
import Layout from './components/Layout';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import BrowseFoundPage from './pages/BrowseFoundPage';
import ReportFoundPage from './pages/ReportFoundPage';
import ReportLostPage from './pages/ReportLostPage';
import MatchesPage from './pages/MatchesPage';
import ClaimsPage from './pages/ClaimsPage';
import AdminMatchesPage from './pages/AdminMatchesPage';
import AdminClaimsPage from './pages/AdminClaimsPage';
import StaffInventoryPage from './pages/StaffInventoryPage';
import AdminUsersPage from './pages/AdminUsersPage';

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Loading Campus Care AI...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/browse" element={<BrowseFoundPage />} />
            <Route path="/report-found" element={<ReportFoundPage />} />
            <Route path="/report-lost" element={<ReportLostPage />} />
            <Route path="/matches" element={<MatchesPage />} />
            <Route path="/claims" element={<ClaimsPage />} />

            <Route
              path="/staff/inventory"
              element={
                <ProtectedRoute allowedRoles={[ROLES.STAFF_SECURITY, ROLES.ADMIN]}>
                  <StaffInventoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/matches"
              element={
                <ProtectedRoute allowedRoles={[ROLES.STAFF_SECURITY, ROLES.ADMIN]}>
                  <AdminMatchesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/claims"
              element={
                <ProtectedRoute allowedRoles={[ROLES.STAFF_SECURITY, ROLES.ADMIN]}>
                  <AdminClaimsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute allowedRoles={[ROLES.ADMIN]}>
                  <AdminUsersPage />
                </ProtectedRoute>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
