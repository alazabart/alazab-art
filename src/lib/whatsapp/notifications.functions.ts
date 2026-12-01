import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  getNotificationStatusServer,
  saveNotificationSettingsServer,
  sendWhatsAppNotificationServer,
} from "./notifications.server";
import type {
  WAConnectionStatus,
  WANotificationLog,
  WANotificationSettings,
} from "./notifications";

const eventEnum = z.enum([
  "sign_request",
  "sign_completed",
  "sign_declined",
  "approval_decision",
  "share_link_created",
]);

const ruleSchema = z.object({
  enabled: z.boolean(),
  mode: z.enum(["text", "template"]),
  templateName: z.string().max(128),
  templateLanguage: z.string().max(16),
  messageTemplate: z.string().min(1).max(1500),
});

const saveSettingsSchema = z.object({
  enabled: z.boolean(),
  accountId: z.string().max(80).nullable(),
  defaultAdminPhone: z.string().max(32),
  rules: z.object({
    sign_request: ruleSchema,
    sign_completed: ruleSchema,
    sign_declined: ruleSchema,
    approval_decision: ruleSchema,
    share_link_created: ruleSchema,
  }),
});

const sendSchema = z.object({
  event: eventEnum,
  phone: z.string().min(6).max(32),
  recipientName: z.string().max(120).optional().nullable(),
  variables: z.record(z.string(), z.string().max(1000)).optional(),
  customMessage: z.string().max(2000).optional().nullable(),
  modeOverride: z.enum(["text", "template"]).optional(),
  trigger: z.enum(["manual", "test"]).default("manual"),
  refId: z.string().max(80).optional().nullable(),
});

async function requireStaff(ctx: { userId: string; claims: Record<string, unknown> }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [rolesRes, profileRes] = await Promise.all([
    supabaseAdmin.from("user_roles").select("role").eq("user_id", ctx.userId),
    supabaseAdmin.from("profiles").select("full_name, email").eq("id", ctx.userId).maybeSingle(),
  ]);

  const roles = (rolesRes.data ?? []).map((r) => r.role);
  const isStaff = roles.includes("admin") || roles.includes("staff");
  if (!isStaff) {
    throw new Error("صلاحية فريق العمل مطلوبة لإدارة وإرسال إشعارات واتساب.");
  }

  const email =
    profileRes.data?.email ||
    (typeof ctx.claims["email"] === "string" ? ctx.claims["email"] : "") ||
    "";
  const actorName = profileRes.data?.full_name || email || "موظف العزب";
  return { userId: ctx.userId, actorName };
}

export const getWANotificationStatusFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({
      context,
    }): Promise<{
      settings: WANotificationSettings;
      connection: WAConnectionStatus;
      logs: WANotificationLog[];
    }> => {
      await requireStaff(context);
      return getNotificationStatusServer();
    },
  );

export const saveWANotificationSettingsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof saveSettingsSchema>) => saveSettingsSchema.parse(input))
  .handler(async ({ context, data }): Promise<WANotificationSettings> => {
    await requireStaff(context);
    return saveNotificationSettingsServer(data);
  });

export const sendWANotificationFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.infer<typeof sendSchema>) => sendSchema.parse(input))
  .handler(async ({ context, data }): Promise<WANotificationLog> => {
    const staff = await requireStaff(context);
    return sendWhatsAppNotificationServer({
      event: data.event,
      phone: data.phone,
      recipientName: data.recipientName ?? null,
      variables: data.variables ?? {},
      customMessage: data.customMessage ?? null,
      modeOverride: data.modeOverride,
      trigger: data.trigger,
      actorUserId: staff.userId,
      actorName: staff.actorName,
      refId: data.refId ?? null,
    });
  });
