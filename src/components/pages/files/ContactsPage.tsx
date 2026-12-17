import { Users } from "lucide-react";
import { GoogleContactsExplorer } from "@/components/contacts/GoogleContactsExplorer";
import { useTx } from "@/lib/i18n";

export default function ContactsPage() {
  const tx = useTx();

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
          <Users className="size-4" aria-hidden="true" />
          <span>{tx("العزب ارت · Google Contacts", "ALAZAB ART · Google Contacts")}</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {tx("جهات اتصال Google ودليل العمل", "Google Contacts & Workspace Directory")}
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          {tx(
            "تصفّح جهات اتصال العملاء والمقاولين، ابحث بالاسم أو الهاتف، أضف جهات جديدة، أو تواصل عبر البريد وواتساب مباشرة.",
            "Browse client and contractor contacts, search by name or phone, add new cards, or reach out via email and WhatsApp.",
          )}
        </p>
      </header>

      <GoogleContactsExplorer />
    </div>
  );
}
