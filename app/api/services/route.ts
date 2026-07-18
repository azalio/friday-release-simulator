import { NextRequest, NextResponse } from "next/server";
import { isDatabaseAvailable } from "@/lib/db";
import { getAllServices, createService, deleteService } from "@/lib/models";
import { mockServices } from "@/lib/mock-data";

export async function GET() {
  const dbAvailable = await isDatabaseAvailable();

  if (dbAvailable) {
    try {
      const services = await getAllServices();
      return NextResponse.json(services);
    } catch (error) {
      console.error("Failed to fetch services:", error);
      return NextResponse.json(
        { error: "Failed to fetch data from DynamoDB" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json(mockServices);
}

export async function POST(request: NextRequest) {
  const dbAvailable = await isDatabaseAvailable();

  if (!dbAvailable) {
    return NextResponse.json(
      { error: "The database is unavailable in static mode" },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();

    if (!body.name || !body.status) {
      return NextResponse.json(
        { error: "The name and status fields are required" },
        { status: 400 }
      );
    }

    const service = await createService({
      id: crypto.randomUUID(),
      name: body.name,
      description: body.description || "",
      status: body.status,
      url: body.url || undefined,
    });

    return NextResponse.json(service, { status: 201 });
  } catch (error) {
    console.error("Failed to create service:", error);
    return NextResponse.json(
      { error: "Failed to create service" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const dbAvailable = await isDatabaseAvailable();

  if (!dbAvailable) {
    return NextResponse.json(
      { error: "The database is unavailable in static mode" },
      { status: 503 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "The id parameter is required" },
        { status: 400 }
      );
    }

    await deleteService(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete service:", error);
    return NextResponse.json(
      { error: "Failed to delete service" },
      { status: 500 }
    );
  }
}
