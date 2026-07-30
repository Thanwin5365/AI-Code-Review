import { extractPdf } from "./pdf";
import { extractDocx } from "./docx";
import { extractTxt } from "./txt";

export async function extractDocument(file: File): Promise<string> {
  switch (file.type) {
    case "text/plain":
      return await extractTxt(file);

    case "application/pdf":
      return await extractPdf(file);

    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      return await extractDocx(file);

    default:
      throw new Error("Unsupported file type");
  }
}