export async function extractPdf(file: File): Promise<string> {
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
    console.error("Python PDF service error:", responseText);

    throw new Error(
      `Python PDF extraction failed: ${responseText}`
    );
  }

  let data;

  try {
    data = JSON.parse(responseText);
  } catch (error) {
    console.error("Python returned invalid JSON:");
    console.error(responseText);

    throw new Error(
      "Python PDF service returned invalid JSON."
    );
  }

  if (!data.success || !data.text) {
    throw new Error(
      data.error || "No text extracted from PDF"
    );
  }

  return data.text;
}