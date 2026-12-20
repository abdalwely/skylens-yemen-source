import { Navigate } from "react-router-dom";
import { useAuth } from "@/features/authentication/context/AuthContext";

export default function AdminGuard({ children }) {
  const { user } = useAuth();
  if (user === null) {
    return (
      <div data-testid="admin-auth-loading" className="flex min-h-screen items-center justify-center bg-void">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-primary" />
      </div>
    );
  }
  if (!user) return <Navigate to="/admin/login" replace />;
  return children;
}
