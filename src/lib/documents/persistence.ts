import { supabase } from "@/integrations/supabase/client";
import { uploadVersion, signedUrl } from "@/lib/files/upload";
import { DOCUMENT_CATEGORIES, getCategoryById } from "./categories";
import { buildEngineDocTags, parseDocPayload, serializeDocPayload } from "./engine";
import type { StructuredDocumentPayload } from "./types";

/**
 * Persists an authored ALAZAB ART document to public.documents + an immutable revision
 * in public.document_versions + project-files storage bucket.
 */
export async function saveStructuredDocument(opts: {
  payload: StructuredDocumentPayload;
  existingDocumentId?: string | null;
  discipline?: string;
  clientVisible?: boolean;
  revisionNote?: string;
}) {
  const { payload, existingDocumentId } = opts;
  if (!payload.project.id) {
    throw new Error("Project selection is required to save this document.");
  }

  const category = getCategoryById(payload.category);
  const tags = buildEngineDocTags(payload);
  const fileName = `${payload.docNumber || "AZ-DOC"}-${payload.revision}.azdoc.json`;
  const jsonText = serializeDocPayload({
    ...payload,
    updatedAt: new Date().toISOString(),
  });
  const file = new File([jsonText], fileName, { type: "application/json" });

  let documentId = existingDocumentId ?? null;

  if (documentId) {
    const { error: updErr } = await supabase
      .from("documents")
      .update({
        title: payload.title.trim() || payload.docNumber,
        doc_number: payload.docNumber.trim() || null,
        doc_type: category?.galleryDocType ?? "document",
        discipline: opts.discipline ?? category?.defaultDiscipline ?? "general",
        issuing_party: payload.party.name.trim() || "ALAZAB ART",
        description: payload.notes.trim().slice(0, 600) || null,
        tags,
        ...(opts.clientVisible !== undefined ? { client_visible: opts.clientVisible } : {}),
      })
      .eq("id", documentId);
    if (updErr) throw new Error(updErr.message);
  } else {
    const { data: doc, error: insErr } = await supabase
      .from("documents")
      .insert({
        project_id: payload.project.id,
        title: payload.title.trim() || payload.docNumber,
        doc_number: payload.docNumber.trim() || null,
        doc_type: category?.galleryDocType ?? "document",
        discipline: opts.discipline ?? category?.defaultDiscipline ?? "general",
        issuing_party: payload.party.name.trim() || "ALAZAB ART",
        description: payload.notes.trim().slice(0, 600) || null,
        tags,
        client_visible: opts.clientVisible ?? false,
      })
      .select("id")
      .single();
    if (insErr) throw new Error(insErr.message);
    documentId = doc.id;
  }

  const version = await uploadVersion({
    projectId: payload.project.id,
    documentId,
    file,
    revisionLabel: payload.revision,
    notes: opts.revisionNote?.trim() || `ALAZAB ART Document Engine (${payload.templateCode})`,
  });

  return { documentId, version };
}

/** Downloads and parses a structured document JSON revision from private storage. */
export async function loadStructuredDocumentPayload(
  storagePath: string,
): Promise<StructuredDocumentPayload | null> {
  const url = await signedUrl(storagePath);
  const res = await fetch(url);
  if (!res.ok) return null;
  const text = await res.text();
  return parseDocPayload(text);
}

/** Creates the 12 standardized ALAZAB ART lifecycle folders inside a project. */
export async function createStandardProjectFolders(projectId: string, lang: "ar" | "en" = "ar") {
  const { data: existing } = await supabase
    .from("folders")
    .select("name")
    .eq("project_id", projectId);
  const existingNames = new Set((existing ?? []).map((f) => f.name.trim().toLowerCase()));

  const toInsert = DOCUMENT_CATEGORIES.map((cat, idx) => {
    const prefix = String(idx + 1).padStart(2, "0");
    const name = lang === "ar" ? `${prefix} — ${cat.ar}` : `${prefix} — ${cat.en}`;
    return { project_id: projectId, parent_id: null, name };
  }).filter((row) => !existingNames.has(row.name.toLowerCase()));

  if (toInsert.length === 0) return 0;
  const { error } = await supabase.from("folders").insert(toInsert);
  if (error) throw new Error(error.message);
  return toInsert.length;
}

/** Real ALAZAB ART project portfolio presets for rapid onboarding of company projects. */
export const ALAZAB_PORTFOLIO_PRESETS = [
  {
    code: "AZ-2026-001",
    name: "فيلا الشيخ زايد السكنية — تشطيب معماري متكامل",
    client_name: "م. طارق المنصوري",
    location: "الشيخ زايد، الجيزة",
    status: "active",
    description:
      "تصميم معماري وداخلي وتنفيذ أعمال التشطيبات الفاخرة واللاندسكيب لفيلا سكنية بمساحة 650 م².",
  },
  {
    code: "AZ-2026-002",
    name: "المقر الإداري لمجموعة النيل للتطوير",
    client_name: "مجموعة النيل للتطوير العقاري",
    location: "القاهرة الجديدة — التجمع الخامس",
    status: "active",
    description:
      "تجهيز وتشطيب مقر إداري ذكي بمساحة 1,200 م² يشمل أنظمة الإضاءة الذكية والتكييف المركزي.",
  },
  {
    code: "AZ-2026-003",
    name: "معرض ومطعم سي فيو — الساحل الشمالي",
    client_name: "شركة مارينا للضيافة",
    location: "سيدي عبد الرحمن، الساحل الشمالي",
    status: "active",
    description:
      "تصميم واجهات وتنفيذ الديكورات الداخلية والخارجية وأعمال الكهروميكانيك لمطعم ساحلي.",
  },
  {
    code: "AZ-2026-004",
    name: "عيادات هيلث كير التخصصية — المعادي",
    client_name: "د. سارة عبد الرحمن",
    location: "المعادي، القاهرة",
    status: "active",
    description: "تصميم وتجهيز مركز طبي متخصص وفق اشتراطات مكافحة العدوى والاعتماد الهندسي.",
  },
] as const;

export async function initializeAlazabProjects(lang: "ar" | "en" = "ar") {
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) throw new Error("Sign in required.");

  const { data: existing } = await supabase.from("projects").select("code");
  const existingCodes = new Set((existing ?? []).map((p) => p.code));

  let created = 0;
  for (const preset of ALAZAB_PORTFOLIO_PRESETS) {
    if (existingCodes.has(preset.code)) continue;
    const { data, error } = await supabase
      .from("projects")
      .insert({ ...preset, created_by: userId })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    await createStandardProjectFolders(data.id, lang);
    created++;
  }
  return created;
}
