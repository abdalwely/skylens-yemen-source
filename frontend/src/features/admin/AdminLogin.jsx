import PageSeo from "@/components/PageSeo";
import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth, formatApiError } from "@/features/authentication/context/AuthContext";
import { Logo, Loader } from "@/components/HUD";
import { btnPrimary, inputCls } from "./AdminUI";

export default function AdminLogin() {
  const { user, login, checking } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (checking) return <Loader />;
  if (user) return <Navigate to="/admin" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      toast.success("تم تسجيل الدخول بنجاح");
      navigate("/admin");
    } catch (err) {
      setError(formatApiError(err.response?.data?.detail) || err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
    <PageSeo title="Skylens-Yemen Admin Login" description="تسجيل الدخول إلى لوحة إدارة SkyLens Yemen." noindex />
    <div dir="rtl" className="flex min-h-screen items-center justify-center bg-void px-4" data-testid="admin-login-page">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-8 shadow-2xl">
        <div className="mb-8 flex flex-col items-center gap-4 text-center">
          <Logo />
          <div>
            <h1 className="text-xl font-extrabold text-ink">لوحة التحكم</h1>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.25em] text-ink3">Skylens-Yemen Admin</p>
          </div>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink3">البريد الإلكتروني</label>
            <input
              type="email"
              required
              data-testid="admin-login-email-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${inputCls} font-mono`}
              dir="ltr"
              autoComplete="username"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold text-ink3">كلمة المرور</label>
            <input
              type="password"
              required
              data-testid="admin-login-password-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${inputCls} font-mono`}
              dir="ltr"
              autoComplete="current-password"
            />
          </div>
          {error && (
            <p data-testid="admin-login-error" className="rounded-lg border border-rec/40 bg-rec/10 px-3.5 py-2.5 text-sm text-rec">
              {error}
            </p>
          )}
          <button type="submit" disabled={loading} data-testid="admin-login-submit-button" className={`${btnPrimary} w-full`}>
            {loading ? "جارٍ التحقق..." : "تسجيل الدخول"}
          </button>
        </form>
      </div>
    </div>
    </>
  );
}