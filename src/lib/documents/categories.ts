export type DocumentCategoryId =
  | "project_management"
  | "engineering_design"
  | "correspondence"
  | "submittals"
  | "procurement"
  | "execution"
  | "quality"
  | "financial"
  | "contracts"
  | "hse"
  | "handover"
  | "maintenance";

export interface DocumentCategory {
  id: DocumentCategoryId;
  code: string;
  ar: string;
  en: string;
  descriptionAr: string;
  descriptionEn: string;
  galleryDocType: string;
  defaultDiscipline: string;
  sampleDocsAr: string[];
  sampleDocsEn: string[];
}

export const DOCUMENT_CATEGORIES: DocumentCategory[] = [
  {
    id: "project_management",
    code: "PM",
    ar: "إدارة المشروعات",
    en: "Project Management",
    descriptionAr: "خطة المشروع، نطاق الأعمال، البرنامج الزمني، ومحاضر استلام الموقع",
    descriptionEn: "Project plan, scope of work, master schedule, and site handover minutes",
    galleryDocType: "document",
    defaultDiscipline: "general",
    sampleDocsAr: ["خطة المشروع", "نطاق الأعمال", "البرنامج الزمني", "محضر استلام الموقع"],
    sampleDocsEn: ["Project Plan", "Scope of Work", "Master Schedule", "Site Handover Minutes"],
  },
  {
    id: "engineering_design",
    code: "ENG",
    ar: "التصميم الهندسي",
    en: "Engineering Design",
    descriptionAr: "المخططات، الرسومات التنفيذية، الحسابات الهندسية، والمواصفات الفنية",
    descriptionEn:
      "Drawings, shop drawings, engineering calculations, and technical specifications",
    galleryDocType: "shop_drawing",
    defaultDiscipline: "architectural",
    sampleDocsAr: ["المخططات", "الرسومات التنفيذية", "الحسابات الهندسية", "المواصفات الفنية"],
    sampleDocsEn: ["Drawings", "Shop Drawings", "Engineering Calculations", "Technical Specs"],
  },
  {
    id: "correspondence",
    code: "COR",
    ar: "المراسلات",
    en: "Correspondence",
    descriptionAr: "محاضر الاجتماعات، الاستفسارات الفنية، الخطابات، وتعليمات الموقع",
    descriptionEn: "Meeting minutes, RFIs, official letters, and site instructions",
    galleryDocType: "document",
    defaultDiscipline: "general",
    sampleDocsAr: ["محاضر الاجتماعات", "الاستفسارات الفنية", "الخطابات", "تعليمات الموقع"],
    sampleDocsEn: ["Meeting Minutes", "Technical RFIs", "Official Letters", "Site Instructions"],
  },
  {
    id: "submittals",
    code: "SUB",
    ar: "الاعتمادات",
    en: "Approvals & Submittals",
    descriptionAr: "اعتماد التصميمات، المواد، العينات، الألوان، والرسومات التنفيذية",
    descriptionEn: "Design approvals, material submittals, samples, finishes, and shop drawings",
    galleryDocType: "product",
    defaultDiscipline: "interior",
    sampleDocsAr: [
      "اعتماد التصميمات",
      "اعتماد المواد",
      "اعتماد العينات",
      "الألوان والرسومات التنفيذية",
    ],
    sampleDocsEn: [
      "Design Approval",
      "Material Submittal",
      "Sample Board",
      "Finishes & Shop Drawings",
    ],
  },
  {
    id: "procurement",
    code: "PRC",
    ar: "المشتريات",
    en: "Procurement",
    descriptionAr: "طلبات الشراء، عروض الأسعار، أوامر الشراء والتوريد، واستلام المواد",
    descriptionEn:
      "Purchase requisitions, supplier quotes, purchase orders, and material receiving",
    galleryDocType: "document",
    defaultDiscipline: "general",
    sampleDocsAr: ["طلبات الشراء", "عروض الأسعار", "أوامر الشراء والتوريد", "استلام المواد"],
    sampleDocsEn: ["Purchase Requisitions", "Quotations", "Purchase Orders", "Material Receiving"],
  },
  {
    id: "execution",
    code: "EXE",
    ar: "التنفيذ",
    en: "Execution & Site",
    descriptionAr: "التقارير اليومية والأسبوعية، تقارير الإنجاز، والتقارير المصورة",
    descriptionEn: "Daily and weekly site reports, progress reports, and photo logs",
    galleryDocType: "site_photo",
    defaultDiscipline: "architectural",
    sampleDocsAr: ["التقرير اليومي", "التقرير الأسبوعي", "تقارير الإنجاز", "التقارير المصورة"],
    sampleDocsEn: ["Daily Site Report", "Weekly Report", "Progress Report", "Photo Report"],
  },
  {
    id: "quality",
    code: "QAQ",
    ar: "الجودة",
    en: "Quality Control",
    descriptionAr: "طلبات استلام الأعمال، تقارير الفحص، عدم المطابقة، والإجراءات التصحيحية",
    descriptionEn:
      "Work inspection requests, QA reports, non-conformance reports, and corrective actions",
    galleryDocType: "construction_doc",
    defaultDiscipline: "structural",
    sampleDocsAr: ["طلبات استلام الأعمال", "تقارير الفحص", "عدم المطابقة", "الإجراءات التصحيحية"],
    sampleDocsEn: ["Work Inspection Request", "Inspection Report", "NCR", "Corrective Action"],
  },
  {
    id: "financial",
    code: "FIN",
    ar: "المالية",
    en: "Financial",
    descriptionAr: "عروض الأسعار، جداول الكميات، المستخلصات، أوامر التغيير، والمصروفات",
    descriptionEn: "Quotations, BOQs, payment certificates, variation orders, and expense logs",
    galleryDocType: "construction_doc",
    defaultDiscipline: "general",
    sampleDocsAr: ["عروض الأسعار", "جداول الكميات", "المستخلصات", "أوامر التغيير", "المصروفات"],
    sampleDocsEn: ["Quotations", "BOQ", "Payment Certificates", "Variation Orders", "Expenses"],
  },
  {
    id: "contracts",
    code: "CNT",
    ar: "التعاقدات",
    en: "Contracts",
    descriptionAr: "العقود، أوامر الإسناد، أوامر بدء الأعمال، والمطالبات",
    descriptionEn: "Contracts, letters of award, notice to proceed, and contractual claims",
    galleryDocType: "construction_doc",
    defaultDiscipline: "general",
    sampleDocsAr: ["العقود", "أوامر الإسناد", "أوامر بدء الأعمال", "المطالبات"],
    sampleDocsEn: ["Contracts", "Letter of Award", "Notice to Proceed", "Claims"],
  },
  {
    id: "hse",
    code: "HSE",
    ar: "الأمن والسلامة",
    en: "Health & Safety (HSE)",
    descriptionAr: "تصاريح العمل، تقييم المخاطر، وتقارير الحوادث والتفتيش",
    descriptionEn: "Permits to work, risk assessments, incident logs, and safety inspections",
    galleryDocType: "document",
    defaultDiscipline: "general",
    sampleDocsAr: ["تصاريح العمل", "تقييم المخاطر", "تقارير الحوادث", "تفتيش السلامة"],
    sampleDocsEn: ["Permit to Work", "Risk Assessment", "Incident Report", "Safety Inspection"],
  },
  {
    id: "handover",
    code: "HND",
    ar: "التسليم",
    en: "Handover & Closeout",
    descriptionAr: "الاستلام الابتدائي والنهائي، قوائم الملاحظات، وشهادات إتمام الأعمال",
    descriptionEn: "Preliminary and final handover, snag lists, and completion certificates",
    galleryDocType: "construction_doc",
    defaultDiscipline: "architectural",
    sampleDocsAr: [
      "الاستلام الابتدائي",
      "الاستلام النهائي",
      "قوائم الملاحظات",
      "شهادات إتمام الأعمال",
    ],
    sampleDocsEn: ["Preliminary Handover", "Final Handover", "Snag List", "Completion Certificate"],
  },
  {
    id: "maintenance",
    code: "MNT",
    ar: "الصيانة",
    en: "Maintenance & Warranty",
    descriptionAr: "طلبات الصيانة، أوامر الشغل، تقارير الأعطال، وشهادات الضمان",
    descriptionEn: "Maintenance requests, work orders, fault reports, and warranty certificates",
    galleryDocType: "document",
    defaultDiscipline: "mep",
    sampleDocsAr: ["طلبات الصيانة", "أوامر الشغل", "تقارير الأعطال", "شهادات الضمان"],
    sampleDocsEn: ["Maintenance Request", "Work Order", "Fault Report", "Warranty Certificate"],
  },
];

export function getCategoryById(id: string | null | undefined): DocumentCategory | undefined {
  return DOCUMENT_CATEGORIES.find((c) => c.id === id);
}
