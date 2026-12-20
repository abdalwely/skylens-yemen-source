import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  KeyRound,
  Pencil,
  Plus,
  ShieldCheck,
  UserCheck,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { adminApi } from "@/shared/lib/api";
import {
  useAuth,
  formatApiError,
} from "@/features/authentication/context/AuthContext";
import {
  AdminInput,
  AdminSelect,
  Modal,
  btnPrimary,
  btnGhost,
} from "../AdminUI";

const ROLE_LABELS = { admin: "مدير عام", editor: "محرر" };
const utf8ByteLength = (value) => new TextEncoder().encode(String(value || "")).length;

const emptyDraft = () => ({
  name: "",
  email: "",
  password: "",
  role: "editor",
});

export default function AdminUsersPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState(null);
  const [draft, setDraft] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () =>
    adminApi
      .get("/admin/users")
      .then(({ data }) => setUsers(data))
      .catch((error) => {
        setUsers([]);
        toast.error(formatApiError(error.response?.data?.detail));
      });
  useEffect(() => {
    if (user?.role === "admin") load();
  }, [user?.role]);

  if (user?.role !== "admin")
    return (
      <div className="rounded-2xl border border-line bg-card p-8 text-center text-rec">
        لا تملك صلاحية إدارة المستخدمين.
      </div>
    );

  const save = async (event) => {
    event.preventDefault();
    if (!draft) return;
    if (!draft.name.trim() || !draft.email.trim())
      return toast.error("الاسم والبريد الإلكتروني مطلوبان");
    if (!draft.id && (utf8ByteLength(draft.password) < 12 || utf8ByteLength(draft.password) > 72))
      return toast.error("كلمة المرور يجب أن تكون بين 12 و72 بايتاً بصيغة UTF-8");
    setSaving(true);
    try {
      if (draft.id) {
        await adminApi.put(`/admin/users/${draft.id}`, {
          name: draft.name,
          email: draft.email,
          role: draft.role,
        });
      } else {
        await adminApi.post("/admin/users", draft);
      }
      toast.success("تم حفظ بيانات المستخدم");
      const selfEmailChanged = draft.id === user.id && draft.email.trim().toLowerCase() !== user.email;
      setDraft(null);
      if (selfEmailChanged) {
        await logout();
        navigate("/admin/login", { replace: true });
      } else {
        load();
      }
    } catch (error) {
      toast.error(formatApiError(error.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (target) => {
    const next = !target.is_active;
    if (target.id === user.id && !next)
      return toast.error("لا يمكنك تعطيل حسابك الحالي");
    try {
      await adminApi.put(`/admin/users/${target.id}`, { is_active: next });
      toast.success(next ? "تم تفعيل المستخدم" : "تم تعطيل المستخدم");
      load();
    } catch (error) {
      toast.error(formatApiError(error.response?.data?.detail));
    }
  };

  const resetPassword = async (event) => {
    event.preventDefault();
    if (utf8ByteLength(newPassword) < 12 || utf8ByteLength(newPassword) > 72)
      return toast.error("كلمة المرور يجب أن تكون بين 12 و72 بايتاً بصيغة UTF-8");
    setSaving(true);
    try {
      await adminApi.post(`/admin/users/${resetTarget.id}/reset-password`, {
        new_password: newPassword,
      });
      toast.success("تم تحديث كلمة المرور");
      const resettingSelf = resetTarget.id === user.id;
      setResetTarget(null);
      setNewPassword("");
      if (resettingSelf) {
        await logout();
        navigate("/admin/login", { replace: true });
      }
    } catch (error) {
      toast.error(formatApiError(error.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div data-testid="admin-users-page">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink">إدارة المستخدمين</h1>
          <p className="mt-1 text-sm text-ink3">
            إدارة حسابات لوحة التحكم وأدوارها وحالة الوصول.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDraft(emptyDraft())}
          className={btnPrimary}
        >
          <Plus className="h-4 w-4" /> إضافة مستخدم
        </button>
      </div>
      {!users ? (
        <div className="flex min-h-52 items-center justify-center">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-line border-t-primary" />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-card/60">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-line text-start text-ink3">
                <th className="p-4 text-start">المستخدم</th>
                <th className="p-4 text-start">الدور</th>
                <th className="p-4 text-start">الحالة</th>
                <th className="p-4 text-end">الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              {users.map((entry) => (
                <tr
                  key={entry.id}
                  className="border-b border-line/60 last:border-0"
                >
                  <td className="p-4">
                    <p className="font-bold text-ink">{entry.name}</p>
                    <p
                      dir="ltr"
                      className="mt-1 text-start font-mono text-xs text-ink3"
                    >
                      {entry.email}
                    </p>
                  </td>
                  <td className="p-4">
                    <span className="inline-flex items-center gap-2 text-ink2">
                      <ShieldCheck className="h-4 w-4 text-primary" />
                      {ROLE_LABELS[entry.role] || entry.role}
                    </span>
                  </td>
                  <td className="p-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs ${entry.is_active ? "bg-emerald-500/10 text-emerald-400" : "bg-rec/10 text-rec"}`}
                    >
                      {entry.is_active ? "نشط" : "معطّل"}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        title="تعديل"
                        onClick={() =>
                          setDraft({
                            id: entry.id,
                            name: entry.name,
                            email: entry.email,
                            role: entry.role,
                          })
                        }
                        className="rounded-lg border border-line p-2 text-ink2 hover:border-primary hover:text-primary"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title="تغيير كلمة المرور"
                        onClick={() => {
                          setResetTarget(entry);
                          setNewPassword("");
                        }}
                        className="rounded-lg border border-line p-2 text-ink2 hover:border-primary hover:text-primary"
                      >
                        <KeyRound className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        title={entry.is_active ? "تعطيل" : "تفعيل"}
                        disabled={entry.id === user.id}
                        onClick={() => toggleActive(entry)}
                        className="rounded-lg border border-line p-2 text-ink2 hover:border-primary hover:text-primary disabled:opacity-30"
                      >
                        {entry.is_active ? (
                          <UserX className="h-4 w-4" />
                        ) : (
                          <UserCheck className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {users.length === 0 && (
            <p className="p-8 text-center text-sm text-ink3">لا توجد حسابات.</p>
          )}
        </div>
      )}

      <Modal
        open={!!draft}
        onClose={() => !saving && setDraft(null)}
        title={draft?.id ? "تعديل المستخدم" : "إضافة مستخدم جديد"}
      >
        {draft && (
          <form onSubmit={save} className="space-y-4">
            <AdminInput
              label="الاسم"
              required
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            <AdminInput
              label="البريد الإلكتروني"
              type="email"
              required
              mono
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
            />
            {!draft.id && (
              <>
                <AdminInput
                  label="كلمة المرور (12–72 بايت UTF-8)"
                  type="password"
                  required
                  autoComplete="new-password"
                  value={draft.password}
                  onChange={(e) =>
                    setDraft({ ...draft, password: e.target.value })
                  }
                />
              </>
            )}
            <AdminSelect
              label="الدور"
              value={draft.role}
              onChange={(e) => setDraft({ ...draft, role: e.target.value })}
            >
              <option value="admin">مدير عام</option>
              <option value="editor">محرر</option>
            </AdminSelect>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDraft(null)}
                className={btnGhost}
              >
                إلغاء
              </button>
              <button type="submit" disabled={saving} className={btnPrimary}>
                {saving ? "جارٍ الحفظ..." : "حفظ المستخدم"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={!!resetTarget}
        onClose={() => !saving && setResetTarget(null)}
        title={`تغيير كلمة مرور: ${resetTarget?.name || ""}`}
      >
        <form onSubmit={resetPassword} className="space-y-4">
          <AdminInput
            label="كلمة المرور الجديدة (12–72 بايت UTF-8)"
            type="password"
            required
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetTarget(null)}
              className={btnGhost}
            >
              إلغاء
            </button>
            <button type="submit" disabled={saving} className={btnPrimary}>
              {saving ? "جارٍ التحديث..." : "تحديث كلمة المرور"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
