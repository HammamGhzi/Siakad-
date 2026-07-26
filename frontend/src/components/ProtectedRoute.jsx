import { Navigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

// roles: array opsional, contoh ["admin"] atau ["admin","guru"]
export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-slate-500">
        Memuat...
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
