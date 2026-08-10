"use client";

import { useRef } from "react";

interface UploadBoxProps {
  onFileSelect: (file: File) => void;
  onDocumentExtracted: (text: string) => void;
}

export default function UploadBox({
  onFileSelect,
  onDocumentExtracted,
}: UploadBoxProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
  <>
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      className="w-10 h-10 rounded-full border border-gray-600 hover:bg-gray-700 flex items-center justify-center text-2xl"
    >
      +
    </button>

    <input
      ref={inputRef}
      type="file"
      accept=".pdf,.docx,.txt"
      hidden
      onChange={async (e) => {
        if (!e.target.files?.length) return;

        const selectedFile = e.target.files[0];

        onFileSelect(selectedFile);

        const formData = new FormData();
        formData.append("file", selectedFile);

        const response = await fetch("/api/document-ai", {
          method: "POST",
          body: formData,
        });

        const data = await response.json();

        onDocumentExtracted(data.extractedText);

        console.log(data);
      }}
    />
  </>
);
}
