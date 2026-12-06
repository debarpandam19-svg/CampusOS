import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validators/common";
import { createMilestoneSchema } from "@/lib/validators/projects";
import {
  createMilestone,
  listMilestones,
  ProjectNotFoundError,
} from "@/services/projects.service";

export async function GET(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const { searchParams } = new URL(request.url);
    const projectIdParam = searchParams.get("project_id");

    let projectId: string | undefined;
    if (projectIdParam !== null) {
      const parsedId = uuidSchema.safeParse(projectIdParam);
      if (!parsedId.success) {
        return validationErrorResponse(parsedId.error);
      }
      projectId = parsedId.data;
    }

    const milestones = await listMilestones(supabase, projectId);
    return NextResponse.json({ milestones });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load milestones");
  }
}

export async function POST(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = createMilestoneSchema.safeParse(body.data);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const milestone = await createMilestone(supabase, parsed.data);
    return NextResponse.json({ milestone }, { status: 201 });
  } catch (err) {
    if (err instanceof ProjectNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    return serverErrorResponse(err, "Failed to create milestone");
  }
}
