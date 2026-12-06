import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validators/common";
import { updateSubjectSchema } from "@/lib/validators/learning";
import { deleteSubject, updateSubject } from "@/services/learning.service";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return validationErrorResponse(parsedId.error);
    }

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsedBody = updateSubjectSchema.safeParse(body.data);
    if (!parsedBody.success) {
      return validationErrorResponse(parsedBody.error);
    }

    const subject = await updateSubject(
      supabase,
      parsedId.data,
      parsedBody.data
    );
    if (!subject) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }
    return NextResponse.json({ subject });
  } catch (err) {
    return serverErrorResponse(err, "Failed to update subject");
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return validationErrorResponse(parsedId.error);
    }

    const deleted = await deleteSubject(supabase, parsedId.data);
    if (!deleted) {
      return NextResponse.json({ error: "Subject not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, id: parsedId.data });
  } catch (err) {
    return serverErrorResponse(err, "Failed to delete subject");
  }
}
