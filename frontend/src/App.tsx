import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import { MotionConfig } from 'framer-motion';
import { sunshareTheme } from './theme/muiTheme';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { OnboardingGate } from './pages/OnboardingGate';
import { AppShell } from './components/AppShell';
import { MemberOverview } from './pages/member/MemberOverview';
import { MemberReadingsPage } from './pages/member/MemberReadingsPage';
import { MemberInstallationsPage } from './pages/member/MemberInstallationsPage';
import { CommunityBoardPage } from './pages/shared/CommunityBoardPage';
import { CommunityInsightsPage } from './pages/shared/CommunityInsightsPage';
import { PredictionsPage } from './pages/shared/PredictionsPage';
import { ManagerOverview } from './pages/manager/ManagerOverview';
import { ManagerReadingsPage } from './pages/manager/ManagerReadingsPage';
import { ManagerAnomaliesPage } from './pages/manager/ManagerAnomaliesPage';
import { ManagerInstallationsPage } from './pages/manager/ManagerInstallationsPage';
import { ManagerMembersPage } from './pages/manager/ManagerMembersPage';
import { ManagerReportsPage } from './pages/manager/ManagerReportsPage';
import { PlatformAdminPage } from './pages/admin/PlatformAdminPage';

function WorkspaceHome() {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === 'PLATFORM_ADMIN') return <PlatformAdminPage activeTab="DASHBOARD" />;
  if (user.role === 'COMMUNITY_MANAGER') return <ManagerOverview />;
  return <MemberOverview />;
}

function WorkspaceRoutes() {
  const { user } = useAuth();
  return (
    <OnboardingGate>
      <AppShell>
        <Routes>
          <Route index element={<WorkspaceHome />} />
          {user?.role === 'MEMBER' && (
            <>
              <Route path="readings" element={<MemberReadingsPage />} />
              <Route path="installations" element={<MemberInstallationsPage />} />
              <Route path="insights" element={<CommunityInsightsPage />} />
              <Route path="predictions" element={<PredictionsPage />} />
              <Route path="community-posts" element={<CommunityBoardPage />} />
            </>
          )}
          {user?.role === 'COMMUNITY_MANAGER' && (
            <>
              <Route path="readings" element={<ManagerReadingsPage />} />
              <Route path="anomalies" element={<ManagerAnomaliesPage />} />
              <Route path="installations" element={<ManagerInstallationsPage />} />
              <Route path="insights" element={<CommunityInsightsPage />} />
              <Route path="predictions" element={<PredictionsPage />} />
              <Route path="community" element={<ManagerMembersPage />} />
              <Route path="community-posts" element={<CommunityBoardPage />} />
              <Route path="reports" element={<ManagerReportsPage />} />
            </>
          )}
          {user?.role === 'PLATFORM_ADMIN' && (
            <>
              <Route path="communities" element={<PlatformAdminPage activeTab="COMMUNITIES" />} />
              <Route path="pending-requests" element={<PlatformAdminPage activeTab="PENDING" />} />
              <Route path="predictions" element={<PredictionsPage />} />
            </>
          )}
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      </AppShell>
    </OnboardingGate>
  );
}

export function App() {
  return (
    <ThemeProvider theme={sunshareTheme}>
      <MotionConfig reducedMotion="user">
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/app/*" element={<WorkspaceRoutes />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}

export default App;
