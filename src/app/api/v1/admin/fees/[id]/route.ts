import { deleteFeePayment, patchFee } from "@/lib/handlers/classroom";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const PATCH = patchFee;
export const DELETE = deleteFeePayment;
