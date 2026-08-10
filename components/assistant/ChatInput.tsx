"use client";

import { useRef, useState } from "react";

type ChatInputProps = {
  onSend: (message: string) => void;
  onDocumentExtracted: (text: string) => void;
  setFile: React.Dispatch<React.SetStateAction<File | null>>;
  setDocuments: React.Dispatch<React.SetStateAction<any[]>>;
};

export default function ChatInput({
  onSend,
  onDocumentExtracted,
  setFile,
  setDocuments,
}: ChatInputProps) {
  const [message, setMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleSend() {
    if (!message.trim()) return;

    onSend(message);
    setMessage("");
  }

  return (
    <div className="flex items-center gap-4">

      {/* Upload Button */}
      <button
        onClick={() => fileInputRef.current?.click()}
        className="flex h-14 w-14 items-center justify-center rounded-full border border-gray-300 bg-white text-3xl text-gray-600 transition hover:bg-gray-100"
      >
        +
      </button>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.txt"
        hidden
        onChange={async (e) => {
          if (!e.target.files?.length) return;

          const file = e.target.files[0];
          setFile(file);

          const formData = new FormData();
          formData.append("file", file);

          const response = await fetch("/api/document-ai", {
            method: "POST",
            body: formData,
          });

          const data = await response.json();

          if (!response.ok) {
            alert(data.error || "Upload failed");
            return;
          }

          onDocumentExtracted(data.extractedText);

          setDocuments([
            {
              name: file.name,
              size: file.size,
              status: "Completed",
            },
          ]);
        }}
      />

      {/* Input */}
      <input
        type="text"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") handleSend();
        }}
        placeholder="Ask something..."
        className="h-14 flex-1 rounded-xl border border-gray-300 bg-[#F3F4F6] px-6 text-lg text-gray-900 outline-none focus:border-cyan-500"
      />

      {/* Send */}
      <button
        onClick={handleSend}
        className="h-14 rounded-xl bg-cyan-500 px-10 text-lg font-semibold text-white transition hover:bg-cyan-600"
      >
        Send
      </button>
    </div>
  );
}