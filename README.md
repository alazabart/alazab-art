<div dir="rtl">

# ALAZAB ART — المنصة الرقمية الموحدة لشركة العزب للمقاولات

> **النطاق الرسمي:** [https://alazab.art](https://alazab.art) · [https://www.alazab.art](https://www.alazab.art)  
> **الإصدار الحالي:** `v1.0.0` (إصدار الإنتاج الأولي — تطوير مستمر)  
> **مسار النشر على خادم الشركة:** `/var/www/core/alazab-art/`

منصة رقمية متكاملة تجمع بين **واجهة عامة احترافية للعملاء** (معرض الأعمال والنماذج ثلاثية الأبعاد، دليل المنصات، وبوابة التحقق من المستندات) و**مساحة عمل إنتاجية محمية** لفريق شركة العزب والعملاء لإدارة المشروعات، المستندات الهندسية والمالية، التوقيع الإلكتروني `AZ-SIGN`، إشعارات واتساب، فواتير دفترة، ووكلاء الذكاء الاصطناعي.

---

## البنية والمسارات الرئيسية

### 1. المسار الأول — الواجهة العامة (متاحة للجميع دون تسجيل دخول)
| المسار | الوصف |
|---|---|
| `/` | البوابة الرسمية لشركة العزب للمقاولات، الخدمات، المشاريع المختارة، ودليل المنصات السريع |
| `/portfolio` | **معرض الأعمال واستوديو 3D:** استعراض 2,609 صورة مصنّفة في 10 مجموعات + 156 مجسم `GLB` تفاعلي 360° + قائمة اختيارات وطلب عرض سعر مباشر عبر واتساب |
| `/verify` و `/verify/:code` | بوابة التحقق العام من أصالة المستندات الموقّعة إلكترونيًا عبر رمز التحقق أو بصمة `SHA-256` |
| `/storage` | بوابة مساحات التخزين السحابي |
| `/settings` | تخصيص دليل الخدمات وإعدادات الإطلاق |
| `/share/:token` | روابط المشاركة المؤقتة المحمية بالخادم |
| `/sign/:token` | واجهة توقيع العملاء الخارجية (`AZ-SIGN`) |
| `/api/health` | نقطة فحص جاهزية الخادم والتكاملات (بدون كشف أي مفاتيح سرية) |

### 2. المسار الثاني — مساحة العمل الإنتاجية (بعد المصادقة عبر `/auth`)
| المسار | الوصف |
|---|---|
| `/files` | لوحة القيادة، إدارة المشروعات، ومعرض الملفات والمخططات بإصدارات غير قابلة للتعديل |
| `/files/docs` | مركز المستندات الهندسية والمالية (25 قالبًا و12 تصنيفًا بهوية العزب الرسمية) |
| `/files/sign` | نظام التوقيع الإلكتروني `AZ-SIGN` مع الأختام الرسمية (`APPROVED` / `REJECTION`) ورمز `QR` |
| `/files/approvals` | دورة الاعتمادات وسجل التدقيق |
| `/files/whatsapp` | صندوق محادثات واتساب وإشعارات **WhatsApp Cloud API** التلقائية |
| `/files/agents` | البوت الذكي والمساعدون (Gemini / مزوّد خارجي) وتصنيف المستندات |
| `/azdocs` | مزامنة فواتير وعروض أسعار **دفترة (Daftra)** والويب هوك الفوري |

---

## التقنيات المستخدمة

- **الإطار والواجهة:** React 19 · TypeScript · TanStack Start & Router · TanStack Query · Tailwind CSS v4 · Radix UI
- **العرض ثلاثي الأبعاد والهندسي:** Three.js (`GLTFLoader`, `OrbitControls`, `RoomEnvironment`) · `pdf-lib` · `pdfjs-dist` · `qrcode`
- **البيانات والمصادقة والتكاملات:** Supabase (Auth, Postgres, Storage) · WhatsApp Cloud API · Daftra Sync · Google Workspace · Gemini AI
- **التشغيل والبناء:** Vite 8 · Nitro (`node-server`) · PM2 / systemd · Nginx + Let's Encrypt SSL
- **الاختبارات وجودة الكود:** Vitest · Testing Library · ESLint · Prettier

---

## التشغيل المحلي للتطوير

### المتطلبات
- **Node.js 20+** (موصى به Node 22 LTS)
- **pnpm 10+** (`corepack enable pnpm`)

### خطوات التشغيل
```bash
git clone <REPOSITORY_URL>
cd core
cp .env.example .env
pnpm install
pnpm dev
```

### أوامر مفيدة أثناء التطوير
```bash
pnpm typecheck      # فحص TypeScript الصارم
pnpm lint           # فحص جودة الكود بـ ESLint
pnpm test           # تشغيل جميع الاختبارات الآلية (Vitest)
pnpm release:check  # فحص شامل (TypeScript + Lint + Tests + Build)
pnpm build:server   # بناء نسخة خادم Node.js للإنتاج (.output/server/index.mjs)
```

---

## متغيرات البيئة (`.env`)

تُضبط المتغيرات على الخادم داخل `/var/www/core/alazab-art/.env` استنادًا إلى `.env.example` (ولا تُرفع القيم الحقيقية أبدًا إلى Git):

| المجموعة | المتغيرات |
|---|---|
| **Supabase** | `SUPABASE_PROJECT_ID`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_PROJECT_ID`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| **الذكاء الاصطناعي** | `GEMINI_API_KEY`, `AZURE_AI_FOUNDRY_ENDPOINT`, `AZURE_AI_FOUNDRY_API_KEY`, `AZURE_AI_FOUNDRY_API_VERSION` |
| **واتساب (Meta Cloud API)** | `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN` |
| **دفترة (Daftra Direct API2)** | `DAFTRA_SUBDOMAIN=alazab-co`, `DAFTRA_API_KEY`, `DAFTRA_WEBHOOK_SECRET` |

---

## النشر والتطوير المستمر على خادم الشركة (`/var/www/core/alazab-art/`)

يحتوي مجلد `deploy/` على كافة ملفات التشغيل والإنتاج الجاهزة للنطاقين `alazab.art` و `www.alazab.art`:

- `deploy/ecosystem.config.cjs` — إعداد تشغيل **PM2 Cluster** من `/var/www/core/alazab-art/`
- `deploy/alazab-core.service` — ملف خدمة **systemd** كبديل لـ PM2
- `deploy/nginx/alazab.art.conf` — إعداد **Nginx** مع SSL وتحويل `www` إلى `https://alazab.art`
- `deploy/deploy.sh` — سكربت النشر المستمر بدون توقف مع فحص `/api/health` والتراجع التلقائي

### تحديث الإنتاج بأمر واحد
```bash
cd /var/www/core/alazab-art
./deploy/deploy.sh main
```

### التراجع الفوري للنسخة السابقة
```bash
cd /var/www/core/alazab-art
./deploy/deploy.sh --rollback
```

> للتفاصيل الكاملة حول إعداد الخادم لأول مرة (Nginx + SSL + PM2 + Supabase Redirects)، راجع الدليل الكامل في [`docs/production-release-v1.md`](docs/production-release-v1.md).

---

## هيكل المشروع

```text
├── deploy/                 # ملفات النشر على خادم الشركة (PM2, Nginx, systemd, deploy.sh)
├── docs/                   # الوثائق التقنية ودليل النشر v1.0.0
├── public/                 # الأصول الثابتة، الشعارات، الأختام، robots.txt، sitemap.xml
├── src/
│   ├── assets/             # بيانات معرض Cloudinary والصور المدمجة
│   ├── components/         # مكونات الصفحات، استوديو 3D، التوقيع، واتساب، ومساحة العمل
│   ├── integrations/       # عميل ووسائط مصادقة Supabase
│   ├── lib/                # محركات الكتالوج، التوقيع، المستندات، الإشعارات، والذكاء الاصطناعي
│   ├── routes/             # مسارات TanStack Router العامة والمحمية ونقاط API
│   └── test/               # الاختبارات الآلية (Vitest)
├── .env.example            # قالب متغيرات البيئة المطلوبة
└── package.json            # الاعتمادات وأوامر البناء والتشغيل
```

---

## الحقوق

© 2025–2026 **شركة العزب للمقاولات — ALAZAB ART**. جميع الحقوق محفوظة.

</div>
