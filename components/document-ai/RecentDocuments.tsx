"use client";

import { DocumentFile } from "@/types/document";

interface RecentDocumentsProps {
  documents: DocumentFile[];
}

export default function RecentDocuments({
  documents,
}: RecentDocumentsProps) {
  return (
    <div className="mt-6 rounded-xl bg-[#111827] p-5">
      <h2 className="text-xl font-semibold text-white mb-4">
        Recent Documents
      </h2>

      {documents.length === 0 ? (
        <p className="text-gray-400">
          No documents uploaded yet.
        </p>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between rounded-lg bg-[#1F2937] p-3"
            >
              <div>
                <p className="text-white font-medium">
                  📄 {doc.name}
                </p>

                <p className="text-sm text-gray-400">
                  {(doc.size / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>

              <span className="text-green-400 text-sm">
                {doc.status}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}