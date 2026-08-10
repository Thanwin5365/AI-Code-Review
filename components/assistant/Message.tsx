"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type Props = {
  role: "user" | "assistant";
  content: string;
};

export default function Message({ role, content }: Props) {
  return (
    <div
      className={`flex mb-6 ${
        role === "user" ? "justify-end" : "justify-start"
      }`}
    >
      <div
        className={`max-w-[75%] rounded-2xl px-6 py-4 shadow-sm ${
          role === "user"
            ? "bg-cyan-500 text-white"
            : "bg-[#F3F4F6] text-gray-900 border border-gray-200"
        }`}
      >
        <div className="text-[16px] leading-8 whitespace-pre-wrap">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              p: ({ children }) => (
                <p className="mb-3 last:mb-0">{children}</p>
              ),
              ul: ({ children }) => (
                <ul className="list-disc ml-5 mb-3">{children}</ul>
              ),
              ol: ({ children }) => (
                <ol className="list-decimal ml-5 mb-3">{children}</ol>
              ),
              code: ({ children }) => (
                <code className="rounded bg-gray-200 px-1 py-0.5 text-black">
                  {children}
                </code>
              ),
            }}
          >
            {content}
          </ReactMarkdown>
        </div>
      </div>
    </div>
  );
}