import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    service: "campus-os",
    timestamp: new Date().toISOString(),
  });
}
