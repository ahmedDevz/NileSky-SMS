import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/hooks/use-auth";
import { ToastProvider } from "@/components/ui/toast";
import { ProtectedRoute, RequirePermission } from "@/components/protected-route";
import { AppLayout } from "@/layouts/app-layout";
import { LoginPage } from "@/pages/login-page";
import { OverviewPage } from "@/pages/overview-page";
import { ReportsPage } from "@/pages/reports-page";
import { ReportDetailPage } from "@/pages/report-detail-page";
import { HazardsPage } from "@/pages/hazards-page";
import { HazardDetailPage } from "@/pages/hazard-detail-page";
import { ActionsPage } from "@/pages/actions-page";
import { ActionDetailPage } from "@/pages/action-detail-page";
import { ChangesPage } from "@/pages/changes-page";
import { ChangeDetailPage } from "@/pages/change-detail-page";
import { AssurancePage } from "@/pages/assurance-page";
import { PromotionPage } from "@/pages/promotion-page";
import { AdminPage } from "@/pages/admin-page";
import { AuditTrailPage } from "@/pages/audit-trail-page";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/" element={<Navigate to="/overview" replace />} />
                <Route path="/overview" element={<OverviewPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/reports/:id" element={<ReportDetailPage />} />
                <Route path="/hazards" element={<HazardsPage />} />
                <Route path="/hazards/:id" element={<HazardDetailPage />} />
                <Route path="/actions" element={<ActionsPage />} />
                <Route path="/actions/:id" element={<ActionDetailPage />} />
                <Route
                  path="/changes"
                  element={
                    <RequirePermission permission="moc:read">
                      <ChangesPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="/changes/:id"
                  element={
                    <RequirePermission permission="moc:read">
                      <ChangeDetailPage />
                    </RequirePermission>
                  }
                />
                <Route path="/assurance" element={<AssurancePage />} />
                <Route path="/promotion" element={<PromotionPage />} />
                <Route
                  path="/admin"
                  element={
                    <RequirePermission permission="user:manage">
                      <AdminPage />
                    </RequirePermission>
                  }
                />
                <Route
                  path="/audit-trail"
                  element={
                    <RequirePermission permission="auditlog:read">
                      <AuditTrailPage />
                    </RequirePermission>
                  }
                />
              </Route>
              <Route path="*" element={<Navigate to="/overview" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
