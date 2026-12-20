# ALAZAB ART — دليل النشر الرسمي الأولي (v1.0.0) والتطوير المستمر

- **الإصدار الأولي (Initial Production Release):** `v1.0.0`
- **مسار المشروع على خادم الشركة:** `/var/www/core/alazab-art/`
- **النطاقات الرسمية:** `https://alazab.art` و `https://www.alazab.art` (مع تحويل تلقائي من `www` إلى النطاق الأساسي `alazab.art`)
- **منفذ التشغيل الداخلي:** `127.0.0.1:4100` (خلف Nginx بـ SSL)

---

## 1. الإعداد لأول مرة على خادم الشركة (`/var/www/core/alazab-art/`)

### أ. متطلبات الخادم
- **Node.js 20 LTS أو 22 LTS** (موصى به Node 22)
- **pnpm 10+** (`corepack enable pnpm` أو `npm i -g pnpm`)
- **Nginx** + **Certbot (Let's Encrypt)**
- **PM2** (`pnpm add -g pm2` أو `npm i -g pm2`) أو **systemd**
- **Git**

### ب. استنساخ المشروع وتجهيز ملف البيئة (`.env`)
```bash
sudo mkdir -p /var/www/core/alazab-art /var/log/alazab-core
sudo chown -R $USER:$USER /var/www/core/alazab-art /var/log/alazab-core

cd /var/www/core/alazab-art
git clone <YOUR_GIT_REPO_URL> .
cp .env.example .env
chmod 600 .env
nano .env
```

املأ القيم الحقيقية في `/var/www/core/alazab-art/.env` (ولا ترفع `.env` أبدًا إلى Git):
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`
- `GEMINI_API_KEY` (أو `AZURE_AI_FOUNDRY_ENDPOINT` و `AZURE_AI_FOUNDRY_API_KEY`) للوكلاء الذكيين وتصنيف المستندات
- `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN` (لإشعارات واتساب التلقائية)
- `DAFTRA_SUBDOMAIN=alazab-co`, `DAFTRA_API_KEY`, `DAFTRA_WEBHOOK_SECRET` (للاتصال المباشر بفواتير دفترة ومطابقة ويب هوك `hooks.alazab.com`)
- `NEXTCLOUD_URL=https://alazab.cloud`, `NEXTCLOUD_USERNAME=admin`, `NEXTCLOUD_PASSWORD`, `NEXTCLOUD_WEBDAV_URL=https://alazab.cloud/remote.php/dav/files/admin/` (لأرشفة وسائط واتساب بدلاً من MinIO)

### ج. البناء والتشغيل الأولي عبر PM2
```bash
cd /var/www/core/alazab-art
corepack enable pnpm
pnpm install --frozen-lockfile
set -a && source .env && set +a
pnpm run build:server

pm2 start /var/www/core/alazab-art/deploy/ecosystem.config.cjs --env production
pm2 save
pm2 startup
sudo cp /var/www/core/alazab-art/deploy/logrotate-alazab-core /etc/logrotate.d/alazab-core
```

*(بديل systemd متوفر في `deploy/alazab-core.service` لمن يفضل إدارة الخدمة عبر `systemctl`)*

### د. تفعيل Nginx وشهادة SSL لنطاقي `alazab.art` و `www.alazab.art`
تأكد أولاً من توجيه سجلات DNS (`A` record لـ `@` و `www` إلى IP خادم الشركة)، ثم نفّذ:
```bash
sudo mkdir -p /var/www/certbot
sudo cp /var/www/core/alazab-art/deploy/nginx/alazab.art.conf /etc/nginx/sites-available/alazab.art
sudo ln -sf /etc/nginx/sites-available/alazab.art /etc/nginx/sites-enabled/alazab.art

# إصدار شهادة SSL للنطاقين معًا
sudo certbot certonly --webroot -w /var/www/certbot -d alazab.art -d www.alazab.art

sudo nginx -t
sudo systemctl reload nginx
```

---

## 2. سير عمل التطوير المستمر والتحديث بدون توقف (Zero-Downtime CI/CD)

لأن التطوير مستمر بشكل دائم على المشروع، يكفي تشغيل أمر واحد على الخادم لنشر أي تحديث جديد بأمان:

```bash
cd /var/www/core/alazab-art
./deploy/deploy.sh main
```

يقوم السكربت تلقائيًا بما يلي:
1. سحب أحدث التغييرات من الفرع المطلوب (`git pull --ff-only`).
2. تثبيت الاعتمادات المحدّثة (`pnpm install --frozen-lockfile`).
3. حفظ نسخة احتياطية من البناء السابق (`.output.prev`) وبناء نسخة الخادم الجديدة (`pnpm run build:server`).
4. إعادة تحميل PM2 بدون انقطاع (`pm2 reload alazab-core --update-env`).
5. فحص تلقائي لمسارات `/api/health` و `/` و `/portfolio` — وفي حال فشل أي فحص، يتم **التراجع التلقائي الفوري** للنسخة السابقة.

وللتراجع اليدوي السريع في أي وقت:
```bash
cd /var/www/core/alazab-art && ./deploy/deploy.sh --rollback
```

---

## 3. فحص ما بعد النشر (Post-Deploy Smoke Test)

1. `curl https://alazab.art/api/health` ← يجب أن يرجع `status: "ok"` و `version: "1.0.0"`.
2. `https://www.alazab.art` ← يتحول تلقائيًا `301` إلى `https://alazab.art`.
3. `https://alazab.art/portfolio` ← معرض الأعمال (4,962 صورة و308 مجسمات 3D) واستوديو 3D يعملان فورًا بدون تسجيل دخول.
4. `https://alazab.art/auth` ← تسجيل الدخول يفتح مساحة العمل الإنتاجية `/files`.
5. تأكد من تطابق `DAFTRA_WEBHOOK_SECRET` بين `/etc/az-webhook/.env` (`https://hooks.alazab.com/webhooks/daftra`) و `/var/www/core/alazab-art/.env` (`https://alazab.art/api/public/daftra-webhook`).
6. إضافة `https://alazab.art/**` و `https://www.alazab.art/**` في إعدادات **Redirect URLs** داخل لوحة Supabase Auth.
