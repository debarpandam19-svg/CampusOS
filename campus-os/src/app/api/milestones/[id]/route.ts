import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validators/common";
import { updateMilestoneSchema } from "@/lib/validators/projects";
import {
  deleteMilestone,
  updateMilestone,
} from "@/services/projects.service";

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

    const parsedBody = updateMilestoneSchema.safeParse(body.data);
    if (!parsedBody.success) {
      return validationErrorResponse(parsedBody.error);
    }

    const milestone = await updateMilestone(
      supabase,
      parsedId.data,
      parsedBody.data
    );
    if (!milestone) {
      return NextResponse.json(
        { error: "Milestone not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ milestone });
  } catch (err) {
    return serverErrorResponse(err, "Failed to update milestone");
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

    const deleted = await deleteMilestone(supabase, parsedId.data);
    if (!deleted) {
      return NextResponse.json(
        { error: "Milestone not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({ deleted: true, id: parsedId.data });
  } catch (err) {
    return serverErrorResponse(err, "Failed to delete milestone");
  }
}
