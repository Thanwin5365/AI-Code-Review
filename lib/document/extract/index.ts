import { extractPdf } from "./pdf";
import { extractDocx } from "./docx";
import { extractTxt } from "./txt";

export interface ExtractedDocumentPage {
  pageNumber: number;
  text: string;
}

export interface ExtractedDocument {
  text: string;
  filename: string;
  pages: ExtractedDocumentPage[];
}

export async function extractDocument(
  file: File
): Promise<ExtractedDocument> {
  switch (file.type) {
    case "text/plain": {
      const text = await extractTxt(file);

      return {
        text,
        filename: file.name,
        pages: [
          {
            pageNumber: 1,
            text,
          },
        ],
      };
    }

    case "application/pdf": {
      return await extractPdf(file);
    }

    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
      const text = await extractDocx(file);

      return {
        text,
        filename: file.name,
        pages: [
          {
            pageNumber: 1,
            text,
          },
        ],
      };
    }

    default:
      throw new Error("Unsupported file type");
  }
}