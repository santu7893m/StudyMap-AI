import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { generateTextWithFallback } from "./ai-gateway.server";

const TopicDocumentInput = z.object({
  roadmapId: z.string().uuid(),
  topicId: z.string().min(1).max(120).regex(/^[a-zA-Z0-9._-]+$/),
  course: z.string().min(1).max(400),
  topic: z.string().min(1).max(500),
  preferredLanguage: z.string().max(80).optional(),
  regenerate: z.boolean().optional(),
});

const DocumentKey = TopicDocumentInput.pick({ roadmapId: true, topicId: true });

async function loadOwnedDocument(
  supabase: SupabaseClient<Database>,
  userId: string,
  roadmapId: string,
  topicId: string,
) {
  const { data, error } = await supabase
    .from("roadmap_documents")
    .select("id,title,document_content,pdf_storage_path,content_version,language,generation_status,updated_at")
    .eq("user_id", userId)
    .eq("roadmap_id", roadmapId)
    .eq("topic_id", topicId)
    .maybeSingle();
  if (error) throw new Error("Could not load the saved study document.");
  return data;
}

export const getTopicDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((value: unknown) => DocumentKey.parse(value))
  .handler(async ({ data, context }) => {
    const document = await loadOwnedDocument(
      context.supabase,
      context.userId,
      data.roadmapId,
      data.topicId,
    );
    if (!document) return { document: null, signedUrl: null };
    if (!document.pdf_storage_path) return { document, signedUrl: null };

    const { data: signed, error } = await context.supabase.storage
      .from("roadmap-pdfs")
      .createSignedUrl(document.pdf_storage_path, 60 * 10);
    if (error) {
      const { error: clearError } = await context.supabase
        .from("roadmap_documents")
        .update({ pdf_storage_path: null })
        .eq("id", document.id)
        .eq("user_id", context.userId);
      if (clearError) throw new Error("The saved PDF could not be opened or repaired.");
      return { document: { ...document, pdf_storage_path: null }, signedUrl: null };
    }
    return { document, signedUrl: signed.signedUrl };
  });

export const saveTopicPdfPath = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((value: unknown) =>
    DocumentKey.extend({ path: z.string().min(1).max(512) }).parse(value),
  )
  .handler(async ({ data, context }) => {
    const expectedPath = `${context.userId}/${data.roadmapId}/${data.topicId}.pdf`;
    if (data.path !== expectedPath) throw new Error("Invalid PDF storage path.");

    const { data: row, error } = await context.supabase
      .from("roadmap_documents")
      .update({ pdf_storage_path: data.path })
      .eq("user_id", context.userId)
      .eq("roadmap_id", data.roadmapId)
      .eq("topic_id", data.topicId)
      .select("id")
      .maybeSingle();
    if (error || !row) throw new Error("The PDF was uploaded but could not be linked to its document.");
    return { ok: true };
  });

export const generateTopicDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((value: unknown) => TopicDocumentInput.parse(value))
  .handler(async ({ data, context }) => {
    const existing = await loadOwnedDocument(
      context.supabase,
      context.userId,
      data.roadmapId,
      data.topicId,
    );
    if (
      !data.regenerate &&
      existing?.generation_status === "complete" &&
      existing.document_content.trim()
    ) {
      return { document: existing, reused: true };
    }

    const { data: claimed, error: claimError } = await context.supabase.rpc(
      "claim_roadmap_generation_job",
      {
        p_user_id: context.userId,
        p_roadmap_id: data.roadmapId,
        p_topic_id: data.topicId,
        p_generation_type: "document",
      },
    );
    if (claimError) throw new Error("Could not safely start document generation.");
    if (!claimed) {
      const alreadySaved = await loadOwnedDocument(
        context.supabase,
        context.userId,
        data.roadmapId,
        data.topicId,
      );
      if (
        !data.regenerate &&
        alreadySaved?.generation_status === "complete" &&
        alreadySaved.document_content.trim()
      ) {
        return { document: alreadySaved, reused: true };
      }
      throw new Error("This study document is already being generated in another request. Retry shortly.");
    }

    const { data: job, error: jobError } = await context.supabase
      .from("generation_jobs")
      .select("id")
      .eq("user_id", context.userId)
      .eq("roadmap_id", data.roadmapId)
      .eq("topic_id", data.topicId)
      .eq("generation_type", "document")
      .eq("status", "running")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (jobError || !job) {
      const { error: closeError } = await context.supabase
        .from("generation_jobs")
        .update({
          status: "failed",
          error_category: "job_tracking",
          completed_at: new Date().toISOString(),
        })
        .eq("user_id", context.userId)
        .eq("roadmap_id", data.roadmapId)
        .eq("topic_id", data.topicId)
        .eq("generation_type", "document")
        .eq("status", "running");
      if (closeError) throw new Error("Could not track or release the document generation job.");
      throw new Error("Could not track the document generation job.");
    }

    try {
      const result = await generateTextWithFallback({
        system:
          `Write a rigorous, self-contained academic study paper for the specified topic and course, adapted to the requested language and learner level. Produce substantial teaching content, not instructions about how to study. Use Markdown with a title and sections for Abstract, Learning objectives, Prerequisites, Theory and definitions, step-by-step explanation, worked examples, practical applications, common mistakes, practice questions with explained answers, Summary, and Further reading. Include no fabricated citations or references; only cite URLs provided in the input. Explain terms and reasoning concretely. Target 700-1000 words and finish all sections with complete sentences.`,
        prompt: JSON.stringify({
          course: data.course,
          topic: data.topic,
          preferredLanguage: data.preferredLanguage ?? "English",
        }),
      });
      const content = result.text.trim();
      const headings = (content.match(/^#{1,3}\s+.+$/gm) ?? []).length;
      if (
        content.length < 1200 ||
        headings < 5 ||
        /(?:as an ai language model|insert .* here|lorem ipsum|study the following topic)/i.test(content)
      ) {
        throw new Error("The AI returned an incomplete or generic study document.");
      }

      const version = (existing?.content_version ?? 0) + 1;
      const { data: saved, error: saveError } = await context.supabase
        .from("roadmap_documents")
        .upsert(
          {
            user_id: context.userId,
            roadmap_id: data.roadmapId,
            topic_id: data.topicId,
            title: data.topic,
            document_content: content,
            pdf_storage_path: null,
            content_version: version,
            language: data.preferredLanguage ?? "English",
            generation_status: "complete",
          },
          { onConflict: "roadmap_id,topic_id" },
        )
        .select("id,title,document_content,pdf_storage_path,content_version,language,generation_status,updated_at")
        .single();
      if (saveError || !saved) throw new Error("Generated document could not be saved to your roadmap.");

      const { error: completeError } = await context.supabase
        .from("generation_jobs")
        .update({ status: "completed", completed_at: new Date().toISOString() })
        .eq("id", job.id)
        .eq("user_id", context.userId);
      if (completeError) throw new Error("The study document was saved, but its job status could not be updated.");
      return { document: saved, reused: false };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Document generation failed.";
      const category = /quota|rate.?limit|429/i.test(message)
        ? "quota"
        : /save|database|job status/i.test(message)
          ? "database"
          : /incomplete|generic/i.test(message)
            ? "invalid_response"
            : "provider";
      const { error: statusError } = await context.supabase
        .from("generation_jobs")
        .update({ status: "failed", error_category: category, completed_at: new Date().toISOString() })
        .eq("id", job.id)
        .eq("user_id", context.userId);
      if (statusError) throw new Error("Document generation failed and its job status could not be saved.");
      throw error;
    }
  });
