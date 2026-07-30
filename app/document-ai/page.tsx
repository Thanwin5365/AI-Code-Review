"use client";
import RecentDocuments from "@/components/document-ai/RecentDocuments";
import { DocumentFile } from "@/types/document";
import ProcessingSteps from "@/components/document-ai/ProcessingSteps";
import { useState } from "react";
import UploadBox from "@/components/document-ai/UploadBox";

export default function DocumentAI() {
  const [file, setFile] = useState<File | null>(null);
const [documents, setDocuments] = useState<DocumentFile[]>([]);
const handleFileSelect = (selectedFile: File) => {
  setFile(selectedFile);

  const newDocument: DocumentFile = {
    id: crypto.randomUUID(),
    name: selectedFile.name,
    size: selectedFile.size,
    type: selectedFile.type,
    uploadedAt: new Date().toISOString(),
    status: "Waiting",
  };

  setDocuments((prev) => [newDocument, ...prev]);
};
  return (
    <div className="min-h-screen bg-[#0B1220] text-white p-10">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <div className="mb-10">
          <h1 className="text-5xl font-bold text-cyan-400">
            Alpha Data AI Document Intelligence
          </h1>

          <p className="text-gray-400 mt-2">
            Upload a document and let AI analyse it.
          </p>
        </div>

        {/* Main Layout */}
        <div className="grid grid-cols-3 gap-8">

          {/* Left Side */}
          <UploadBox onFileSelect={handleFileSelect} />

          {/* Right Side */}
          <div className="col-span-2 rounded-2xl bg-[#111827] p-6">

            <h2 className="text-2xl font-semibold mb-6">
              Document Information
            </h2>

            {!file ? (
              <div className="text-gray-400">
                No document uploaded yet.
              </div>
            ) : (
              <div className="space-y-3">

                <div>
                  <span className="font-semibold">Name:</span>{" "}
                  {file.name}
                </div>

                <div>
                  <span className="font-semibold">Size:</span>{" "}
                  {(file.size / 1024 / 1024).toFixed(2)} MB
                </div>

                <div>
                  <span className="font-semibold">Type:</span>{" "}
                  {file.type || "Unknown"}
                </div>

                <ProcessingSteps uploaded={file !== null} />
                <RecentDocuments documents={documents} />

              </div>
            )}

          </div>

        </div>

      </div>
    </div>
  );
}