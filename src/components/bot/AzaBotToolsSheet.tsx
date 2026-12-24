import {
  AudioLines,
  Calculator,
  FileSpreadsheet,
  MapPin,
  MessageCircle,
  Mic,
  Paperclip,
  Phone,
  Search,
  Wrench,
  X,
} from "lucide-react";
import { COMPANY } from "@/lib/azdocs/company";
import { useTx } from "@/lib/i18n";

const WHATSAPP_URL = `https://wa.me/${COMPANY.phone.replace(/\D/g, "")}`;
const PHONE_TEL_URL = `tel:${COMPANY.phone}`;

export interface AzaBotToolsSheetProps {
  sending: boolean;
  onClose: () => void;
  onAttachFile: () => void;
  onStartDictation: () => void;
  onOpenVoiceMode: () => void;
  onOpenCalculator: () => void;
  onQuickPrompt: (prompt: string) => void;
  onShowContact: () => void;
}

export function AzaBotToolsSheet({
  sending,
  onClose,
  onAttachFile,
  onStartDictation,
  onOpenVoiceMode,
  onOpenCalculator,
  onQuickPrompt,
  onShowContact,
}: AzaBotToolsSheetProps) {
  const tx = useTx();

  const serviceActions = [
    {
      id: "quote",
      label: tx("عرض سعر", "Quote"),
      icon: FileSpreadsheet,
      onClick: () =>
        onQuickPrompt(
          tx(
            "أريد طلب عرض سعر لمشروع تشطيبات، ما البيانات المطلوبة؟",
            "I want to request a finishing quotation. What details do you need?",
          ),
        ),
    },
    {
      id: "calc",
      label: tx("حاسبة التشطيب", "Estimator"),
      icon: Calculator,
      onClick: onOpenCalculator,
    },
    {
      id: "maintenance",
      label: tx("طلب صيانة", "Maintenance"),
      icon: Wrench,
      onClick: () =>
        onQuickPrompt(
          tx("أريد تقديم طلب صيانة جديدة", "I want to submit a new maintenance request"),
        ),
    },
    {
      id: "track",
      label: tx("متابعة طلب", "Track Order"),
      icon: Search,
      onClick: () =>
        onQuickPrompt(
          tx(
            "أريد متابعة حالة طلب أو مشروع قائم لدى العزب",
            "I want to track an existing ALAZAB project or order",
          ),
        ),
    },
  ];

  return (
    <div
      role="dialog"
      aria-label={tx("أدوات وخدمات عزبوت", "AzaBot tools and services")}
      className="absolute inset-x-3 bottom-[4.75rem] z-20 rounded-2xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#121838] shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-150"
    >
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-slate-100 dark:border-white/10">
        <span className="text-xs font-bold text-[#060A52] dark:text-white">
          {tx("الأدوات والخدمات السريعة", "Tools & Quick Services")}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={tx("إغلاق القائمة", "Close menu")}
          className="size-6 rounded-full grid place-items-center text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-slate-700 dark:hover:text-white transition-colors"
        >
          <X className="size-3.5" />
        </button>
      </div>

      <div className="p-3 space-y-3">
        {/* Services Grid */}
        <div className="grid grid-cols-2 gap-2">
          {serviceActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                disabled={sending && item.id !== "calc"}
                onClick={item.onClick}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 dark:border-white/10 bg-[#FAF9F5] dark:bg-[#19214A] px-3 py-2.5 text-start text-xs font-medium text-[#060A52] dark:text-slate-100 hover:border-[#FFB900] hover:bg-[#FFF9E6] dark:hover:bg-[#FFB900]/12 transition-colors disabled:opacity-50"
              >
                <span className="size-7 rounded-lg bg-[#FFB900]/15 text-[#D99B00] dark:text-[#FFB900] grid place-items-center shrink-0">
                  <Icon className="size-4" />
                </span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Input & Media Row */}
        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-white/10">
          <button
            type="button"
            onClick={onAttachFile}
            className="flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
          >
            <Paperclip className="size-4 text-[#060A52] dark:text-[#FFB900]" />
            <span className="whitespace-nowrap">{tx("إرفاق ملف", "Attach")}</span>
          </button>

          <button
            type="button"
            onClick={onStartDictation}
            className="flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
          >
            <Mic className="size-4 text-[#060A52] dark:text-[#FFB900]" />
            <span className="whitespace-nowrap">{tx("إملاء صوتي", "Dictate")}</span>
          </button>

          <button
            type="button"
            onClick={onOpenVoiceMode}
            className="flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
          >
            <AudioLines className="size-4 text-[#060A52] dark:text-[#FFB900]" />
            <span className="whitespace-nowrap">{tx("محادثة صوتية", "Voice Chat")}</span>
          </button>
        </div>

        {/* Direct Contact Strip */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-white/10">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="flex-1 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors"
          >
            <MessageCircle className="size-3.5" />
            WhatsApp
          </a>
          <a
            href={PHONE_TEL_URL}
            onClick={onClose}
            className="flex-1 h-8 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-100 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-slate-200 dark:hover:bg-white/15 transition-colors"
          >
            <Phone className="size-3.5" />
            {tx("اتصال", "Call")}
          </a>
          <button
            type="button"
            onClick={onShowContact}
            className="flex-1 h-8 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-100 text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-slate-200 dark:hover:bg-white/15 transition-colors"
          >
            <MapPin className="size-3.5" />
            {tx("الفروع", "Branches")}
          </button>
        </div>
      </div>
    </div>
  );
}
