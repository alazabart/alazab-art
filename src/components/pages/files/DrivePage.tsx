import { HardDrive } from "lucide-react";
import { GoogleDriveExplorer } from "@/components/drive/GoogleDriveExplorer";
import { useTx } from "@/lib/i18n";

export default function DrivePage() {
  const tx = useTx();

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
          <HardDrive className="size-4" aria-hidden="true" />
          <span>{tx("العزب ارت · Google Drive", "ALAZAB ART · Google Drive")}</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {tx("ملفات Google Drive السحابية", "Google Drive Workspace Files")}
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          {tx(
            "تصفّح مجلدات مشروعاتك، ارفع التسليمات الهندسية، أو صدّر المستندات من حساب Google Drive الخاص بك بإذنك المباشر.",
            "Browse project folders, upload engineering deliverables, and export files directly from your Google Drive account.",
          )}
        </p>
      </header>

      <GoogleDriveExplorer />
    </div>
  );
}
