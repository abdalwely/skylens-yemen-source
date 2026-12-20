import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ExternalLink, Copy } from "lucide-react";
import { adminApi } from "@/shared/lib/api";
import { formatApiError } from "@/features/authentication/context/AuthContext";
import { Badge } from "../AdminUI";
import { Film } from "lucide-react";

const COLL_LABELS = {
  countries: "الدول",
  cities: "المدن",
  portfolio: "الأعمال",
  services: "الخدمات",
  projects: "المشاريع",
  pages: "الصفحات",
  settings: "الإعدادات",
};

export default function MediaPage() {
  const [media, setMedia] = useState(null);

  useEffect(() => {
    adminApi
      .get("/admin/media")
      .then((r) => setMedia(r.data))
      .catch((e) => toast.error(formatApiError(e.response?.data?.detail)));
  }, []);

  const copy = (url) => {
    navigator.clipboard
      ?.writeText(url)
      .then(() => toast.success("تم نسخ الرابط"));
  };

  return (
    <div data-testid="admin-media-page">
      <h1 className="text-2xl font-extrabold text-ink">الصور والوسائط</h1>
      <p className="mt-1 text-sm text-ink3">
        {media?.length ?? "—"} ملف صورة أو فيديو محفوظ في Supabase ومستخدم في
        الموقع.
      </p>

      {!media ? (
        <div className="flex min-h-[300px] items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-line border-t-primary" />
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {media.map((m, i) => (
            <div
              key={i}
              data-testid={`media-item-${i}`}
              className="overflow-hidden rounded-2xl border border-line bg-card"
            >
              <div className="relative flex aspect-[16/10] items-center justify-center overflow-hidden bg-surface">
                {m.kind === "video" ? (
                  <video
                    src={m.url}
                    controls
                    preload="metadata"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <img
                    src={m.url}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                )}
                <div className="absolute end-2 top-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => copy(m.url)}
                    aria-label="copy"
                    data-testid={`media-copy-${i}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-black/50 text-white backdrop-blur transition-colors hover:border-primary"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <a
                    href={m.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="open"
                    data-testid={`media-open-${i}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-black/50 text-white backdrop-blur transition-colors hover:border-primary"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
              <div className="p-4">
                <p
                  className="mb-3 truncate font-mono text-[10px] text-ink3"
                  dir="ltr"
                >
                  {m.url}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {m.used_in.map((u, j) => (
                    <Badge key={j} tone="amber">
                      {COLL_LABELS[u.collection]}: {u.slug}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
