export async function extractTxt(file: File) {
  return await file.text();
}