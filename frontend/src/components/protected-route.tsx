import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/use-auth";
import { Spinner } from "@/components/ui/misc";

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-500">
        <Spinner className="h-5 w-5" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

export function RequirePermission({
  permission,
  children,
}: {
  permission: string;
  children: React.ReactNode;
}) {
  const { hasPermission } = useAuth();
  if (!hasPermission(permission)) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4">
        <div className="max-w-md text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-red-600">Access restricted</p>
          <h1 className="mt-2 text-2xl font-semibold text-slate-900">You do not have permission for this page</h1>
          <p className="mt-2 text-sm text-slate-500">
            Access is enforced by the backend. If you believe this is an error, contact the System Administrator
            or Safety Manager.
          </p>
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
