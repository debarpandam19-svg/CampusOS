import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { requireAuthenticatedUser } from "@/lib/supabase/server";
import {
  createProjectSchema,
  listProjectsQuerySchema,
} from "@/lib/validators/projects";
import {
  createProject,
  listProjectsWithMilestones,
} from "@/services/projects.service";

export async function GET(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const { searchParams } = new URL(request.url);
    const parsedQuery = listProjectsQuerySchema.safeParse({
      status: searchParams.get("status") ?? undefined,
    });
    if (!parsedQuery.success) {
      return validationErrorResponse(parsedQuery.error);
    }

    const projects = await listProjectsWithMilestones(
      supabase,
      parsedQuery.data.status
    );
    return NextResponse.json({ projects });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load projects");
  }
}

export async function POST(request: Request) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = createProjectSchema.safeParse(body.data);
    if (!parsed.success) {
      return validationErrorResponse(parsed.error);
    }

    const project = await createProject(supabase, parsed.data);
    return NextResponse.json({ project }, { status: 201 });
  } catch (err) {
    return serverErrorResponse(err, "Failed to create project");
  }
}
