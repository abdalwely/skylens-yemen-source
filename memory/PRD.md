# Skylens-Yemen — PRD

## Original Problem Statement
بناء موقع احترافي متكامل لشركة Skylens-Yemen للتصوير الجوي والأعمال البصرية: موقع سينمائي ثنائي اللغة (عربي RTL افتراضي + إنجليزي LTR)، بحركات مستوحاة من حركة الكاميرا والدرون، بيانات تجريبية جاهزة في قاعدة البيانات قابلة للإدارة والتمييز (is_demo)، ولوحة تحكم إدارية شاملة. طلب المستخدم البناء على مرحلتين: (1) الموقع العام أولاً، (2) لوحة التحكم بعد موافقته.

## User Decisions (confirmed via ask_human)
- المظهر: داكن سينمائي (obsidian + amber/cyan) — مؤكد من المستخدم.
- قاعدة البيانات: MongoDB + FastAPI المدمجة بدلاً من PostgreSQL/Supabase — مؤكد من المستخدم.
- الصور: صور حقيقية مجانية من Unsplash/Pexels — مؤكد. طلب إضافي: "اعمل صور قادر اغيرها من قاعده البيانات" → كل الصور مخزنة كروابط URL في حقول (hero_image, cover_image, gallery) في MongoDB، قابلة للتغيير من لوحة التحكم لاحقاً.
- المرحلة الأولى فقط (النقاط 1-10): الموقع العام. لوحة التحكم (النقاط 11-13) لاحقاً بعد إشعار المستخدم.

## Architecture (implemented 2026-10-21)
- Backend: FastAPI (/app/backend/server.py) + MongoDB (MONGO_URL). Collection: countries, cities, portfolio_items, services, projects, page_contents, site_settings, seed_meta.
- Seeding: مرة واحدة فقط عبر seed_meta {key: demo_seed_v1} — لا تعيد المحذوف عند إعادة التشغيل. جميع السجلات التجريبية is_demo=true, published=true.
- Public API (prefix /api): settings, stats, countries(+detail مع cities+works), cities(+detail), portfolio (فلاتر country/city/type/search/featured/limit + تفاصيل مع related), services, projects, pages/{slug}, health.
- Models: BaseDocument + PyObjectId (coerce ObjectId→str) — لا تسريب _id.
- Frontend: React (CRA+craco) + Tailwind + framer-motion + lenis (smooth scroll) + react-router 7.
- i18n: LanguageContext (AR default RTL / EN LTR)، تبديل يحفظ في localStorage، محتوى DB بحقول مزدوجة _ar/_en.
- Settings: الألوان تُطبق كمتغيرات CSS (--c-*) من DB → tailwind colors mapped إلى vars.
- Animation settings من DB: enabled/level(low/med/high)/parallax/page_transitions + احترام prefers-reduced-motion (MotionConfig reducedMotion="user" + lenis يتوقف).

## Pages (12)
/ (Hero سينمائي مع فتح فتحة العدسة + تكبير بطيء + Telemetry حية، مقدمة، Marquee، أعمال مميزة Bento، قسم انحدار الكاميرا Sticky 220vh، المواقع، الخدمات، المشاريع، CTA)، /portfolio (فلاتر نوع/دولة/مدينة + بحث + AnimatePresence)، /portfolio/:slug (غطاء سينمائي + بيانات المهمة + معرض + أعمال ذات صلة)، /locations، /locations/country/:slug، /cities، /cities/:slug، /services، /projects، /about، /contact (روابط خارجية فقط)، 404 (رادار "الإشارة مفقودة").

## Demo Data (is_demo=true)
3 دول (اليمن أساسية + الإمارات وتركيا تجريبيتان)، 10 مدن (صنعاء، عدن، تعز، المكلا، إب، شبام، سقوطرى، مأرب، دبي، إسطنبول)، 17 عملاً جوياً بمحتوى عربي/إنجليزي احترافي، 6 خدمات، 4 مشاريع، صفحتا محتوى، إعدادات موقع كاملة (ألوان + أنيميشن + تواصل تجريبي).

## Phase 1 Verification (done)
- curl على كل النقاط عبر الرابط الخارجي: health/settings/stats/countries/cities/portfolio(+فلاتر)/detail/services/projects/pages — كلها تعيد بيانات صحيحة.
- Screenshots: الرئيسية (1440 + 390)، قائمة الجوال، /portfolio + فلتر طبيعة (17→6)، تفاصيل العمل، /services، /contact، صفحة دولة اليمن، 404، الوضع الإنجليزي LTR. بدون أخطاء console حرجة.

## Phase 2 — Admin Dashboard (implemented 2026-10-22)
- JWT auth (httpOnly cookies, bcrypt, brute-force lockout 5/15min). Admin: admin@2morro.com (seeded once if missing, no reconcile). Change password inside panel.
- Admin at /admin (RTL, guarded): Dashboard stats, generic CRUD manager (countries/cities/portfolio/services/projects/pages) with bilingual forms, image URL fields with live preview, publish/hide/delete.
- Settings tabs: site identity (brand/hero), 12 colors with live preview + reset, animation (enabled/level/parallax/transitions/hero/cursor/reduced-motion — applied live to public site), default language, contact channels + socials editor, admin account.
- Demo Content Manager (/admin/demo): 40 demo items, search + filters (collection/country/status), bulk select hide/show/delete, hide-all, show-hidden, cleanup-all (typed «حذف» confirmation), restore defaults. Bulk delete restricted to is_demo docs.
- Media manager (/admin/media): 30 images with usage map, copy/open.
- Content updates: city socotra renamed to «جزيرة دم الاخوين»; spelling normalized «سقوطرى»→«سقطرى» in DB + seed file.
- Verified: curl auth chain (401/lockout/login/me), CRUD draft→publish→delete visibility flow, hide-all → public stats 0 → show-all restores, settings roundtrip, full UI flows via screenshots.
- Full source ZIP served at /skylens-yemen-source.zip (rebuilt on request).

## Backlog (remaining from original doc)
- P1: Image upload to object storage (currently URL-based management, per user request صور قابلة للتغيير من القاعدة).
- P1: Production deployment on a live domain.
- P2: Multi-admin roles, activity log, forgot-password email flow.

## Phase 3 (2026-10-25): Backups + Brand + Stability
- Database backup system at /admin/backups: create (JSON dump of ALL collections incl. settings+admins), list, download, restore (typed «استعادة» confirmation, full replace), delete. Files in /app/backups.
- File upload: POST /api/admin/upload (image validation, 8MB max) → /app/frontend/public/uploads → served instantly (static server falls back build→public). Every image field in admin now has an upload button; logo upload in Settings → الموقع.
- New brand mark: SVG planet (light blue #7EC8E3) + white camera, as favicon + default logo everywhere; wordmark "SKYLENS·YEMEN" (light-blue second part). settings.logo_image overrides with user's uploaded logo.
- Copyright line in footer editable from settings (copyright_ar/en), default "© 2026 سكاي لينس - اليمن. جميع الحقوق محفوظة."
- 502 root cause fixed permanently: resilient static server (server.static.js) — instant boot, auto-rebuild if build/ wiped by pod restart, branded auto-refresh warmup page instead of 502. Settings PUT now deep-merges nested objects (colors/animations/contact).

## Notes
- لا اعتماد على مفاتيح خارجية في المرحلة 1. لا توجد حسابات/كلمات مرور بعد (اللوحة قادمة في المرحلة 2).
- الإحصائيات في الرئيسية تأتي حية من /api/stats (17 عمل / 3 دول / 10 مدن).
