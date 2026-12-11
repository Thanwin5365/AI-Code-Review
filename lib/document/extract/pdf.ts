export interface ExtractedPdfPage {
  pageNumber: number;
  text: string;
}

export interface ExtractedPdf {
  text: string;
  filename: string;
  pages: ExtractedPdfPage[];
}

export async function extractPdf(
  file: File
): Promise<ExtractedPdf> {
  const formData = new FormData();

  formData.append("file", file);

  const response = await fetch(
    "http://127.0.0.1:8000/extract/pdf",
    {
      method: "POST",
      body: formData,
    }
  );

  const responseText = await response.text();

  console.log("Python PDF response:");
  console.log(responseText);

  if (!response.ok) {
    throw new Error(
      `Python PDF extraction failed: ${responseText}`
    );
  }

  let data;

  try {
    data = JSON.parse(responseText);
  } catch {
    throw new Error(
      "Python PDF service returned invalid JSON."
    );
  }

  if (!data.success || !data.text) {
    throw new Error(
      data.error || "No text extracted from PDF"
    );
  }

  return {
    text: data.text,
    filename: data.filename,
    pages: data.pageData.map(
      (page: { page: number; text: string }) => ({
        pageNumber: page.page,
        text: page.text,
      })
    ),
  };
}