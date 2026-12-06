import { NextResponse } from "next/server";
import {
  parseJsonBody,
  serverErrorResponse,
  validationErrorResponse,
} from "@/lib/api-response";
import { uuidSchema } from "@/lib/validators/common";
import { updateProjectSchema } from "@/lib/validators/projects";
import { deleteProject, updateProject } from "@/services/projects.service";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return validationErrorResponse(parsedId.error);
  }

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsedBody = updateProjectSchema.safeParse(body.data);
  if (!parsedBody.success) {
    return validationErrorResponse(parsedBody.error);
  }

  try {
    const project = await updateProject(parsedId.data, parsedBody.data);
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ project });
  } catch (err) {
    return serverErrorResponse(err, "Failed to update project");
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) {
    return validationErrorResponse(parsedId.error);
  }

  try {
    const deleted = await deleteProject(parsedId.data);
    if (!deleted) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true, id: parsedId.data });
  } catch (err) {
    return serverErrorResponse(err, "Failed to delete project");
  }
}
