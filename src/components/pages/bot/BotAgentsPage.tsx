import { useTx } from "@/lib/i18n";
import { PageHeader } from "@/components/files/ui";
import { BotChatStudio } from "@/components/bot/BotChatStudio";

export interface BotAgentsPageProps {
  initialAgentId?: string | undefined;
}

export function BotAgentsPage({ initialAgentId }: BotAgentsPageProps) {
  const tx = useTx();

  return (
    <div className="space-y-6">
      <PageHeader
        title={tx("البوت الذكي والمساعدون — ALAZAB ART", "AI Bot & Specialists — ALAZAB ART")}
        subtitle={tx(
          "واجهة محادثة ذكية متعددة التخصصات عبر Gemini أو أي مزوّد بوت خارجي مع زر عائم للتشغيل الفوري",
          "Multi-specialist AI bot studio powered by Gemini or any external OpenAI-compatible / webhook provider",
        )}
      />
      <BotChatStudio initialAgentId={initialAgentId} />
    </div>
  );
}

export default BotAgentsPage;
