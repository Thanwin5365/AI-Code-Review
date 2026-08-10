"use client";

import { useState } from "react";
import MessageList from "./MessageList";
import ChatInput from "./ChatInput";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

import { Dispatch, SetStateAction } from "react";

type ChatProps = {
  documentText: string;
  setDocumentText: Dispatch<SetStateAction<string>>;
  setFile: Dispatch<SetStateAction<File | null>>;
  setDocuments: Dispatch<SetStateAction<any[]>>;
};

export default function Chat({
  documentText,
  setDocumentText,
  setFile,
  setDocuments,
}: ChatProps){
  console.log("Props:", {
  documentText,
  setDocumentText,
});
  console.log("CHAT documentText:", documentText);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content:
        "Hello! Ask me anything about your document or any general question.",
    },
  ]);

  async function handleSend(message: string) {
  const updatedMessages = [
    ...messages,
    {
      role: "user" as const,
      content: message,
    },
  ];

  setMessages(updatedMessages);

  try {
    console.log("Sending document to API:");
    console.log("documentText before sending:", documentText);
    console.log("Length:", documentText.length);

    const response = await fetch("/api/assistant", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: updatedMessages,
        documentText,
      }),
    });

      const data = await response.json();

      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: data.answer,
        },
      ]);
    } catch (error) {
      console.error(error);

      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: "Sorry, something went wrong.",
        },
      ]);
    }
  }
console.log("Chat setDocumentText:", setDocumentText);
 console.log("Passing to ChatInput:", typeof setDocumentText);
  return (
  <div className="mx-auto mt-12 w-full max-w-5xl rounded-3xl overflow-hidden bg-white shadow-2xl">

    {/* Header */}
    <div className="border-b border-gray-200 px-10 py-7">
      <h2 className="text-2xl font-bold text-gray-900">
        🔥 THIS IS MY CHAT COMPONENT
      </h2>
    </div>

    {/* Chat Messages */}
    <div className="h-[420px] overflow-y-auto bg-[#F5F7FA] px-10 py-8">
      <MessageList messages={messages} />
    </div>

    {/* Input */}
    <div className="border-t border-gray-200 bg-white px-8 py-6">
      <ChatInput
        onSend={handleSend}
        onDocumentExtracted={setDocumentText}
        setFile={setFile}
        setDocuments={setDocuments}
      />
    </div>

  </div>
);
}
