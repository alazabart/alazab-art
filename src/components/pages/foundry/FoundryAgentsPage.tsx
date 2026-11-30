import { useTx } from "@/lib/i18n";
import { PageHeader } from "@/components/files/ui";
import { FoundryChatStudio } from "@/components/foundry/FoundryChatStudio";

export interface FoundryAgentsPageProps {
  initialAgentId?: string | undefined;
}

export function FoundryAgentsPage({ initialAgentId }: FoundryAgentsPageProps) {
  const tx = useTx();

  return (
    <div className="space-y-6">
      <PageHeader
        title={tx("دردشة وكلاء فوندري — ALAZAB ART", "Foundry Multi-Agent Chat — ALAZAB ART")}
        subtitle={tx(
          "واجهة محادثة متعددة الوكلاء متصلة بمنصة Azure AI Foundry مع إعداد زر بوت بسيط للتضمين والتشغيل الفوري",
          "Multi-agent workspace connected to Azure AI Foundry with a built-in Simple Bot Button launcher",
        )}
      />
      <FoundryChatStudio initialAgentId={initialAgentId} />
    </div>
  );
}

export default FoundryAgentsPage;
