"use client";

import { useRef } from "react";

interface UploadBoxProps {
  onFileSelect: (file: File) => void;
}

export default function UploadBox({ onFileSelect }: UploadBoxProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="rounded-2xl bg-[#111827] p-6">
      <h2 className="text-2xl font-semibold text-white mb-6">
        Upload Document
      </h2>

      <div className="border-2 border-dashed border-cyan-500 rounded-xl p-10 text-center">
        <div className="text-6xl mb-4">📄</div>

        <h3 className="text-white text-xl font-semibold">
          Drag & Drop your document
        </h3>

        <p className="text-gray-400 mt-2">Upload PDF, DOCX or TXT files</p>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-6 bg-cyan-500 hover:bg-cyan-600 text-black font-semibold px-6 py-2 rounded-lg"
        >
          Browse Files
        </button>

        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.txt"
          hidden
          onChange={async (e) => {
            console.log("STEP 1");

            if (!e.target.files?.length) return;

            console.log("STEP 2");

            const selectedFile = e.target.files[0];

            onFileSelect(selectedFile);

            console.log("STEP 3");

            const formData = new FormData();
            formData.append("file", selectedFile);

            console.log("STEP 4");

            const response = await fetch("/api/document-ai", {
              method: "POST",
              body: formData,
            });

            console.log("STEP 5");

            console.log("STEP 5");
            console.log("Status:", response.status);

            const responseText = await response.text();

            console.log("Response:");
            console.log(responseText);
          }}
        />
      </div>

      <div className="mt-5 text-gray-400">
        ✅ Supported: PDF, DOCX, TXT
        <br />
        📦 Maximum Size: 20 MB
      </div>
    </div>
  );
}
