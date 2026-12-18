import { CheckSquare } from "lucide-react";
import { GoogleTasksExplorer } from "@/components/tasks/GoogleTasksExplorer";
import { useTx } from "@/lib/i18n";

export default function TasksPage() {
  const tx = useTx();

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
          <CheckSquare className="size-4" aria-hidden="true" />
          <span>{tx("العزب ارت · Google Tasks", "ALAZAB ART · Google Tasks")}</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {tx("مهام Google وقوائم العمل", "Google Tasks & Deliverables")}
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          {tx(
            "أدِر قوائم المهام المرتبطة بمشاريع العزب ارت، أنشئ مهام بمواعيد استحقاق واضحة، وتابع الإنجاز بموافقة صريحة.",
            "Manage task lists across ALAZAB ART deliverables, track due dates, and confirm updates safely.",
          )}
        </p>
      </header>

      <GoogleTasksExplorer />
    </div>
  );
}
