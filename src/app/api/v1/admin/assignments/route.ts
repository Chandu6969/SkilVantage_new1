import { deleteAssignments, editAssignments, postAssignment } from "@/lib/handlers/classroom";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const POST = postAssignment;
export const DELETE = deleteAssignments;
export const PATCH = editAssignments;
