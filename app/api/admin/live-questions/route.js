import { revalidatePath } from "next/cache";
import { readJson, withAdmin } from "../../../../src/lib/admin-api";

const migrationPath = "supabase/migrations/20261208_live_questions.sql";

function isMissingTable(error) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

function missingTableResponse() {
  return Response.json({ error: `La boîte à questions n’est pas activée. Appliquez ${migrationPath} dans Supabase.` }, { status: 503 });
}

export async function GET(request) {
  return withAdmin(request, async ({ db }) => {
    const { data, error } = await db
      .from("live_questions")
      .select("id, question, answer, status, created_at, answered_at")
      .order("created_at", { ascending: false });

    if (isMissingTable(error)) return missingTableResponse();
    if (error) {
      return Response.json({ error: `Impossible de charger les questions : ${error.message}` }, { status: 500 });
    }
    return Response.json({ questions: data ?? [] });
  });
}

export async function PATCH(request) {
  return withAdmin(request, async ({ db }) => {
    const body = await readJson(request);
    if (body.error) return body.error;
    const id = typeof body.data.id === "string" ? body.data.id : "";
    const answer = typeof body.data.answer === "string" ? body.data.answer.trim() : "";
    if (!id || !answer || answer.length > 5000) {
      return Response.json({ error: "La réponse doit contenir entre 1 et 5 000 caractères." }, { status: 400 });
    }

    const { data, error } = await db
      .from("live_questions")
      .update({
        answer,
        status: "answered",
        answered_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("id, question, answer, status, created_at, answered_at")
      .maybeSingle();

    if (isMissingTable(error)) return missingTableResponse();
    if (error) {
      return Response.json({ error: `Impossible de publier la réponse : ${error.message}` }, { status: 400 });
    }
    if (!data) return Response.json({ error: "Cette question n’existe plus." }, { status: 404 });
    revalidatePath("/direct", "page");
    return Response.json({ question: data });
  });
}
