import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import type {
  PublicSignSession,
  SignDocumentSummary,
  SignEnvelope,
  SignProfile,
  VerifyDocumentResult,
} from "./types";

/* =========================================================
   Validation Schemas
========================================================= */

const uuidSchema = z.string().uuid();

const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/i);

const documentIdSchema = z.object({
  docId: uuidSchema,
});

const fieldTypeSchema = z.enum([
  "signature",
  "initials",
  "stamp",
  "full_name",
  "date",
  "job_title",
  "company",
  "text",
  "checkbox",
  "approval",
  "qr",
  "doc_id",
]);

const userSettableStatusSchema = z.enum([
  "draft",
  "prepared",
  "sent",
  "cancelled",
  "archived",
  "revoked",
]);

/* =========================================================
   Authentication & Authorization
========================================================= */

type StaffContext = {
  userId: string;
  email: string;
  actorName: string;
  isAdmin: boolean;
  isStaff: boolean;
};

async function requireStaffContext(ctx: {
  userId: string;
  claims: Record<string, unknown>;
}): Promise<StaffContext> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [rolesRes, profileRes] = await Promise.all([
    supabaseAdmin.from("user_roles").select("role").eq("user_id", ctx.userId),
    supabaseAdmin.from("profiles").select("full_name, email").eq("id", ctx.userId).maybeSingle(),
  ]);

  if (rolesRes.error) {
    throw new Error("تعذر التحقق من صلاحيات المستخدم.");
  }

  const roles = (rolesRes.data ?? []).map((row) => row.role);
  const isAdmin = roles.includes("admin");
  const isStaff = isAdmin || roles.includes("staff");

  if (!isStaff) {
    throw new Error("صلاحية الموظف مطلوبة للوصول إلى نظام التوقيع.");
  }

  const claimEmail = typeof ctx.claims["email"] === "string" ? ctx.claims["email"] : "";
  const email = (profileRes.data?.email || claimEmail).trim().toLowerCase();
  const actorName = profileRes.data?.full_name || email || "موظف العزب";

  return {
    userId: ctx.userId,
    email,
    actorName,
    isAdmin,
    isStaff,
  };
}

/* =========================================================
   Document Access Control (AZ-SIGN Storage Store)
========================================================= */

async function assertSignDocAccess(
  staff: StaffContext,
  docId: string,
  requireAdminOrOwner = false,
): Promise<SignEnvelope> {
  const { getSignDetailServer } = await import("./store.server");
  const envelope = await getSignDetailServer(docId);

  if (!envelope) {
    throw new Error("المستند غير موجود أو لا تملك صلاحية الوصول إليه.");
  }

  if (staff.isAdmin || envelope.doc.owner_id === staff.userId) {
    return envelope;
  }

  if (requireAdminOrOwner) {
    throw new Error("هذه العملية متاحة لمنشئ المستند أو مسؤول النظام فقط.");
  }

  const isAssignedRecipient =
    Boolean(staff.email) &&
    envelope.recipients.some(
      (recipient) => recipient.email && recipient.email.trim().toLowerCase() === staff.email,
    );

  if (!isAssignedRecipient) {
    throw new Error("لا تملك صلاحية الوصول إلى هذا المستند.");
  }

  return envelope;
}

/* =========================================================
   List Documents
========================================================= */

export const listSignDocumentsFn = createServerFn({
  method: "GET",
})
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SignDocumentSummary[]> => {
    const staff = await requireStaffContext(context);
    const { listSignDocumentsServer } = await import("./store.server");
    const documents = await listSignDocumentsServer();

    if (staff.isAdmin) {
      return documents;
    }

    return documents.filter((document) => document.owner_id === staff.userId);
  });

/* =========================================================
   Create Document
========================================================= */

const createDocSchema = z.object({
  title: z.string().min(1).max(200),
  originalName: z.string().min(1).max(200),
  pdfBase64: z.string().min(10).max(36_000_000),
});

export const createSignDocumentFn = createServerFn({
  method: "POST",
})
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof createDocSchema>) => createDocSchema.parse(input))
  .handler(async ({ context, data }): Promise<{ id: string; doc_no: string }> => {
    const staff = await requireStaffContext(context);
    const { createSignDocumentServer } = await import("./store.server");

    return createSignDocumentServer({
      ownerId: staff.userId,
      actorName: staff.actorName,
      title: data.title,
      originalName: data.originalName,
      pdfBase64: data.pdfBase64,
    });
  });

/* =========================================================
   Document Details
========================================================= */

export const getSignDetailFn = createServerFn({
  method: "GET",
})
  .middleware([requireSupabaseAuth])
  .validator((input: { docId: string }) => documentIdSchema.parse(input))
  .handler(async ({ context, data }): Promise<SignEnvelope | null> => {
    const staff = await requireStaffContext(context);
    return assertSignDocAccess(staff, data.docId);
  });

/* =========================================================
   Document Editor
========================================================= */

export const getSignEditorFn = createServerFn({
  method: "GET",
})
  .middleware([requireSupabaseAuth])
  .validator((input: { docId: string }) => documentIdSchema.parse(input))
  .handler(async ({ context, data }) => {
    const staff = await requireStaffContext(context);
    await assertSignDocAccess(staff, data.docId, true);
    const { getSignEditorServer } = await import("./store.server");
    return getSignEditorServer(data.docId);
  });

/* =========================================================
   Save Draft
========================================================= */

const saveDraftSchema = z.object({
  docId: uuidSchema,
  recipients: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        name: z.string().min(1).max(120),
        email: z.string().max(160).optional().nullable(),
        phone: z.string().max(40).optional().nullable(),
        role: z.enum(["signer", "approver"]),
        can_use_company_stamp: z.boolean(),
      }),
    )
    .max(30),
  fields: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        type: fieldTypeSchema,
        page: z.number().int().min(1).max(500),
        x: z.number().min(0).max(5000),
        y: z.number().min(0).max(5000),
        width: z.number().min(10).max(3000),
        height: z.number().min(10).max(3000),
        required: z.boolean(),
        label: z.string().max(80).optional().nullable(),
        recipient_id: z.string().max(80).nullable(),
      }),
    )
    .max(300),
});

export const saveSignDraftFn = createServerFn({
  method: "POST",
})
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof saveDraftSchema>) => saveDraftSchema.parse(input))
  .handler(async ({ context, data }): Promise<SignEnvelope> => {
    const staff = await requireStaffContext(context);
    await assertSignDocAccess(staff, data.docId, true);
    const { saveSignDraftServer } = await import("./store.server");

    return saveSignDraftServer({
      docId: data.docId,
      actorId: staff.userId,
      actorName: staff.actorName,
      isAdmin: staff.isAdmin,
      recipients: data.recipients.map((recipient) => ({
        id: recipient.id,
        name: recipient.name,
        email: recipient.email ?? null,
        phone: recipient.phone ?? null,
        role: recipient.role,
        can_use_company_stamp: recipient.can_use_company_stamp,
      })),
      fields: data.fields.map((field) => ({
        id: field.id,
        type: field.type,
        page: field.page,
        x: field.x,
        y: field.y,
        width: field.width,
        height: field.height,
        required: field.required,
        label: field.label ?? null,
        recipient_id: field.recipient_id,
      })),
    });
  });

/* =========================================================
   Send Document
========================================================= */

const sendDocSchema = z.object({
  docId: uuidSchema,
  sequential: z.boolean(),
  expiryDays: z.number().int().min(0).max(365),
  message: z.string().max(1000),
});

export const sendSignDocumentFn = createServerFn({
  method: "POST",
})
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof sendDocSchema>) => sendDocSchema.parse(input))
  .handler(async ({ context, data }): Promise<SignEnvelope> => {
    const staff = await requireStaffContext(context);
    await assertSignDocAccess(staff, data.docId, true);
    const { extractRequestOrigin, sendSignDocumentServer } = await import("./store.server");

    return sendSignDocumentServer({
      docId: data.docId,
      actorId: staff.userId,
      actorName: staff.actorName,
      isAdmin: staff.isAdmin,
      sequential: data.sequential,
      expiryDays: data.expiryDays,
      message: data.message,
      origin: extractRequestOrigin(getRequest()),
    });
  });

/* =========================================================
   Update Document Status
========================================================= */

const updateStatusSchema = z.object({
  docId: uuidSchema,
  nextStatus: userSettableStatusSchema,
  reason: z.string().max(500).optional().nullable(),
});

export const updateSignStatusFn = createServerFn({
  method: "POST",
})
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof updateStatusSchema>) => updateStatusSchema.parse(input))
  .handler(async ({ context, data }): Promise<SignEnvelope> => {
    const staff = await requireStaffContext(context);
    await assertSignDocAccess(staff, data.docId, true);
    const { updateSignStatusServer } = await import("./store.server");

    return updateSignStatusServer({
      docId: data.docId,
      actorId: staff.userId,
      actorName: staff.actorName,
      nextStatus: data.nextStatus,
      reason: data.reason ?? null,
    });
  });

/* =========================================================
   Delete Draft
========================================================= */

export const deleteSignDraftFn = createServerFn({
  method: "POST",
})
  .middleware([requireSupabaseAuth])
  .validator((input: { docId: string }) => documentIdSchema.parse(input))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const staff = await requireStaffContext(context);
    await assertSignDocAccess(staff, data.docId, true);
    const { deleteSignDraftServer } = await import("./store.server");

    await deleteSignDraftServer({
      docId: data.docId,
      actorId: staff.userId,
      isAdmin: staff.isAdmin,
    });

    return { ok: true };
  });

/* =========================================================
   Retry Finalization
========================================================= */

export const retryFinalizeSignDocumentFn = createServerFn({
  method: "POST",
})
  .middleware([requireSupabaseAuth])
  .validator((input: { docId: string }) => documentIdSchema.parse(input))
  .handler(async ({ context, data }): Promise<SignEnvelope> => {
    const staff = await requireStaffContext(context);
    await assertSignDocAccess(staff, data.docId, true);
    const { extractRequestOrigin, retryFinalizeSignDocumentServer } =
      await import("./store.server");

    return retryFinalizeSignDocumentServer({
      docId: data.docId,
      actorName: staff.actorName,
      origin: extractRequestOrigin(getRequest()),
    });
  });

/* =========================================================
   Download Document
========================================================= */

const downloadSchema = z.object({
  docId: uuidSchema,
  which: z.enum(["original", "final"]),
});

export const getSignDownloadUrlFn = createServerFn({
  method: "POST",
})
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof downloadSchema>) => downloadSchema.parse(input))
  .handler(async ({ context, data }): Promise<{ url: string; fileName: string }> => {
    const staff = await requireStaffContext(context);
    await assertSignDocAccess(staff, data.docId);
    const { extractRequestIp, getSignDownloadUrlServer } = await import("./store.server");

    return getSignDownloadUrlServer({
      docId: data.docId,
      which: data.which,
      actorId: staff.userId,
      actorName: staff.actorName,
      ip: extractRequestIp(getRequest()),
    });
  });

/* =========================================================
   Audit Events
========================================================= */

const logEventSchema = z.object({
  docId: uuidSchema,
  kind: z.enum(["link_copied", "downloaded"]),
  details: z.record(z.string(), z.string()).optional(),
});

export const logSignEventFn = createServerFn({
  method: "POST",
})
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof logEventSchema>) => logEventSchema.parse(input))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const staff = await requireStaffContext(context);
    await assertSignDocAccess(staff, data.docId);
    const { extractRequestIp, logSignEventServer } = await import("./store.server");

    await logSignEventServer({
      docId: data.docId,
      actorId: staff.userId,
      actorName: staff.actorName,
      kind: data.kind,
      details: data.details,
      ip: extractRequestIp(getRequest()),
    });

    return { ok: true };
  });

/* =========================================================
   User Signing Profile
========================================================= */

export const getSignProfileFn = createServerFn({
  method: "GET",
})
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<SignProfile> => {
    const staff = await requireStaffContext(context);
    const { getSignProfileServer } = await import("./store.server");
    return getSignProfileServer(staff.userId);
  });

const saveProfileSchema = z.object({
  full_name: z.string().max(120).optional().nullable(),
  job_title: z.string().max(120).optional().nullable(),
  company: z.string().max(120).optional().nullable(),
  signature_data: z.string().max(2_800_000).optional().nullable(),
  initials_data: z.string().max(2_800_000).optional().nullable(),
  company_stamp_data: z.string().max(2_800_000).optional().nullable(),
});

export const saveSignProfileFn = createServerFn({
  method: "POST",
})
  .middleware([requireSupabaseAuth])
  .validator((input: z.infer<typeof saveProfileSchema>) => saveProfileSchema.parse(input))
  .handler(async ({ context, data }): Promise<SignProfile> => {
    const staff = await requireStaffContext(context);
    const { saveSignProfileServer } = await import("./store.server");

    const patch: Partial<Omit<SignProfile, "user_id" | "updated_at">> = {};
    if (data.full_name !== undefined) patch.full_name = data.full_name;
    if (data.job_title !== undefined) patch.job_title = data.job_title;
    if (data.company !== undefined) patch.company = data.company;
    if (data.signature_data !== undefined) patch.signature_data = data.signature_data;
    if (data.initials_data !== undefined) patch.initials_data = data.initials_data;
    if (data.company_stamp_data !== undefined) patch.company_stamp_data = data.company_stamp_data;

    return saveSignProfileServer(staff.userId, patch);
  });

/* =========================================================
   Public Signing Session
========================================================= */

export const getPublicSignSessionFn = createServerFn({
  method: "POST",
})
  .validator((input: { token: string }) => z.object({ token: tokenSchema }).parse(input))
  .handler(async ({ data }): Promise<PublicSignSession | null> => {
    const { extractRequestIp, getPublicSignSessionServer } = await import("./store.server");
    return getPublicSignSessionServer({
      token: data.token,
      ip: extractRequestIp(getRequest()),
    });
  });

/* =========================================================
   Public Signature Submission
========================================================= */

const publicSubmitSchema = z.object({
  token: tokenSchema,
  consent: z.literal(true),
  values: z
    .array(
      z.object({
        field_id: z.string().min(1).max(80),
        image: z.string().max(2_800_000).optional(),
        text: z.string().max(120).optional(),
        checked: z.boolean().optional(),
      }),
    )
    .max(200),
});

export const submitPublicSignatureFn = createServerFn({
  method: "POST",
})
  .validator((input: z.infer<typeof publicSubmitSchema>) => publicSubmitSchema.parse(input))
  .handler(async ({ data }) => {
    const request = getRequest();
    const { extractRequestIp, extractRequestOrigin, submitPublicSignatureServer } =
      await import("./store.server");

    return submitPublicSignatureServer({
      token: data.token,
      consent: data.consent,
      values: data.values,
      ip: extractRequestIp(request),
      origin: extractRequestOrigin(request),
    });
  });

/* =========================================================
   Decline Public Signature
========================================================= */

const publicDeclineSchema = z.object({
  token: tokenSchema,
  reason: z.string().min(3).max(1000),
});

export const declinePublicSignatureFn = createServerFn({
  method: "POST",
})
  .validator((input: z.infer<typeof publicDeclineSchema>) => publicDeclineSchema.parse(input))
  .handler(async ({ data }) => {
    const { declinePublicSignatureServer, extractRequestIp } = await import("./store.server");
    return declinePublicSignatureServer({
      token: data.token,
      reason: data.reason,
      ip: extractRequestIp(getRequest()),
    });
  });

/* =========================================================
   Public Document Verification
========================================================= */

const publicVerifySchema = z.object({
  code: z.string().max(40).optional(),
  sha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/i)
    .optional(),
});

export const verifyPublicDocumentFn = createServerFn({
  method: "POST",
})
  .validator((input: z.infer<typeof publicVerifySchema>) => publicVerifySchema.parse(input))
  .handler(async ({ data }): Promise<VerifyDocumentResult> => {
    const { verifyPublicDocumentServer } = await import("./store.server");
    return verifyPublicDocumentServer({
      code: data.code,
      sha256: data.sha256,
    });
  });
