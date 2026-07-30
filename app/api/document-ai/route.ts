import { NextResponse } from "next/server";
import { extractDocument } from "@/lib/document/extract";
import { analyseDocument } from "@/lib/document/analyse";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json(
        {
          success: false,
          error: "No file uploaded",
        },
        { status: 400 }
      );
    }

    const extractedText = await extractDocument(file);

const analysis = await analyseDocument(extractedText);

return NextResponse.json({
  success: true,
  analysis,
});
  } catch (error) {
    console.error(error);

    return NextResponse.json(
      {
        success: false,
        error: "Document extraction failed",
      },
      { status: 500 }
    );
  }
}