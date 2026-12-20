import { IMAGE_FALLBACK, handleImageFallback } from "@/shared/lib/imageFallback";
import PageSeo from "@/components/PageSeo";
import ImageLightboxButton from "@/components/ImageLightboxButton";
import { Link, useParams } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useLang } from "@/app/providers/LanguageContext";
import { useFetch } from "@/shared/lib/api";
import PageTransition from "@/components/PageTransition";
import { Reveal } from "@/components/Reveal";
import { HudFrame, Loader } from "@/components/HUD";
import MediaGallery from "@/features/media/components/MediaGallery";

export default function ProjectDetail() {
  return (
    <PageTransition testid="project-detail-page">
      <Inner />
    </PageTransition>
  );
}

function Inner() {
  const { slug } = useParams();
  const { t, L, lang } = useLang();
  const { data: project, loading, error } = useFetch(`/projects/${slug}`);

  const seoTitle = project ? `${L(project.title_ar, project.title_en)} | Skylens-Yemen` : "المشاريع | Skylens-Yemen";
  const seoDescription = project ? L(project.desc_ar, project.desc_en) : "اكتشف مشاريع سكاي لينس اليمن.";
  const pageSeo = <PageSeo title={seoTitle} description={seoDescription} image={project?.cover_image} lang={lang} />;

  if (loading) return <Loader />;
  if (error || !project)
    return (
      <section className="flex min-h-[70vh] flex-col items-center justify-center gap-5 px-6 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.3em] text-rec">
          404 · Project Not Found
        </p>
        <Link to="/portfolio" className="btn-ghost">
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />{" "}
          {t("projects.back")}
        </Link>
      </section>
    );

  return (
    <>
      {pageSeo}
      <section className="relative min-h-[420px] h-[58vh] overflow-hidden">
        <img
          src={project.cover_image || IMAGE_FALLBACK}
          alt={L(project.title_ar, project.title_en)}
          onError={handleImageFallback}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-void via-black/25 to-black/60" />
        <HudFrame />
        <ImageLightboxButton
          src={project.cover_image || IMAGE_FALLBACK}
          alt={L(
            project.name_ar || project.title_ar,
            project.name_en || project.title_en,
          )}
        />
        <div className="absolute inset-x-0 bottom-0 z-10 p-6 md:p-12">
          <div className="mx-auto max-w-7xl">
            <Link
              to="/portfolio"
              className="mb-6 inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-white/75 hover:text-primary"
            >
              <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />{" "}
              {t("projects.back")}
            </Link>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
              {L(project.category_ar, project.category_en)}
              {project.year ? ` · ${project.year}` : ""}
            </p>
            <h1 className="mt-3 max-w-3xl text-3xl font-black leading-tight text-white sm:text-5xl">
              {L(project.title_ar, project.title_en)}
            </h1>
            {(project.city_name_ar || project.country_name_ar) && (
              <p className="mt-3 text-sm text-white/70">
                {[
                  L(project.city_name_ar, project.city_name_en),
                  L(project.country_name_ar, project.country_name_en),
                ]
                  .filter(Boolean)
                  .join(" — ")}
              </p>
            )}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-5 py-16 md:px-10">
        <div className="max-w-4xl">
          <Reveal y={18}>
            <p className="text-lg leading-relaxed text-ink md:text-xl">
              {L(project.desc_ar, project.desc_en)}
            </p>
          </Reveal>
        </div>
        <MediaGallery
          media={project.media}
          images={project.gallery}
          videos={project.videos}
          title={L(project.title_ar, project.title_en)}
          resource="projects"
          slug={slug}
        />
      </section>
    </>
  );
}
