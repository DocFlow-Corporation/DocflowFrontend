import { useEffect } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { SubscriptionProvider } from './auth/SubscriptionContext';
import { AppShell } from './components/AppShell';
import { RequireAdmin, RequireAuth } from './components/Guards';
import { ToastProvider } from './components/Toast';
import { UserDirectoryProvider } from './components/UserDirectoryProvider';
import { AcceptInvitePage } from './pages/AcceptInvitePage';
import { AdminPage } from './pages/AdminPage';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentCreatePage, DocumentVersionPage } from './pages/DocumentCreatePage';
import { DocumentDetailPage } from './pages/DocumentDetailPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PaymentResultPage } from './pages/PaymentResultPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { SelfRegisterPage } from './pages/SelfRegisterPage';
import { TaskDetailPage } from './pages/TaskDetailPage';
import { SubscriptionsPage } from './pages/SubscriptionsPage';
import { TasksPage } from './pages/TasksPage';
import { WorkflowDetailPage } from './pages/WorkflowDetailPage';
import { WorkflowsPage } from './pages/WorkflowsPage';

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <AuthProvider>
        <SubscriptionProvider>
          <ToastProvider>
            <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/self-register" element={<SelfRegisterPage />} />
            <Route path="/accept-invite" element={<AcceptInvitePage />} />

            <Route
              element={
                <RequireAuth>
                  <UserDirectoryProvider>
                    <AppShell />
                  </UserDirectoryProvider>
                </RequireAuth>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="documents" element={<DocumentsPage />} />
              <Route path="documents/new" element={<DocumentCreatePage />} />
              <Route path="documents/:documentId" element={<DocumentDetailPage />} />
              <Route path="documents/:documentId/versions/new" element={<DocumentVersionPage />} />
              <Route path="workflows" element={<WorkflowsPage />} />
              <Route path="workflows/:workflowId" element={<WorkflowDetailPage />} />
              <Route path="tasks" element={<TasksPage />} />
              <Route path="tasks/:taskId" element={<TaskDetailPage />} />
              <Route path="subscriptions" element={<SubscriptionsPage />} />
              <Route path="payment-result" element={<PaymentResultPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route
                path="admin"
                element={
                  <RequireAdmin>
                    <AdminPage />
                  </RequireAdmin>
                }
              />
            </Route>

              <Route path="*" element={<NotFoundPage />} />
              <Route path="/index.html" element={<Navigate to="/" replace />} />
            </Routes>
          </ToastProvider>
        </SubscriptionProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
