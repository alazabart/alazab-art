import { COMPANY, RULES } from "@/lib/azdocs/company";

export type LegalDocKey = "privacy" | "terms" | "cookies" | "legal";

export interface LegalSection {
  id: string;
  num: string;
  titleAr: string;
  titleEn: string;
  paragraphsAr: string[];
  paragraphsEn: string[];
  bulletsAr?: string[];
  bulletsEn?: string[];
}

export interface LegalDocumentDefinition {
  key: LegalDocKey;
  path: `/${LegalDocKey}`;
  navLabelAr: string;
  navLabelEn: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  effectiveDateAr: string;
  effectiveDateEn: string;
  sections: LegalSection[];
}

export interface CookiePreferences {
  essential: true;
  preferences: boolean;
  shortlist: boolean;
  updatedAt: string;
}

export const COOKIE_PREFERENCES_STORAGE_KEY = "alazab.cookie.preferences.v1";

export const DEFAULT_COOKIE_PREFERENCES: CookiePreferences = {
  essential: true,
  preferences: true,
  shortlist: true,
  updatedAt: "2026-12-16T00:00:00.000Z",
};

export function loadCookiePreferences(): CookiePreferences {
  if (typeof window === "undefined") return DEFAULT_COOKIE_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(COOKIE_PREFERENCES_STORAGE_KEY);
    if (!raw) return DEFAULT_COOKIE_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<CookiePreferences>;
    return {
      essential: true,
      preferences: typeof parsed.preferences === "boolean" ? parsed.preferences : true,
      shortlist: typeof parsed.shortlist === "boolean" ? parsed.shortlist : true,
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : DEFAULT_COOKIE_PREFERENCES.updatedAt,
    };
  } catch {
    return DEFAULT_COOKIE_PREFERENCES;
  }
}

export function saveCookiePreferences(next: CookiePreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(COOKIE_PREFERENCES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota or privacy-mode errors
  }
}

export function resetCookiePreferencesStorage(): CookiePreferences {
  const fresh: CookiePreferences = {
    essential: true,
    preferences: true,
    shortlist: true,
    updatedAt: new Date().toISOString(),
  };
  saveCookiePreferences(fresh);
  return fresh;
}

export const LEGAL_DOCUMENTS: Record<LegalDocKey, LegalDocumentDefinition> = {
  privacy: {
    key: "privacy",
    path: "/privacy",
    navLabelAr: "سياسة الخصوصية",
    navLabelEn: "Privacy Policy",
    titleAr: "سياسة الخصوصية وحماية البيانات — العزب ارت",
    titleEn: "Privacy & Data Protection Policy — ALAZAB ART",
    summaryAr:
      "توضح هذه السياسة كيف تجمع منصة العزب ارت (ALAZAB ART) البيانات الشخصية والهندسية وتعالجها وتحميها في البوابة العامة، ومعرض الأعمال 3D، ومساحة العمل الإنتاجية، وبوابة التوقيع الإلكتروني AZ-SIGN.",
    summaryEn:
      "This policy explains how ALAZAB ART collects, processes, and safeguards personal and project data across our public portal, 3D portfolio showcase, authenticated workspace, and AZ-SIGN e-signature system.",
    effectiveDateAr: "16 ديسمبر 2026",
    effectiveDateEn: "December 16, 2026",
    sections: [
      {
        id: "controller",
        num: "01",
        titleAr: "هوية جهة التحكم في البيانات",
        titleEn: "Data Controller Identity",
        paragraphsAr: [
          `تُدار منصة ${COMPANY.brandAr} (${COMPANY.brandEn}) عبر النطاق الرسمي ${COMPANY.domain} بواسطة ${COMPANY.legalEntityAr} (الرقم الضريبي: ${COMPANY.taxNumber})، والكائن مقرها في ${COMPANY.address}.`,
          `لأي استفسارات أو طلبات متعلقة بحماية البيانات والخصوصية، يمكن التواصل مباشرة عبر البريد الرسمي ${COMPANY.email} أو الهاتف ${COMPANY.phone}.`,
        ],
        paragraphsEn: [
          `${COMPANY.brandEn} (${COMPANY.brandAr}) is operated on ${COMPANY.domain} by ${COMPANY.legalEntityEn} (Tax Registration No. ${COMPANY.taxNumber}), headquartered at ${COMPANY.address}.`,
          `For any privacy or data protection inquiries, reach our compliance desk at ${COMPANY.email} or ${COMPANY.phone}.`,
        ],
      },
      {
        id: "data-collected",
        num: "02",
        titleAr: "البيانات التي نجمعها ونطاق استخدامها",
        titleEn: "Data We Collect & Scope of Processing",
        paragraphsAr: [
          "نقتصر في جمع البيانات على الحد الأدنى الضروري لتشغيل خدماتنا الهندسية والتعاقدية والرقمية بأمان:",
        ],
        paragraphsEn: [
          "We collect only the minimum data strictly required to deliver our engineering, contracting, and digital services reliably:",
        ],
        bulletsAr: [
          "طلبات عروض الأسعار والاستفسارات: الاسم، رقم الهاتف أو البريد الإلكتروني، نوع الخدمة المطلوبة، وملاحظات المشروع أو الأكواد المختارة من المعرض.",
          "حسابات مساحة العمل: الاسم الكامل، البريد الإلكتروني، الصفة التعاقدية (موظف، مدير مشروع، عميل)، وأدوار الوصول المحددة للمشروعات.",
          "المستندات والتوقيع الإلكتروني (AZ-SIGN): المخططات المعمارية وملفات PDF، صور التوقيعات والأختام المعتمدة، طوابع الوقت، وعنوان IP لأغراض التوثيق والتحقق عبر SHA-256.",
          "مراسلات واتساب للأعمال وتكامل دفترة: سجلات الإشعارات، الفواتير، وعروض الأسعار المرتبطة بتنفيذ العقود والأعمال الهندسية.",
        ],
        bulletsEn: [
          "Quote Inquiries: Full name, email address or phone number, requested contracting scope, project brief, and selected portfolio codes.",
          "Workspace Accounts: Full name, email address, role (staff, project manager, or client), and assigned project access permissions.",
          "Documents & AZ-SIGN E-Signatures: Uploaded PDFs and engineering drawings, signature/stamp captures, timestamps, and IP metadata for SHA-256 audit verification.",
          "WhatsApp Business & Daftra Records: Operational notification logs, quotations, and invoices strictly linked to contract execution.",
        ],
      },
      {
        id: "legal-basis",
        num: "03",
        titleAr: "الأساس القانوني وأغراض المعالجة",
        titleEn: "Legal Basis & Purpose of Processing",
        paragraphsAr: [
          "تتم معالجة البيانات استنادًا إلى تنفيذ التزامات تعاقدية أو إجراءات سابقة للتعاقد بناءً على طلب العميل، أو للامتثال للمتطلبات الضريبية والقانونية، أو لمصلحة مشروعة في حماية أمن المنصة ومنع الوصول غير المصرح به.",
          "لا تبيع العزب ارت بيانات العملاء أو الزوار لأي أطراف ثالثة، ولا تستخدم المخططات الهندسية الخاصة بالمشاريع في أي أغراض تسويقية دون موافقة صريحة.",
        ],
        paragraphsEn: [
          "Personal data is processed to fulfill contractual obligations or pre-contractual estimate requests, comply with statutory tax and commercial laws, and safeguard platform security.",
          "ALAZAB ART never sells client or visitor data to third parties and never uses private client drawings for marketing without explicit consent.",
        ],
      },
      {
        id: "retention-security",
        num: "04",
        titleAr: "الأمن السيبراني ومدة الاحتفاظ بالبيانات",
        titleEn: "Security Safeguards & Data Retention",
        paragraphsAr: [
          "تُحفظ الملفات الهندسية والمستندات الموقّعة داخل حاويات تخزين خاصة محمية بسياسات التحكم في الوصول (RBAC)، وتُفتح الروابط الخارجية عبر عناوين موقّعة مؤقتة ومحدودة المدة، كما يُوثق كل إصدار بسجل مراجعة غير قابل للتعديل.",
          "نحتفظ ببيانات طلبات عروض الأسعار وسجلات المراسلات للمدة اللازمة لإتمام المتابعة أو وفق مدد التقادم القانونية والضريبية المعمول بها، وتُحفظ ملفات العقود الموقّعة لأغراض الإثبات والتحقق عبر بوابة التحقق العامة.",
        ],
        paragraphsEn: [
          "Engineering files and signed documents are stored in private access-controlled buckets enforced by database row-level security, exposed externally only via short-lived signed URLs, with immutable revision audit trails.",
          "Quote requests are retained for project estimation follow-up and statutory accounting periods, while finalized AZ-SIGN contracts remain verifiable via SHA-256 integrity records.",
        ],
      },
      {
        id: "user-rights",
        num: "05",
        titleAr: "حقوق أصحاب البيانات والتواصل",
        titleEn: "Your Data Rights & How to Exercise Them",
        paragraphsAr: [
          `يحق لك طلب الاطلاع على بياناتك الشخصية المسجلة لدى العزب ارت، أو طلب تصحيحها، أو تقييد معالجتها، أو حذفها متى انتفت الحاجة التعاقدية أو القانونية للاحتفاظ بها، وذلك عبر مراسلتنا على ${COMPANY.email}.`,
        ],
        paragraphsEn: [
          `You may request access to, correction of, restriction of, or erasure of your personal data held by ALAZAB ART—subject to statutory retention requirements—by contacting ${COMPANY.email}.`,
        ],
      },
    ],
  },
  terms: {
    key: "terms",
    path: "/terms",
    navLabelAr: "الشروط والأحكام",
    navLabelEn: "Terms & Conditions",
    titleAr: "الشروط والأحكام — العزب ارت",
    titleEn: "Terms & Conditions of Service — ALAZAB ART",
    summaryAr:
      "تحكم هذه الشروط والأحكام استخدام الموقع العام، ومعرض الأعمال والنماذج ثلاثية الأبعاد، وطلبات التسعير، ومساحة العمل الرقمية، وخدمة التوقيع الإلكتروني المعتمدة من العزب ارت (ALAZAB ART).",
    summaryEn:
      "These Terms & Conditions govern access to ALAZAB ART's public portal, interactive 3D portfolio, quote requests, authenticated project workspace, and AZ-SIGN electronic signature service.",
    effectiveDateAr: "16 ديسمبر 2026",
    effectiveDateEn: "December 16, 2026",
    sections: [
      {
        id: "acceptance",
        num: "01",
        titleAr: "نطاق التطبيق والقبول",
        titleEn: "Scope & Acceptance of Terms",
        paragraphsAr: [
          `باستخدامك لمنصة ${COMPANY.brandAr} (${COMPANY.brandEn}) عبر ${COMPANY.domain} أو أي من بواباتها الفرعية (بما في ذلك معرض الأعمال، التوقيع الإلكتروني، أو بوابة التحقق)، فإنك تقر بموافقتك الكاملة على هذه الشروط والأحكام وعلى سياسة الخصوصية وسياسة ملفات الارتباط.`,
        ],
        paragraphsEn: [
          `By accessing or using ${COMPANY.brandEn} (${COMPANY.brandAr}) at ${COMPANY.domain} or any of its modules—including the 3D portfolio, e-signature portal, or verification gateway—you agree to these Terms & Conditions, our Privacy Policy, and our Cookies Policy.`,
        ],
      },
      {
        id: "quotes-commercial",
        num: "02",
        titleAr: "عروض الأسعار والأعمال التعاقدية والتوريدات",
        titleEn: "Quotations, Contracting & Commercial Rules",
        paragraphsAr: [
          "المعلومات والصور والمجسمات المعروضة في الصفحة الرئيسية ومعرض الأعمال 3D تمثل نماذج استرشادية لسابقة الأعمال والقدرات الهندسية. ولا يُعد إرسال «طلب عرض سعر» أو اختيار أكواد من المعرض عقدًا ملزمًا إلا بعد المعاينة الفنية وإصدار عرض سعر رسمي مختوم أو توقيع عقد التنفيذ.",
          "فيما يخص التوريدات والإنارة والأصناف المباعة عبر الفواتير الرسمية، تسري الضوابط التجارية المعتمدة لدى الشركة:",
        ],
        paragraphsEn: [
          "Images, project previews, and 3D models on the homepage and portfolio are illustrative of our engineering capabilities. Submitting a quote inquiry or shortlisting codes does not create a binding contract until a formal engineering inspection and signed contract or official quotation is issued.",
          "For commercial supplies and lighting fixtures covered by official invoices, the company's standard commercial rules apply:",
        ],
        bulletsAr: [
          "يتم السداد نقدًا أو عبر التحويل البنكي الرسمي لحسابات الشركة المعتمدة.",
          "لا يجوز استرداد أو استبدال البضائع بعد مرور 14 يومًا من تاريخ الشراء.",
          "يُقبل الإرجاع في حال وجود عيب تصنيع وفق الفحص الفني المعتمد.",
          "يشترط تقديم أصل الفاتورة الرسمية لإتمام أي عملية استرجاع أو استبدال.",
        ],
        bulletsEn: [RULES[0], RULES[1], RULES[2], RULES[3]],
      },
      {
        id: "e-signature",
        num: "03",
        titleAr: "حجية التوقيع الإلكتروني (AZ-SIGN) والتحقق",
        titleEn: "AZ-SIGN Electronic Signatures & Verification",
        paragraphsAr: [
          "تتيح بوابة AZ-SIGN توقيع واعتماد المستندات الهندسية والتعاقدية إلكترونيًا عبر روابط مشفّرة مخصصة للمستلمين. وبإتمام التوقيع وإقرار الموافقة الإلكترونية، يُختم الملف النهائي برمز تحقق فريد وبصمة رقمية SHA-256 غير قابلة للتغيير.",
          "يتحمل الموقّع مسؤولية دقة البيانات المدخلة والحفاظ على سرية رابط التوقيع المرسل إليه. ويمكن لأي طرف ذي صلة التحقق الفوري من مطابقة النسخة المطبوعة أو الرقمية عبر بوابة /verify.",
        ],
        paragraphsEn: [
          "AZ-SIGN enables authenticated electronic signing and approvals via cryptographic recipient links. Upon signer consent and completion, finalized PDFs are sealed with a verification code and an immutable SHA-256 fingerprint.",
          "Signers are responsible for safeguarding their unique signing link and ensuring accurate signatory authority. Any stakeholder can verify final documents publicly via /verify.",
        ],
      },
      {
        id: "workspace-conduct",
        num: "04",
        titleAr: "حسابات مساحة العمل والاستخدام المقبول",
        titleEn: "Workspace Accounts & Acceptable Use",
        paragraphsAr: [
          "يُحظر مشاركة بيانات الدخول لحسابات الموظفين أو العملاء، أو محاولة الوصول إلى ملفات مشاريع غير مصرح بها، أو إرسال طلبات آلية مفرطة، أو رفع ملفات ضارة أو مخالفة للقانون عبر نماذج المنصة.",
          "تحتفظ العزب ارت بالحق في تعليق أو إلغاء أي حساب أو رابط مشاركة فور رصد أي استخدام يخالف هذه الضوابط.",
        ],
        paragraphsEn: [
          "Users must not share account credentials, attempt unauthorized access to restricted project folders, send automated abuse traffic, or upload malicious content.",
          "ALAZAB ART reserves the right to suspend accounts or revoke share links immediately upon detecting violations.",
        ],
      },
      {
        id: "governing-law",
        num: "05",
        titleAr: "حدود المسؤولية والقانون الواجب التطبيق",
        titleEn: "Limitation of Liability & Governing Law",
        paragraphsAr: [
          "تسعى العزب ارت لضمان استمرارية المنصة ودقة البيانات الفنية، ولا تتحمل المسؤولية عن الأعطال الخارجة عن إرادتها مثل انقطاع الشبكات أو الخدمات السحابية الخارجية.",
          "تخضع هذه الشروط وتُفسر وفق قوانين جمهورية مصر العربية، وتختص محاكم القاهرة بنظر أي نزاع ينشأ عنها.",
        ],
        paragraphsEn: [
          "While ALAZAB ART strives for continuous availability, we are not liable for disruptions caused by external network failures or force majeure events.",
          "These Terms are governed by the laws of the Arab Republic of Egypt, with exclusive jurisdiction vested in the competent courts of Cairo.",
        ],
      },
    ],
  },
  cookies: {
    key: "cookies",
    path: "/cookies",
    navLabelAr: "سياسة الكوكيز",
    navLabelEn: "Cookies Policy",
    titleAr: "سياسة ملفات الارتباط (الكوكيز) والتخزين المحلي — العزب ارت",
    titleEn: "Cookies & Local Storage Policy — ALAZAB ART",
    summaryAr:
      "تشرح هذه الصفحة بشفافية كاملة ملفات تعريف الارتباط ومفاتيح التخزين المحلي التي تعتمدها منصة العزب ارت (ALAZAB ART)، مع إمكانية التحكم الفوري في التفضيلات الاختيارية أدناه.",
    summaryEn:
      "This page transparently lists every cookie and browser local-storage key used by ALAZAB ART, alongside real interactive controls to manage your optional storage preferences below.",
    effectiveDateAr: "16 ديسمبر 2026",
    effectiveDateEn: "December 16, 2026",
    sections: [
      {
        id: "what-are-cookies",
        num: "01",
        titleAr: "ما هي ملفات الارتباط والتخزين المحلي؟",
        titleEn: "What Are Cookies & Browser Local Storage?",
        paragraphsAr: [
          "ملفات الارتباط (Cookies) والتخزين المحلي في المتصفح (localStorage) هي بيانات نصية صغيرة يُحتفظ بها على جهازك لضمان استقرار تسجيل الدخول وتذكّر تفضيلات اللغة والمظهر دون الحاجة لإعادة ضبطها في كل زيارة.",
        ],
        paragraphsEn: [
          "Cookies and browser local storage are small data entries saved on your device to keep authenticated sessions secure and preserve language, theme, and workspace UI choices between visits.",
        ],
      },
      {
        id: "categories-used",
        num: "02",
        titleAr: "الفئات المستخدمة داخل منصة العزب ارت",
        titleEn: "Categories Used on ALAZAB ART",
        paragraphsAr: [
          "تلتزم العزب ارت بعدم استخدام أي ملفات تتبع إعلاني أو بيع بيانات التصفح لشبكات الإعلان. تقتصر التقنيات المستخدمة على الفئات التالية:",
        ],
        paragraphsEn: [
          "ALAZAB ART uses zero third-party advertising trackers. Storage is strictly limited to the operational categories below:",
        ],
        bulletsAr: [
          "ملفات ضرورية وأمنية (مفعّلة دائمًا): جلسات المصادقة الآمنة لتسجيل الدخول وحماية صلاحيات الوصول في مساحة العمل وبوابة التوقيع.",
          "تفضيلات الواجهة والتجربة: حفظ اختيار اللغة العربية/الإنجليزية (alazab-cloud-lang)، الوضع النهاري/الليلي، وحالة القائمة الجانبية في مساحة العمل.",
          "قائمة الاختيارات ودليل البوابة: حفظ اختياراتك المؤقتة من صور ومجسمات المعرض (alazab.portfolio.shortlist) وتعديلات دليل الخدمات في المتصفح.",
        ],
        bulletsEn: [
          "Strictly Necessary & Security (Always Active): Authentication session tokens and security verification guards for Workspace and AZ-SIGN.",
          "Interface Preferences: Stores your Arabic/English language selection (alazab-cloud-lang), light/dark theme mode, and sidebar collapse preference.",
          "Portfolio Shortlist & Local Directory: Retains items you manually save to your quote shortlist and local service directory customizations.",
        ],
      },
      {
        id: "control-cookies",
        num: "03",
        titleAr: "التحكم في التفضيلات ومسح البيانات",
        titleEn: "Managing Preferences & Browser Controls",
        paragraphsAr: [
          "يمكنك تعديل تفضيلات التخزين الاختيارية مباشرة من لوحة التحكم التفاعلية في هذه الصفحة، أو مسح بيانات المتصفح في أي وقت من إعدادات الخصوصية في متصفحك. قد يؤدي تعطيل التخزين الضروري إلى عدم عمل تسجيل الدخول إلى مساحة العمل.",
        ],
        paragraphsEn: [
          "You can adjust optional storage preferences using the interactive panel on this page, or clear browser site data at any time from your browser settings. Disabling essential session storage may prevent Workspace sign-in.",
        ],
      },
    ],
  },
  legal: {
    key: "legal",
    path: "/legal",
    navLabelAr: "الإشعار القانوني",
    navLabelEn: "Legal Notice",
    titleAr: "الإشعار القانوني والملكية الفكرية والامتثال — العزب ارت",
    titleEn: "Legal Notice, Intellectual Property & Compliance — ALAZAB ART",
    summaryAr:
      "البيانات الاعتبارية والضريبية الرسمية لمنصة العزب ارت (ALAZAB ART)، وضوابط حقوق الملكية الفكرية، وسياسة الاستخدام المقبول والأمان الرقمي للمخططات والنماذج ثلاثية الأبعاد.",
    summaryEn:
      "Official corporate and tax disclosures for ALAZAB ART, intellectual property notices covering 3D assets and CAD drawings, and platform compliance standards.",
    effectiveDateAr: "16 ديسمبر 2026",
    effectiveDateEn: "December 16, 2026",
    sections: [
      {
        id: "corporate-disclosure",
        num: "01",
        titleAr: "الإفصاح المؤسسي والبيانات الرسمية",
        titleEn: "Corporate & Statutory Disclosure",
        paragraphsAr: [
          `العلامة والمنصة: ${COMPANY.brandAr} (${COMPANY.brandEn}) · النطاق الرسمي: ${COMPANY.domain}`,
          `الكيان القانوني المشغّل: ${COMPANY.legalEntityAr} · الرقم الضريبي: ${COMPANY.taxNumber} · العنوان: ${COMPANY.address}`,
          `قنوات التواصل الرسمية المعتمدة: ${COMPANY.email} · ${COMPANY.phone}`,
        ],
        paragraphsEn: [
          `Brand & Platform: ${COMPANY.brandEn} (${COMPANY.brandAr}) · Official Domain: ${COMPANY.domain}`,
          `Operating Entity: ${COMPANY.legalEntityEn} · Tax Registration No.: ${COMPANY.taxNumber} · Address: ${COMPANY.address}`,
          `Official Contact Channels: ${COMPANY.email} · ${COMPANY.phone}`,
        ],
      },
      {
        id: "intellectual-property",
        num: "02",
        titleAr: "حقوق الملكية الفكرية والعلامات التجارية",
        titleEn: "Intellectual Property & Trademarks",
        paragraphsAr: [
          "جميع العلامات التجارية وشعارات العزب ارت (ALAZAB ART) وAZ-SIGN، بالإضافة إلى التصميمات المعمارية، والصور الفوتوغرافية، والمجسمات ثلاثية الأبعاد (.glb / CAD / IFC)، وقوالب المستندات مملوكة لشركة العزب أو مرخصة لها حصريًا.",
          "يُحظر نسخ أو إعادة توزيع أو استغلال أي صور مشاريع أو مجسمات أو مستندات من المنصة لأغراض تجارية أو منافسة دون إذن كتابي مسبق من الإدارة.",
        ],
        paragraphsEn: [
          "All ALAZAB ART and AZ-SIGN trademarks, logos, architectural designs, photography, 3D models (.glb / CAD / IFC), and document templates are the exclusive property of Alazab Engineering & Contracting or its licensors.",
          "Reproducing, scraping, or commercially redistributing portfolio photography, 3D assets, or engineering templates without prior written authorization is strictly prohibited.",
        ],
      },
      {
        id: "ai-and-integrations",
        num: "03",
        titleAr: "الذكاء الاصطناعي والتكاملات الخارجية",
        titleEn: "AI Assistants & External Integrations",
        paragraphsAr: [
          "المساعدات الذكية المتاحة في المنصة (البوت الذكي وأداة تصنيف المستندات) مصممة لدعم الكوادر الهندسية والعملاء في صياغة الاستفسارات وتنظيم الملفات، ولا تغني مخرجاتها عن المراجعة الهندسية والقانونية المعتمدة قبل التنفيذ الميداني أو التعاقد.",
          "ترتبط مساحة العمل بواجهات رسمية معتمدة مثل نظام دفترة للفواتير وواجهة واتساب للأعمال وفق صلاحيات الموظفين المصرّح لهم فقط.",
        ],
        paragraphsEn: [
          "Built-in AI assistants (the ALAZAB AI Bot and document classification helpers) support drafting and organization workflows; their outputs do not replace certified engineering, quantity surveying, or legal sign-off.",
          "Workspace integrations with Daftra ERP and Meta WhatsApp Cloud API operate strictly under staff role authorization and server-side security controls.",
        ],
      },
      {
        id: "reporting",
        num: "04",
        titleAr: "الإبلاغ عن المخالفات أو الثغرات الأمنية",
        titleEn: "Reporting Abuse or Security Issues",
        paragraphsAr: [
          `في حال الاشتباه في إساءة استخدام رابط مشاركة أو توقيع إلكتروني، أو الرغبة في الإبلاغ عن انتهاك لحقوق الملكية أو ملاحظة أمنية، يرجى التواصل الفوري عبر ${COMPANY.email} مع تضمين رقم المرجع أو الرابط المعني.`,
        ],
        paragraphsEn: [
          `To report suspected misuse of a share/signing link, intellectual property infringement, or a security concern, email ${COMPANY.email} with the relevant document reference or URL.`,
        ],
      },
    ],
  },
};

export const LEGAL_DOC_ORDER: LegalDocKey[] = ["privacy", "terms", "cookies", "legal"];
