import { NextResponse } from "next/server";
import mammoth from "mammoth";
import pdfParse from "pdf-parse-new";
import { analyseResume } from "@/lib/resume/analyse";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();

    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json(
        {
          error: "No file uploaded",
        },
        {
          status: 400,
        }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    let extractedText = "";
    let analysis: any = null;

    // PDF
    if (file.type === "application/pdf") {
      const pdf = await pdfParse(buffer);

      extractedText = pdf.text;
    }

    // DOC / DOCX
    else {
      const result = await mammoth.extractRawText({
        buffer,
      });

      extractedText = result.value;
    }

    // Gemini Resume Analysis
    analysis = await analyseResume(extractedText);
    console.log("Gemini Analysis:", analysis);

    return NextResponse.json({
      success: true,
      extractedText,
      analysis,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
    });

  } catch (err) {
    console.error(err);

    return NextResponse.json(
      {
        error: "Resume extraction failed",
      },
      {
        status: 500,
      }
    );
  }
}