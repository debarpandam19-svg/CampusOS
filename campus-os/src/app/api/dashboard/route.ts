import { NextResponse } from "next/server";
import { serverErrorResponse } from "@/lib/api-response";
import { getDashboardOverview } from "@/services/dashboard.service";

export async function GET() {
  try {
    const dashboard = await getDashboardOverview();
    return NextResponse.json({ dashboard });
  } catch (err) {
    return serverErrorResponse(err, "Failed to load dashboard overview");
  }
}
