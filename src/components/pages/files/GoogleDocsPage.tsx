import { FileText } from "lucide-react";
import { GoogleDocsExplorer } from "@/components/docs/GoogleDocsExplorer";
import { useTx } from "@/lib/i18n";

export default function GoogleDocsPage() {
  const tx = useTx();

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
          <FileText className="size-4" aria-hidden="true" />
          <span>{tx("العزب ارت · Google Docs", "ALAZAB ART · Google Docs")}</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {tx("مستندات Google Docs المتزامنة", "Google Docs Cloud Library")}
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          {tx(
            "تصفح مستندات Google Docs، أنشئ مستندات جديدة، وراجع النصوص أو أضف فقرات بتأكيد صريح قبل أي تعديل.",
            "Browse, create, preview, and update Google Docs documents directly inside your ALAZAB ART workspace.",
          )}
        </p>
      </header>

      <GoogleDocsExplorer />
    </div>
  );
}
