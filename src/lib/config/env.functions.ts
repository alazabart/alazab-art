import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  RUNTIME_ENV_KEYS,
  isRuntimeEnvKey,
  parseDotEnvImport,
  type RuntimeConfigSnapshot,
  type RuntimeEnvKey,
} from "./env-schema";

const runtimeKeyEnum = z.enum(RUNTIME_ENV_KEYS);

const saveValuesSchema = z.object({
  values: z.record(z.string(), z.string().max(4096)),
});

const deleteKeySchema = z.object({
  key: runtimeKeyEnum,
});

const importEnvSchema = z.object({
  content: z.string().min(1).max(60_000),
});

async function requireAdmin(ctx: { userId: string; claims: Record<string, unknown> }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [rolesRes, profileRes] = await Promise.all([
    supabaseAdmin.from("user_roles").select("role").eq("user_id", ctx.userId),
    supabaseAdmin.from("profiles").select("full_name, email").eq("id", ctx.userId).maybeSingle(),
  ]);

  const roles = (rolesRes.data ?? []).map((r) => r.role);
  if (!roles.includes("admin")) {
    throw new Error("صلاحية مدير النظام (Admin) مطلوبة لإدارة متغيرات البيئة.");
  }

  const email =
    profileRes.data?.email ||
    (typeof ctx.claims["email"] === "string" ? ctx.claims["email"] : "") ||
    "";
  const actor = profileRes.data?.full_name || email || ctx.userId;
  return { userId: ctx.userId, actor };
}

export const getRuntimeConfigStatusFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RuntimeConfigSnapshot> => {
    await requireAdmin(context);
    const { getRuntimeConfigSnapshot } = await import("./env.server");
    return getRuntimeConfigSnapshot(false);
  });

export const refreshRuntimeConfigFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RuntimeConfigSnapshot> => {
    await requireAdmin(context);
    const { getRuntimeConfigSnapshot } = await import("./env.server");
    return getRuntimeConfigSnapshot(true);
  });

export const saveRuntimeConfigValuesFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof saveValuesSchema>) => saveValuesSchema.parse(input))
  .handler(async ({ context, data }): Promise<RuntimeConfigSnapshot> => {
    const admin = await requireAdmin(context);
    const filtered: Partial<Record<RuntimeEnvKey, string>> = {};
    for (const [k, v] of Object.entries(data.values)) {
      if (isRuntimeEnvKey(k) && v.trim()) {
        filtered[k] = v.trim();
      }
    }
    const { saveRuntimeConfigValues } = await import("./env.server");
    return saveRuntimeConfigValues(filtered, admin.actor);
  });

export const deleteRuntimeConfigKeyFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof deleteKeySchema>) => deleteKeySchema.parse(input))
  .handler(async ({ context, data }): Promise<RuntimeConfigSnapshot> => {
    const admin = await requireAdmin(context);
    const { deleteRuntimeConfigKey } = await import("./env.server");
    return deleteRuntimeConfigKey(data.key, admin.actor);
  });

export interface ImportRuntimeConfigResult {
  snapshot: RuntimeConfigSnapshot;
  importedKeys: RuntimeEnvKey[];
  skippedBootstrap: string[];
  skippedUnknown: string[];
}

export const importRuntimeConfigEnvFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof importEnvSchema>) => importEnvSchema.parse(input))
  .handler(async ({ context, data }): Promise<ImportRuntimeConfigResult> => {
    const admin = await requireAdmin(context);
    const parsed = parseDotEnvImport(data.content);
    const importedKeys = Object.keys(parsed.values) as RuntimeEnvKey[];
    const { getRuntimeConfigSnapshot, saveRuntimeConfigValues } = await import("./env.server");

    const snapshot =
      importedKeys.length > 0
        ? await saveRuntimeConfigValues(parsed.values, admin.actor)
        : await getRuntimeConfigSnapshot(false);

    return {
      snapshot,
      importedKeys,
      skippedBootstrap: parsed.skippedBootstrap,
      skippedUnknown: parsed.skippedUnknown,
    };
  });
