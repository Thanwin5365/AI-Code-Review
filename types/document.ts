export interface DocumentFile {
  id: string;
  name: string;
  size: number;
  type: string;
  uploadedAt: string;
  status: "Waiting" | "Processing" | "Completed";
}