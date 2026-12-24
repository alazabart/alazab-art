export type DynamicSuggestionAction =
  | { kind: "prompt"; label: string; prompt: string }
  | { kind: "calculator"; label: string }
  | { kind: "contact"; label: string }
  | { kind: "voice"; label: string };

/**
 * Returns up to 3 contextual follow-up actions based on the latest conversation content,
 * keeping the chat interface clean and responsive to what the user is actually discussing.
 */
export function buildDynamicFollowUps(
  lastText: string,
  lang: "ar" | "en",
): DynamicSuggestionAction[] {
  const lower = lastText.toLowerCase();

  if (/(تشطيب|سعر|تكلف|متر|عرض سعر|finishing|quote|price|cost|budget|estimate)/i.test(lower)) {
    return lang === "ar"
      ? [
          { kind: "calculator", label: "احسب التكلفة الآن" },
          {
            kind: "prompt",
            label: "ما خطوات التنفيذ؟",
            prompt: "ما هي خطوات ومراحل تنفيذ مشروع التشطيب مع شركة العزب؟",
          },
          { kind: "contact", label: "حجز معاينة" },
        ]
      : [
          { kind: "calculator", label: "Open cost estimator" },
          {
            kind: "prompt",
            label: "Execution steps",
            prompt: "What are the execution stages for a finishing project with ALAZAB?",
          },
          { kind: "contact", label: "Book inspection" },
        ];
  }

  if (/(صيان|عطل|كهربا|تكييف|سباك|تسريب|maintenance|repair|urgent|fault|hvac)/i.test(lower)) {
    return lang === "ar"
      ? [
          { kind: "contact", label: "بيانات الاتصال الفوري" },
          {
            kind: "prompt",
            label: "تجهيز بيانات الطلب",
            prompt: "ساعدني في تجهيز بيانات طلب صيانة كامل لإرساله للفريق الفني",
          },
        ]
      : [
          { kind: "contact", label: "Urgent contact info" },
          {
            kind: "prompt",
            label: "Prepare ticket details",
            prompt: "Help me prepare a complete maintenance ticket for the technical team",
          },
        ];
  }

  if (/(فرع|عنوان|معادي|تواصل|هاتف|ايميل|branch|address|contact|phone|email|maadi)/i.test(lower)) {
    return lang === "ar"
      ? [
          {
            kind: "prompt",
            label: "استعراض الخدمات",
            prompt: "ما هي أبرز الخدمات الهندسية والتشطيبات التي تقدمها الشركة؟",
          },
          { kind: "calculator", label: "حاسبة التشطيب" },
        ]
      : [
          {
            kind: "prompt",
            label: "View services",
            prompt: "What are ALAZAB's main engineering and finishing services?",
          },
          { kind: "calculator", label: "Cost estimator" },
        ];
  }

  return lang === "ar"
    ? [
        { kind: "calculator", label: "حاسبة التشطيب" },
        {
          kind: "prompt",
          label: "طلب عرض سعر",
          prompt: "أريد عرض سعر لمشروع تشطيبات",
        },
        { kind: "contact", label: "تواصل مباشر" },
      ]
    : [
        { kind: "calculator", label: "Cost estimator" },
        {
          kind: "prompt",
          label: "Request quote",
          prompt: "I want a finishing quotation for my project",
        },
        { kind: "contact", label: "Direct contact" },
      ];
}
