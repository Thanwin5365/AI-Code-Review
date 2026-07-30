import mammoth from "mammoth";

export async function extractDocx(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());

  const result = await mammoth.extractRawText({
    buffer,
  });

  return result.value;
}