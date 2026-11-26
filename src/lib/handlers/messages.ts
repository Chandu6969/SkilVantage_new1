import { assertSameOrigin, json, readJson } from "@/lib/security";
import { getStore } from "@/lib/store";
import { sessionFromRequest } from "@/lib/auth";
import { messageTemplatesSchema, zodFieldErrors } from "@/lib/validation";

async function guard(req: Request) {
  if (!assertSameOrigin(req)) return { error: json({ ok: false, error: "This action can only be taken from the SkilVantage site." }, 403) };
  const session = await sessionFromRequest(req);
  if (!session) return { error: json({ ok: false, error: "Sign in required." }, 401) };
  return { session };
}

export async function getMessageTemplates(req: Request) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const templates = await getStore().listMessageTemplates();
  return json({ ok: true, templates });
}

export async function putMessageTemplates(req: Request) {
  const access = await guard(req);
  if ("error" in access) return access.error;
  const body = await readJson(req);
  if (!body.ok) return json({ ok: false, error: body.error }, 400);
  const parsed = messageTemplatesSchema.safeParse(body.data);
  if (!parsed.success) return json({ ok: false, error: "Check the message.", fields: zodFieldErrors(parsed.error) }, 400);
  const seen = new Set<string>();
  for (const item of parsed.data) {
    if (seen.has(item.id)) return json({ ok: false, error: "Two messages share the same id." }, 400);
    seen.add(item.id);
  }
  const templates = await getStore().saveMessageTemplates(parsed.data);
  return json({ ok: true, templates });
}
