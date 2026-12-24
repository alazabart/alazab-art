import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  AudioLines,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  Square,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { useLang, useTx } from "@/lib/i18n";
import { getSpeechRecognitionCtor, type SpeechRecognitionInstance } from "@/lib/bot/speech";

export interface AzaBotVoicePanelProps {
  sending: boolean;
  lastAssistantReply: string | null;
  onSendVoiceMessage: (text: string) => Promise<string | null>;
  onLaunchElevenLabs?: (() => void) | undefined;
  onBackToChat?: (() => void) | undefined;
}

type VoicePhase = "idle" | "listening" | "thinking" | "speaking";

export function AzaBotVoicePanel({
  sending,
  lastAssistantReply,
  onSendVoiceMessage,
  onLaunchElevenLabs,
  onBackToChat,
}: AzaBotVoicePanelProps) {
  const tx = useTx();
  const { lang } = useLang();

  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [supported, setSupported] = useState(true);
  const [muted, setMuted] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [latestReply, setLatestReply] = useState<string | null>(lastAssistantReply);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const finalTranscriptRef = useRef("");

  useEffect(() => {
    setSupported(Boolean(getSpeechRecognitionCtor()));
    return () => {
      recognitionRef.current?.abort();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (lastAssistantReply) {
      setLatestReply(lastAssistantReply);
    }
  }, [lastAssistantReply]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPhase((prev) => (prev === "speaking" ? "idle" : prev));
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (muted || typeof window === "undefined" || !("speechSynthesis" in window)) {
        setPhase("idle");
        return;
      }
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang === "ar" ? "ar-EG" : "en-US";
      utterance.rate = 1;
      utterance.onstart = () => setPhase("speaking");
      utterance.onend = () => setPhase("idle");
      utterance.onerror = () => setPhase("idle");
      window.speechSynthesis.speak(utterance);
    },
    [lang, muted],
  );

  const submitTranscript = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text) {
        setPhase("idle");
        return;
      }
      setPhase("thinking");
      const reply = await onSendVoiceMessage(text);
      if (reply) {
        setLatestReply(reply);
        speakText(reply);
      } else {
        setPhase("idle");
      }
    },
    [onSendVoiceMessage, speakText],
  );

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSupported(false);
      toast.info(
        tx(
          "متصفحك لا يدعم التعرّف الصوتي المباشر. استخدم المحادثة النصية أو Chrome/Edge.",
          "Your browser does not support live speech recognition. Use text chat or Chrome/Edge.",
        ),
      );
      return;
    }

    stopSpeaking();
    finalTranscriptRef.current = "";
    setTranscript("");

    const recognition = new Ctor();
    recognition.lang = lang === "ar" ? "ar-EG" : "en-US";
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        if (res?.[0]?.transcript) {
          combined += res[0].transcript;
        }
      }
      finalTranscriptRef.current = combined.trim();
      setTranscript(combined.trim());
    };

    recognition.onerror = (ev) => {
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        toast.error(
          tx(
            "يرجى السماح بالوصول إلى الميكروفون من إعدادات المتصفح.",
            "Please allow microphone access in your browser settings.",
          ),
        );
      } else if (ev.error !== "aborted" && ev.error !== "no-speech") {
        toast.error(tx("تعذر التقاط الصوت. حاول مرة أخرى.", "Could not capture audio. Retry."));
      }
      setPhase("idle");
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      const captured = finalTranscriptRef.current.trim();
      if (captured) {
        void submitTranscript(captured);
      } else {
        setPhase((prev) => (prev === "listening" ? "idle" : prev));
      }
    };

    recognitionRef.current = recognition;
    try {
      setPhase("listening");
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setPhase("idle");
    }
  }, [lang, stopSpeaking, submitTranscript, tx]);

  const handleToggleMic = useCallback(() => {
    if (sending || phase === "thinking") return;
    if (phase === "speaking") {
      stopSpeaking();
      return;
    }
    if (phase === "listening") {
      recognitionRef.current?.stop();
      return;
    }
    startListening();
  }, [phase, sending, startListening, stopSpeaking]);

  const activePhase: VoicePhase = sending ? "thinking" : phase;

  const statusText =
    activePhase === "listening"
      ? tx("جارٍ الاستماع... اضغط عند الانتهاء", "Listening... tap when finished")
      : activePhase === "thinking"
        ? tx("جارٍ تجهيز رد عزبوت...", "AzaBot is preparing a reply...")
        : activePhase === "speaking"
          ? tx("عزبوت يتحدث الآن — اضغط للإيقاف", "AzaBot is speaking — tap to stop")
          : tx("اضغط للتحدث مع عزبوت", "Tap to speak with AzaBot");

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#FAF9F5] dark:bg-[#0A0E24]">
      {onBackToChat && (
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-white/10 bg-white dark:bg-[#111738] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <AudioLines className="size-4 text-[#FFB900] shrink-0" />
            <h3 className="text-xs font-bold text-[#060A52] dark:text-white truncate">
              {tx("محادثة صوتية مباشرة", "Live Voice Chat")}
            </h3>
          </div>
          <button
            type="button"
            onClick={onBackToChat}
            className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 transition-colors whitespace-nowrap"
          >
            <ArrowRight className="size-3.5 ltr:rotate-180" />
            {tx("المحادثة", "Back")}
          </button>
        </div>
      )}
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-6 flex flex-col items-center justify-between gap-5">
        <div className="w-full flex flex-col items-center text-center gap-5 my-auto">
          <div className="relative grid place-items-center size-28">
            {(activePhase === "listening" || activePhase === "speaking") && (
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-[#FFB900]/25 animate-ping motion-reduce:animate-none"
              />
            )}
            <button
              type="button"
              disabled={activePhase === "thinking"}
              onClick={handleToggleMic}
              aria-label={statusText}
              className={`relative z-10 size-22 rounded-full grid place-items-center shadow-lg transition-transform duration-150 hover:scale-[1.04] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#FFB900]/50 ${
                activePhase === "listening"
                  ? "bg-[#080E27] text-[#FFB900] border-2 border-[#FFB900]"
                  : activePhase === "speaking"
                    ? "bg-[#030957] text-white"
                    : activePhase === "thinking"
                      ? "bg-[#FFB900]/60 text-[#080E27] cursor-wait"
                      : "bg-[#FFB900] text-[#080E27] hover:bg-[#E5A700]"
              }`}
            >
              {activePhase === "thinking" ? (
                <Loader2 className="size-9 animate-spin" />
              ) : activePhase === "speaking" ? (
                <Square className="size-7 fill-current" />
              ) : activePhase === "listening" ? (
                <MicOff className="size-9" />
              ) : (
                <Mic className="size-9" />
              )}
            </button>
          </div>

          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#080E27] dark:text-white">{statusText}</h3>
            {!supported && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {tx(
                  "متصفحك الحالي لا يدعم الميكروفون المباشر — جرّب المحادثة النصية أو Google Chrome.",
                  "Live browser speech input is unavailable — try text chat or Google Chrome.",
                )}
              </p>
            )}
          </div>

          {(transcript || latestReply) && (
            <div className="w-full space-y-2.5 text-start">
              {transcript && (
                <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#141A3A] px-3.5 py-2.5">
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
                    {tx("ما قلته:", "You said:")}
                  </p>
                  <p className="text-xs text-slate-900 dark:text-slate-100 leading-relaxed">
                    {transcript}
                  </p>
                </div>
              )}
              {latestReply && (
                <div className="rounded-2xl border border-[#FFB900]/40 bg-[#FFF9E6] dark:bg-[#FFB900]/10 px-3.5 py-2.5">
                  <p className="text-[11px] font-semibold text-[#080E27] dark:text-[#FFB900] mb-0.5">
                    {tx("عزبوت:", "AzaBot:")}
                  </p>
                  <p className="text-xs text-slate-800 dark:text-slate-100 leading-relaxed line-clamp-5">
                    {latestReply}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="w-full space-y-2">
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!muted) stopSpeaking();
                setMuted((v) => !v);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#141A3A] px-3.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#FFB900] transition-colors whitespace-nowrap"
            >
              {muted ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
              {muted ? tx("الصوت مكتوم", "Audio muted") : tx("النطق مفعّل", "Audio on")}
            </button>

            {onLaunchElevenLabs && (
              <button
                type="button"
                onClick={onLaunchElevenLabs}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#080E27] dark:bg-[#FFB900] px-3.5 text-xs font-semibold text-white dark:text-[#080E27] hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <PhoneCall className="size-3.5" />
                {tx("مكالمة ElevenLabs", "ElevenLabs Call")}
              </button>
            )}
          </div>
          <p className="text-center text-[10px] text-slate-500 dark:text-slate-400">
            {tx("مدعوم بالذكاء الاصطناعي · قد يخطئ أحياناً", "Powered by AI · May make mistakes")}
          </p>
        </div>
      </div>
    </div>
  );
}
