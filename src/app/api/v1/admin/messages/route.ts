import { getMessageTemplates, putMessageTemplates } from "@/lib/handlers/messages";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = getMessageTemplates;
export const PUT = putMessageTemplates;
