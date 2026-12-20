import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { adminApi } from "@/shared/lib/api";

const AuthContext = createContext(null);

export function formatApiError(detail) {
  if (detail == null) return "حدث خطأ ما — Something went wrong.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail
      .map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e)))
      .filter(Boolean)
      .join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(false);
  const [checkedPath, setCheckedPath] = useState("");
  const { pathname } = useLocation();
  const needsAdminCheck = pathname.startsWith("/admin");

  useEffect(() => {
    const expireSession = () => setUser(false);
    window.addEventListener("skylens:session-expired", expireSession);
    return () => window.removeEventListener("skylens:session-expired", expireSession);
  }, []);

  useEffect(() => {
    // Public pages do not need an admin-session lookup. This avoids an
    // expected 401 request on every normal visitor page load.
    if (!needsAdminCheck) {
      setUser(false);
      setCheckedPath(pathname);
      return;
    }

    let active = true;
    adminApi
      .get("/auth/me")
      .then((r) => {
        if (active) setUser(r.data);
      })
      .catch(() => {
        if (active) setUser(false);
      })
      .finally(() => {
        if (active) setCheckedPath(pathname);
      });
    return () => {
      active = false;
    };
  }, [pathname, needsAdminCheck]);

  const effectiveUser =
    needsAdminCheck && checkedPath !== pathname ? null : user;

  const value = useMemo(
    () => ({
      user: effectiveUser,
      checking: effectiveUser === null,
      login: async (email, password) => {
        const { data } = await adminApi.post("/auth/login", {
          email,
          password,
        });
        setUser(data);
        return data;
      },
      logout: async () => {
        try {
          await adminApi.post("/auth/logout");
        } catch {
          /* noop */
        }
        setUser(false);
      },
    }),
    [effectiveUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export default AuthContext;
