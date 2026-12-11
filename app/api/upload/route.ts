import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const file = formData.get("file") as File;

    if (file.size > 10 * 1024 * 1024) {
  console.log("Large file uploaded");
}

    return NextResponse.json({
      success: true,
      name: file.name,
      type: file.type,
      size: file.size,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: "Upload failed",
      },
      { status: 500 }
    );
  }
}