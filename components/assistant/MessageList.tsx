"use client";

import Message from "./Message";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type MessageListProps = {
  messages: ChatMessage[];
};

export default function MessageList({
  messages,
}: MessageListProps) {
  return (
    <div className="space-y-4">
      {messages.map((message, index) => (
        <Message
          key={index}
          role={message.role}
          content={message.content}
        />
      ))}
    </div>
  );
}