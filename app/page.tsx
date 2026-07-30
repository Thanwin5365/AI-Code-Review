"use client";
import HeroSlider from "../components/HeroSlider";
import Navbar from "@/components/Navbar";
import { useChat } from "@ai-sdk/react";
import { useState } from "react";

import Image from "next/image";
export default function Home() {
  const { messages, sendMessage, status } = useChat();
  const [input, setInput] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = input;
    setInput("");

    await sendMessage({
      text: userMessage,
    });

    setInput("");
  };
  return (
    <div
  className="min-h-screen bg-cover bg-center bg-no-repeat"
  style={{
    backgroundImage:
      "url('https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=1920&q=80')",
  }}

    >
      {/* Floating Logo */}
      <Image
        src="/logo.png"
        alt="Alpha Data Logo"
        width={70}
        height={70}
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 cursor-pointer rounded-full border-2 border-cyan-400 shadow-[0_0_25px_rgba(34,211,238,0.8)] hover:scale-110 transition"
      />
      <HeroSlider />
      {/* ================= OUR SERVICES ================= */}

      <section className="w-full px-10 py-24 text-white">
        <h2 className="text-5xl font-bold text-center text-cyan-300">
          Our Services
        </h2>

        <p className="mt-4 text-center text-gray-300 text-lg">
          Driving innovation through intelligent digital solutions.
        </p>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* AI */}
          <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-cyan-400/20 p-8 hover:scale-105 hover:border-cyan-400 transition duration-300 shadow-xl">
            <div className="text-6xl text-center">🤖</div>

            <h3 className="mt-6 text-2xl font-bold text-cyan-300 text-center">
              Artificial Intelligence
            </h3>

            <p className="mt-4 text-gray-300 text-center leading-7">
              Build intelligent AI assistants, automate workflows, and enhance
              business decisions with advanced AI solutions.
            </p>
          </div>

          {/* Cloud */}
          <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-cyan-400/20 p-8 hover:scale-105 hover:border-cyan-400 transition duration-300 shadow-xl">
            <div className="text-6xl text-center">☁️</div>

            <h3 className="mt-6 text-2xl font-bold text-cyan-300 text-center">
              Cloud Solutions
            </h3>

            <p className="mt-4 text-gray-300 text-center leading-7">
              Secure, scalable cloud infrastructure for modern enterprises with
              improved reliability and performance.
            </p>
          </div>

          {/* Security */}
          <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-cyan-400/20 p-8 hover:scale-105 hover:border-cyan-400 transition duration-300 shadow-xl">
            <div className="text-6xl text-center">🔒</div>

            <h3 className="mt-6 text-2xl font-bold text-cyan-300 text-center">
              Cyber Security
            </h3>

            <p className="mt-4 text-gray-300 text-center leading-7">
              Protect critical systems and sensitive business information with
              enterprise-grade security services.
            </p>
          </div>

          {/* Analytics */}
          <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-cyan-400/20 p-8 hover:scale-105 hover:border-cyan-400 transition duration-300 shadow-xl">
            <div className="text-6xl text-center">📊</div>

            <h3 className="mt-6 text-2xl font-bold text-cyan-300 text-center">
              Data Analytics
            </h3>

            <p className="mt-4 text-gray-300 text-center leading-7">
              Transform raw business data into meaningful insights for smarter,
              faster decision-making.
            </p>
          </div>
        </div>
      </section>
      {/* Chatbot */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="relative w-[90%] max-w-5xl h-[85vh] rounded-3xl bg-black/70 backdrop-blur-md border border-white/20 p-8 shadow-2xl text-white">
            {/* Close Button */}
            <button
              onClick={() => setIsOpen(false)}
              className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 hover:bg-cyan-500 flex items-center justify-center"
            >
              ✕
            </button>

            <div className="flex flex-col items-center mb-8">
              <h1 className="text-5xl font-extrabold text-cyan-300">
                Alpha Data
              </h1>

              <h2 className="mt-3 text-3xl font-bold text-white">
                Welcome to Alpha Data AI World
              </h2>

              <p className="mt-2 text-lg tracking-[5px] uppercase text-gray-300">
                You Can Ask Anything
              </p>
            </div>

            <div className="h-96 overflow-y-auto rounded-2xl border border-cyan-400/30 bg-black/40 p-5 mb-6">
              {messages.length === 0 ? (
                <p className="text-gray-500">
                  Chat messages will appear here...
                </p>
              ) : (
                messages.map((message) => (
                  <div key={message.id} className="mb-3">
                    <strong>{message.role === "user" ? "You" : "AI"}:</strong>{" "}
                    {message.parts
                      ?.filter((part) => part.type === "text")
                      .map((part, index) => (
                        <span key={index}>{part.text}</span>
                      ))}
                  </div>
                ))
              )}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Ask something..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleSend();
                  }
                }}
                className="flex-1 border rounded p-2"
              />
              <button
                onClick={handleSend}
                disabled={status === "streaming" || status === "submitted"}
                className="flex-1 rounded-xl bg-white/10 border border-cyan-300/40 p-4 text-white disabled:opacity-50"
              >
                {status === "streaming" || status === "submitted"
                  ? "Thinking..."
                  : "Send"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
