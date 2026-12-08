import { createClient } from "@supabase/supabase-js";
import { readJson } from "../../../src/lib/admin-api";

const migrationPath = "supabase/migrations/20261208_live_questions.sql";

function isMissingTable(error) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

export async function POST(request) {
  const { data: body, error: bodyError } = await readJson(request);
  if (bodyError) return bodyError;

  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!question || question.length > 2000) {
    return Response.json({ error: "La question doit contenir entre 1 et 2 000 caractères." }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return Response.json({ error: "Le formulaire de questions n’est pas configuré." }, { status: 503 });
  }

  const db = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error } = await db
    .from("live_questions")
    .insert({ question });

  if (isMissingTable(error)) {
    return Response.json({ error: `Le formulaire n’est pas activé. Appliquez ${migrationPath} dans Supabase.` }, { status: 503 });
  }
  if (error) {
    return Response.json({ error: `Impossible d’envoyer la question : ${error.message}` }, { status: 400 });
  }

  return Response.json({ success: true }, { status: 201 });
}
