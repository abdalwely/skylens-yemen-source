import { createContext, useContext, useEffect, useMemo, useState } from "react";

const translations = {
  ar: {
    "nav.home": "الرئيسية", "nav.portfolio": "أعمالنا", "nav.locations": "المواقع",
    "nav.cities": "المدن", "nav.services": "الخدمات", "nav.projects": "المشاريع",
    "nav.about": "من نحن", "nav.contact": "تواصل", "nav.menu": "القائمة", "nav.close": "إغلاق",
    "hero.badge": "أستوديو تصوير جوي — اليمن",
    "hero.scroll": "مرر لبدء الرحلة", "hero.cta1": "استكشف الأعمال", "hero.cta2": "اطلب تصوير جوي",
    "hero.rec": "جاري التسجيل", "hero.sat": "قمر في المدار", "hero.alt": "الارتفاع",
    "intro.eyebrow": "من نحن", "intro.more": "اقرأ قصتنا",
    "stats.works": "عمل جوي", "stats.countries": "دولة", "stats.cities": "مدينة",
    "featured.eyebrow": "الأعمال المميزة", "featured.title": "لقطات تستحق البقاء",
    "featured.desc": "مختارات من مهام الطيران التي تصنع هوية سكاي لينس — كل لقطة قصة كاملة.",
    "common.view_all": "عرض الكل", "common.view": "عرض العمل", "common.explore": "استكشف",
    "common.details": "التفاصيل", "common.back": "رجوع", "common.back_portfolio": "كل الأعمال",
    "common.demo": "تجريبي", "common.loading": "جارٍ التحميل...", "common.error": "تعذر تحميل المحتوى",
    "common.results": "نتيجة", "common.retry": "أعد المحاولة",
    "descent.eyebrow": "انحدار الكاميرا", "descent.title": "من الطلوع الواسع إلى التفصيل القريب",
    "descent.body": "هكذا نحكي كل موقع: نظرة فضائية واسعة تتحول تدريجياً إلى قوس حجري، ونافذة، وخط ظل واحد على الصخر.",
    "locations.eyebrow": "خريطة التغطية", "locations.title": "دول ومدن من علوّ",
    "locations.desc": "اليمن أرضنا الأساسية — والدول الأخرى نماذج تجريبية لعرض قدرة الموقع على التوسع.",
    "locations.cities": "مدن", "locations.works": "عمل",
    "services.eyebrow": "ماذا نقدم", "services.title": "خدمات إنتاج جوي متكاملة",
    "services.desc": "من الإعلان السينمائي إلى المسح العمراني — أسطول واحة طيران واحدة.",
    "projects.eyebrow": "مشاريع مختارة", "projects.title": "قصص أكبر من لقطة",
    "projects.desc": "مشاريع طويلة بُنيت على مهام طيران متكررة وتقديم بمعايير البث العالمية.",
    "cta.title": "جهّز مشروعك القادم معنا", "cta.body": "أخبرنا بالموقع والفكرة، ونتكفل بالتخطيط والتصوير حتى التسليم النهائي.",
    "cta.button": "ابدأ التواصل",
    "portfolio.title": "معرض الأعمال", "portfolio.desc": "استكشف الأعمال والمشاريع البصرية في معرض واحد، وابحث وصفِّ النتائج حسب الموقع والنوع.",
    "portfolio.search": "ابحث عن عمل...",
    "filter.all": "الكل", "filter.type.all": "الكل", "filter.country": "الدولة", "filter.city": "المدينة", "filter.type": "النوع",
    "filter.type.aerial": "تصوير جوي", "filter.type.heritage": "تراث", "filter.type.nature": "طبيعة",
    "filter.type.urban": "عمران", "filter.type.fpv": "FPV", "filter.type.cinematic": "سينمائي",
    "filter.empty": "لا نتائج مطابقة — جرب تعديل الفلاتر.",
    "detail.specs": "بيانات المهمة", "detail.drone": "الطائرة", "detail.lens": "العدسة",
    "detail.alt": "الارتفاع (م)", "detail.fps": "الإطارات/ث",
    "detail.related": "أعمال ذات صلة", "detail.gallery": "من كواليس المهمة", "detail.type": "نوع المحتوى",
    "media.all": "الكل", "media.images": "الصور", "media.videos": "الفيديوهات",
    "media.openOriginal": "مشاهدة المنشور الأصلي", "media.unavailable": "تعذر عرض المنشور داخل الموقع. يمكنك فتحه من المنصة الأصلية.",
    "media.videoUnsupported": "متصفحك لا يدعم تشغيل هذا الفيديو.", "media.imageUnavailable": "تعذر تحميل الصورة.",
    "projects.back": "كل المشاريع",
    "country.works": "أعمال هذه الدولة", "country.cities": "مدن هذه الدولة",
    "city.works": "أعمال هذه المدينة",
    "cities.title": "المدن", "cities.desc": "كل مدينة أفق مختلف — تصفح حسب المدينة واستعرض أعمالها الجوية.",
    "countries.title": "الدول",
    "services.page_title": "الخدمات", "services.page_desc": "ستة تخصصات إنتاج جوي — كل خدمة تبدأ بجلسة تخطيط وتنتهي بماستر جاهز للبث.",
    "projects.page_title": "المشاريع", "projects.page_desc": "حملات وأفلام ومسوح — مشاريع حقيقية بُنيت على سلاسل مهام طيران.",
    "about.title": "من نحن", "about.desc": "فريق يمني يصوّر وطنه من السماء — طيارون ومصورون ومونتيرون بمعايير عالمية.",
    "about.values": "مبادئ عملنا",
    "contact.title": "تواصل معنا", "contact.desc": "يسعدنا التواصل معك. اختر الوسيلة المناسبة وابدأ محادثتك معنا مباشرة.",
    "contact.email": "البريد الإلكتروني", "contact.whatsapp": "واتساب",
    "contact.whatsapp_cta": "تواصل معنا عبر واتساب", "contact.whatsapp_unavailable": "لم يتم إعداد رابط واتساب بعد.",
    "contact.direct_title": "تواصل مباشر", "contact.direct_heading": "لديك فكرة أو مشروع؟ دعنا نتحدث عنه.",
    "contact.direct_desc": "اضغط على الزر لفتح محادثة مباشرة عبر واتساب. لن تحتاج إلى تعبئة نموذج أو إنشاء حساب.",
    "contact.location_label": "موقعنا", "contact.location_value": "صنعاء، اليمن",
    "contact.socials": "تابعنا على منصات التواصل", "contact.socials_eyebrow": "ابقَ على اطلاع", "contact.socials_desc": "تابع أحدث أعمالنا ومشاريعنا ولقطاتنا الجوية عبر حساباتنا الرسمية.",
    "notfound.code": "404", "notfound.title": "الإشارة مفقودة", "notfound.body": "خرجت هذه الصفحة عن نطاق الطيران. عد إلى القاعدة الرئيسية وأعد المحاولة.",
    "notfound.button": "العودة إلى القاعدة",
    "footer.rights": "جميع الحقوق محفوظة", "footer.quick": "روابط سريعة", "footer.services": "الخدمات",
    "footer.contact": "التواصل",
    "footer.demo_note": "المحتوى الحالي تجريبي للعرض.",
    "a11y.lang": "تبديل اللغة",
  },
  en: {
    "nav.home": "Home", "nav.portfolio": "Our Work", "nav.locations": "Locations",
    "nav.cities": "Cities", "nav.services": "Services", "nav.projects": "Projects",
    "nav.about": "About", "nav.contact": "Contact", "nav.menu": "Menu", "nav.close": "Close",
    "hero.badge": "Aerial Photography Studio — Yemen",
    "hero.scroll": "Scroll to start the journey", "hero.cta1": "Explore the Reel", "hero.cta2": "Book an Aerial Shoot",
    "hero.rec": "REC", "hero.sat": "Sats locked", "hero.alt": "Altitude",
    "intro.eyebrow": "Who we are", "intro.more": "Read our story",
    "stats.works": "Aerial works", "stats.countries": "Countries", "stats.cities": "Cities",
    "featured.eyebrow": "Featured Works", "featured.title": "Frames Worth Keeping",
    "featured.desc": "A selection of missions that define Skylens — every frame is a full story.",
    "common.view_all": "View all", "common.view": "View work", "common.explore": "Explore",
    "common.details": "Details", "common.back": "Back", "common.back_portfolio": "All works",
    "common.demo": "Demo", "common.loading": "Loading...", "common.error": "Could not load content",
    "common.results": "results", "common.retry": "Retry",
    "descent.eyebrow": "Camera Descent", "descent.title": "From wide orbit to close detail",
    "descent.body": "This is how we tell every location: a wide satellite gaze that slowly resolves into a stone arch, a window, one shadow line on rock.",
    "locations.eyebrow": "Coverage Map", "locations.title": "Countries & Cities From Above",
    "locations.desc": "Yemen is our home ground — other countries are demo samples showing how the site scales.",
    "locations.cities": "cities", "locations.works": "works",
    "services.eyebrow": "What we do", "services.title": "Full-Spectrum Aerial Production",
    "services.desc": "From cinema advertising to urban surveying — one fleet, one flight discipline.",
    "projects.eyebrow": "Selected Projects", "projects.title": "Stories Bigger Than One Frame",
    "projects.desc": "Long-form work built on repeated flight missions and delivered to broadcast standards.",
    "cta.title": "Prepare Your Next Project With Us", "cta.body": "Tell us the location and the idea — we handle planning, flying, and final delivery.",
    "cta.button": "Start Contact",
    "portfolio.title": "Portfolio", "portfolio.desc": "Explore our visual work and projects in one gallery, searchable and filterable by location and type.",
    "portfolio.search": "Search works...",
    "filter.all": "All", "filter.type.all": "All", "filter.country": "Country", "filter.city": "City", "filter.type": "Type",
    "filter.type.aerial": "Aerial", "filter.type.heritage": "Heritage", "filter.type.nature": "Nature",
    "filter.type.urban": "Urban", "filter.type.fpv": "FPV", "filter.type.cinematic": "Cinematic",
    "filter.empty": "No matching results — try adjusting the filters.",
    "detail.specs": "Mission Data", "detail.drone": "Aircraft", "detail.lens": "Lens",
    "detail.alt": "Altitude (m)", "detail.fps": "FPS",
    "detail.related": "Related Works", "detail.gallery": "Behind the Mission", "detail.type": "Content Type",
    "media.all": "All", "media.images": "Images", "media.videos": "Videos",
    "media.openOriginal": "View original post", "media.unavailable": "This post could not be displayed here. Open it on the original platform.",
    "media.videoUnsupported": "Your browser does not support this video.", "media.imageUnavailable": "The image could not be loaded.",
    "projects.back": "All projects",
    "country.works": "Works in this country", "country.cities": "Cities in this country",
    "city.works": "Works in this city",
    "cities.title": "Cities", "cities.desc": "Every city owns a different skyline — browse by city and see its aerial works.",
    "countries.title": "Countries",
    "services.page_title": "Services", "services.page_desc": "Six aerial production disciplines — each starts with a planning session and ends with a broadcast-ready master.",
    "projects.page_title": "Projects", "projects.page_desc": "Campaigns, films and surveys — real projects built on chains of flight missions.",
    "about.title": "About Us", "about.desc": "A Yemeni team filming its homeland from the sky — pilots, photographers and editors to world standards.",
    "about.values": "How We Work",
    "contact.title": "Contact Us", "contact.desc": "We would love to hear from you. Choose a channel and start a conversation with us.",
    "contact.email": "Email", "contact.whatsapp": "WhatsApp",
    "contact.whatsapp_cta": "Chat with us on WhatsApp", "contact.whatsapp_unavailable": "A WhatsApp link has not been configured yet.",
    "contact.direct_title": "Direct Contact", "contact.direct_heading": "Have an idea or a project? Let’s talk.",
    "contact.direct_desc": "Tap the button to open a direct WhatsApp conversation. No form or account is needed.",
    "contact.location_label": "Our Location", "contact.location_value": "Sana’a, Yemen",
    "contact.socials": "Follow Us on Social Media", "contact.socials_eyebrow": "Stay Connected", "contact.socials_desc": "Follow our official accounts for our latest work, projects, and aerial footage.",
    "notfound.code": "404", "notfound.title": "Signal Lost", "notfound.body": "This page flew out of range. Return to base and try again.",
    "notfound.button": "Return to Base",
    "footer.rights": "All rights reserved", "footer.quick": "Quick Links", "footer.services": "Services",
    "footer.contact": "Contact",
    "footer.demo_note": "Current content is demo for display.",
    "a11y.lang": "Switch language",
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try {
      const saved = typeof window !== "undefined" ? window.localStorage.getItem("skylens-lang") : null;
      return saved === "en" || saved === "ar" ? saved : "ar";
    } catch (_) {
      return "ar";
    }
  });
  const [hasPreference, setHasPreference] = useState(() => {
    try {
      const saved = typeof window !== "undefined" ? window.localStorage.getItem("skylens-lang") : null;
      return saved === "en" || saved === "ar";
    } catch (_) {
      return false;
    }
  });

  useEffect(() => {
    if (hasPreference) return undefined;
    let active = true;
    const base = (process.env.REACT_APP_BACKEND_URL || "").replace(/\/+$/, "");
    fetch(`${base}/api/settings`, { headers: { Accept: "application/json" } })
      .then((response) => response.ok ? response.json() : null)
      .then((settings) => {
        if (active && ["ar", "en"].includes(settings?.default_lang)) setLang(settings.default_lang);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [hasPreference]);

  useEffect(() => {
    if (hasPreference) {
      try { window.localStorage.setItem("skylens-lang", lang); } catch (_) {}
    }
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang, hasPreference]);

  const value = useMemo(() => ({
    lang,
    isRTL: lang === "ar",
    toggle: () => {
      setHasPreference(true);
      setLang((current) => (current === "ar" ? "en" : "ar"));
    },
    t: (key) => translations[lang]?.[key] ?? translations.en?.[key] ?? key,
    pick: (field) => {
      if (!field) return "";
      if (typeof field === "string") return field;
      return field[lang] ?? field.en ?? field.ar ?? "";
    },
    L: (ar, en) => (lang === "ar" ? (ar ?? "") : (en ?? "")),
  }), [lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLang() {
  return useContext(LanguageContext);
}

export default LanguageContext;
