"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  MessageSquare,
  Mic,
  Send,
  Loader2,
  CheckCircle2,
  Clock,
  User,
  Bot,
  Sparkles,
  Award,
  TrendingUp,
  Calendar,
  Check,
  X,
  ChevronRight,
  ChevronLeft,
  AlertCircle,
  FileText,
  Star,
  Target,
  Brain,
  Zap,
  Crown,
  BarChart3,
  ThumbsUp,
  TrendingDown,
} from "lucide-react";

// ============================================
// TYPES
// ============================================

type Question = {
  id: number;
  text: string;
  answered: boolean;
  answer?: string;
  feedback?: string;
};

// ============================================
// COMPONENT
// ============================================

export default function InterviewPage() {
  const router = useRouter();

  const [resume, setResume] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [history, setHistory] = useState("");
  const [loading, setLoading] = useState(false);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [finished, setFinished] = useState(false);
  const [finalReport, setFinalReport] = useState("");
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [answers, setAnswers] = useState<Question[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [isTyping, setIsTyping] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // ============================================
  // TIMER
  // ============================================

  useEffect(() => {
    if (!finished && startTime) {
      const interval = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime.getTime()) / 1000));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [finished, startTime]);

  // ============================================
  // INITIALIZE INTERVIEW
  // ============================================

  useEffect(() => {
    const storedResume = localStorage.getItem("resume");
    if (!storedResume) {
      alert("Please upload your resume first.");
      router.push("/resume-ai");
      return;
    }
    setResume(storedResume);
    setStartTime(new Date());
    loadQuestion(1, "", "");
  }, []);

  // ============================================
  // AUTO-RESIZE TEXTAREA
  // ============================================

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [answer]);

  // ============================================
  // LOAD QUESTION
  // ============================================

  async function loadQuestion(
    currentQuestion: number,
    previousAnswer: string,
    history: string
  ) {
    try {
      setLoading(true);
      setIsTyping(true);

      const response = await fetch("/api/interview-chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          resume,
          answer: previousAnswer,
          history,
          questionNumber: currentQuestion,
        }),
      });

      const data = await response.json();

      setIsTyping(false);

      if (currentQuestion > 5) {
        setFinished(true);
        setFinalReport(data.reply);
      } else {
        setQuestion(data.reply);
        // Add to answers array
        if (previousAnswer) {
          setAnswers((prev) => [
            ...prev,
            {
              id: currentQuestion - 1,
              text: data.reply,
              answered: true,
              answer: previousAnswer,
            },
          ]);
        }
      }
    } catch {
      setIsTyping(false);
      alert("Something went wrong. Please try again.");
    }
    setLoading(false);
  }

  // ============================================
  // NEXT QUESTION
  // ============================================

  async function nextQuestion() {
    if (!answer.trim()) return;

    if (questionNumber === 5) {
      // Final question
      const finalHistory =
        history +
        `
Question ${questionNumber}
${question}
Answer
${answer}
`;

      setHistory(finalHistory);
      setAnswers((prev) => [
        ...prev,
        {
          id: questionNumber,
          text: question,
          answered: true,
          answer: answer,
        },
      ]);

      await loadQuestion(6, answer, finalHistory);
      return;
    }

    const next = questionNumber + 1;
    setQuestionNumber(next);

    const newHistory =
      history +
      `
Question ${questionNumber}
${question}
Answer
${answer}
`;

    setHistory(newHistory);
    setAnswers((prev) => [
      ...prev,
      {
        id: questionNumber,
        text: question,
        answered: true,
        answer: answer,
      },
    ]);

    await loadQuestion(next, answer, newHistory);
    setAnswer("");
  }

  // ============================================
  // KEYBOARD SHORTCUTS
  // ============================================

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      nextQuestion();
    }
  };

  // ============================================
  // FORMAT TIME
  // ============================================

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // ============================================
  // GET PROGRESS
  // ============================================

  const progress = ((questionNumber - 1) / 5) * 100;

  return (
    <main className="min-h-screen bg-[#050B16] text-white overflow-hidden">

      {/* ================= PREMIUM BACKGROUND ================= */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-0 h-[600px] w-[600px] -translate-x-1/2 rounded-full bg-cyan-500/10 blur-[150px]" />
        <div className="absolute -left-60 bottom-0 h-[500px] w-[500px] rounded-full bg-purple-500/5 blur-[120px]" />
        <div className="absolute -right-60 top-40 h-[500px] w-[500px] rounded-full bg-green-500/5 blur-[120px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(34,211,238,0.03)_1px,transparent_1px)] bg-[size:40px_40px]" />
      </div>

      {/* ================= HEADER ================= */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 border-b border-cyan-500/20 bg-[#0B1220]/80 backdrop-blur-xl px-6 py-4"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-6">
            <Link
              href="/resume-ai"
              className="group flex items-center gap-2 text-cyan-400 hover:text-cyan-300 transition-colors"
            >
              <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
              <span className="font-medium">Back</span>
            </Link>
            <div className="h-6 w-px bg-cyan-500/20" />
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-500">
                <Brain className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">
                  AI Technical Interview
                </h1>
                <p className="text-xs text-gray-400">Powered by Gemini AI</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/20">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs text-gray-400">Online</span>
            </div>
            {!finished && startTime && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-purple-500/10 border border-purple-500/20">
                <Clock className="w-3 h-3 text-purple-400" />
                <span className="text-xs text-gray-300">{formatTime(elapsedTime)}</span>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* ================= MAIN CONTENT ================= */}
      <div className="relative z-10 max-w-5xl mx-auto px-4 py-8">
        
        {/* ================= INTERVIEW CARD ================= */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="rounded-3xl bg-gradient-to-br from-gray-900/50 to-gray-800/30 backdrop-blur-xl border border-cyan-500/20 overflow-hidden shadow-2xl shadow-cyan-500/5"
        >
          {!finished ? (
            // ================= ACTIVE INTERVIEW =================
            <div className="p-6 md:p-8">
              
              {/* Progress Section */}
              <div className="mb-8">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-cyan-500/20">
                      <Target className="w-5 h-5 text-cyan-400" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold text-cyan-400">
                        Question {questionNumber} / 5
                      </h2>
                      <p className="text-sm text-gray-400">
                        {questionNumber === 1 ? "First question" :
                         questionNumber === 5 ? "Final question" :
                         `${questionNumber - 1} answered, ${6 - questionNumber} remaining`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-gray-400">
                      {Math.round(progress)}%
                    </span>
                    <div className="w-24 h-2 bg-gray-700 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${progress}%` }}
                        transition={{ duration: 0.5 }}
                      />
                    </div>
                  </div>
                </div>

                {/* Progress Dots */}
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((num) => (
                    <div
                      key={num}
                      className={`flex-1 h-1 rounded-full transition-all duration-300 ${
                        num < questionNumber
                          ? "bg-gradient-to-r from-cyan-500 to-blue-500"
                          : num === questionNumber
                          ? "bg-cyan-500/50 animate-pulse"
                          : "bg-gray-700"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Question Display */}
              <motion.div
                key={questionNumber}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="rounded-2xl bg-gradient-to-br from-[#1B2435] to-[#0F172A] border border-cyan-500/10 p-6 mb-6"
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-xl bg-cyan-500/20 flex-shrink-0">
                    <Bot className="w-5 h-5 text-cyan-400" />
                  </div>
                  <div className="flex-1">
                    <p className="text-xs text-cyan-400/60 mb-2">AI Interviewer</p>
                    {isTyping ? (
                      <div className="flex items-center gap-2 py-2">
                        <div className="flex gap-1">
                          <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                          <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                          <span className="w-2 h-2 bg-cyan-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                        </div>
                        <span className="text-sm text-gray-400">Generating question...</span>
                      </div>
                    ) : (
                      <p className="text-lg leading-relaxed text-white">
                        {question}
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>

              {/* Answer Input */}
              <div className="space-y-4">
                <div className="relative">
                  <textarea
                    ref={textareaRef}
                    rows={6}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Type your answer here... (Shift+Enter for new line, Enter to submit)"
                    className="w-full rounded-2xl bg-[#0F172A] border border-gray-700 p-5 outline-none resize-none transition-all duration-300 focus:border-cyan-500/50 focus:ring-2 focus:ring-cyan-500/20 text-gray-300 placeholder-gray-500"
                    disabled={loading || isTyping}
                  />
                  
                  {/* Character Counter */}
                  <div className="absolute bottom-4 right-4 text-xs text-gray-500">
                    {answer.length} characters
                  </div>
                </div>

                {/* Quick Tips */}
                <div className="flex flex-wrap gap-2 text-xs text-gray-400">
                  <span className="flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-cyan-400" />
                    Be specific
                  </span>
                  <span className="w-px h-3 bg-gray-700" />
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-cyan-400" />
                    Take your time
                  </span>
                  <span className="w-px h-3 bg-gray-700" />
                  <span className="flex items-center gap-1">
                    <Target className="w-3 h-3 text-cyan-400" />
                    Show experience
                  </span>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row gap-3 justify-between items-center pt-2">
                  <button
                    onClick={() => setShowHistory(!showHistory)}
                    className="text-sm text-gray-400 hover:text-cyan-400 transition-colors flex items-center gap-2"
                  >
                    <MessageSquare className="w-4 h-4" />
                    {showHistory ? "Hide Previous Answers" : "View Previous Answers"}
                  </button>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={nextQuestion}
                    disabled={loading || isTyping || !answer.trim()}
                    className="flex items-center gap-2 px-8 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-semibold transition-all duration-300 hover:shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none group"
                  >
                    {loading || isTyping ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Processing...
                      </>
                    ) : questionNumber === 5 ? (
                      <>
                        Finish Interview
                        <CheckCircle2 className="w-4 h-4 group-hover:scale-110 transition-transform" />
                      </>
                    ) : (
                      <>
                        Next Question
                        <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </>
                    )}
                  </motion.button>
                </div>

                {/* Answer History */}
                <AnimatePresence>
                  {showHistory && answers.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden mt-4"
                    >
                      <div className="rounded-2xl bg-[#0F172A] border border-gray-700 p-4 max-h-64 overflow-y-auto scrollbar-thin scrollbar-thumb-cyan-500/20 scrollbar-track-transparent">
                        <h3 className="text-sm font-semibold text-cyan-400 mb-3">Previous Answers</h3>
                        <div className="space-y-4">
                          {answers.map((item, index) => (
                            <div key={index} className="border-b border-gray-800 last:border-0 pb-3 last:pb-0">
                              <p className="text-xs text-gray-400">Q{item.id}: {item.text.slice(0, 50)}...</p>
                              <p className="text-sm text-gray-300 mt-1">{item.answer}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          ) : (
            // ================= COMPLETED INTERVIEW =================
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              className="p-6 md:p-8"
            >
              {/* Celebration Header */}
              <div className="text-center mb-8">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200 }}
                  className="inline-flex items-center gap-3 rounded-full border border-green-400/30 bg-green-500/10 px-6 py-2 mb-4"
                >
                  <Crown className="w-5 h-5 text-green-400" />
                  <span className="text-sm font-medium text-green-400">Interview Completed!</span>
                </motion.div>

                <h2 className="text-4xl font-bold bg-gradient-to-r from-green-400 to-emerald-400 bg-clip-text text-transparent">
                  🎉 Interview Complete!
                </h2>
                <p className="text-gray-400 mt-2">
                  Great job! Here's your detailed feedback report.
                </p>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div className="rounded-2xl bg-[#0F172A] border border-gray-700 p-4 text-center">
                  <div className="flex items-center justify-center gap-2 text-cyan-400 mb-1">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <p className="text-2xl font-bold text-white">5</p>
                  <p className="text-xs text-gray-400">Questions</p>
                </div>
                <div className="rounded-2xl bg-[#0F172A] border border-gray-700 p-4 text-center">
                  <div className="flex items-center justify-center gap-2 text-purple-400 mb-1">
                    <Clock className="w-4 h-4" />
                  </div>
                  <p className="text-2xl font-bold text-white">{formatTime(elapsedTime)}</p>
                  <p className="text-xs text-gray-400">Time Taken</p>
                </div>
                <div className="rounded-2xl bg-[#0F172A] border border-gray-700 p-4 text-center">
                  <div className="flex items-center justify-center gap-2 text-green-400 mb-1">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                  <p className="text-2xl font-bold text-white">100%</p>
                  <p className="text-xs text-gray-400">Completed</p>
                </div>
                <div className="rounded-2xl bg-[#0F172A] border border-gray-700 p-4 text-center">
                  <div className="flex items-center justify-center gap-2 text-yellow-400 mb-1">
                    <Award className="w-4 h-4" />
                  </div>
                  <p className="text-2xl font-bold text-white">✓</p>
                  <p className="text-xs text-gray-400">Ready</p>
                </div>
              </div>

              {/* Final Report */}
              <div className="rounded-2xl bg-gradient-to-br from-[#1B2435] to-[#0F172A] border border-green-500/20 p-6 mb-6">
                <div className="flex items-start gap-3 mb-4">
                  <div className="p-2 rounded-xl bg-green-500/20 flex-shrink-0">
                    <FileText className="w-5 h-5 text-green-400" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-green-400">Feedback Report</h3>
                    <p className="text-xs text-gray-400">AI-generated analysis of your responses</p>
                  </div>
                </div>
                <div className="whitespace-pre-wrap leading-8 text-gray-300 max-h-96 overflow-y-auto scrollbar-thin scrollbar-thumb-green-500/20 scrollbar-track-transparent">
                  {finalReport}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row gap-4">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => router.push("/resume-ai")}
                  className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-green-500 to-emerald-500 text-white font-semibold hover:shadow-lg hover:shadow-green-500/25 transition-all duration-300 flex items-center justify-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Resume Analysis
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    // Restart interview
                    setFinished(false);
                    setQuestionNumber(1);
                    setAnswers([]);
                    setHistory("");
                    setAnswer("");
                    setStartTime(new Date());
                    loadQuestion(1, "", "");
                  }}
                  className="flex-1 py-3.5 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 font-semibold hover:bg-cyan-500/30 transition-all duration-300 flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  Retake Interview
                </motion.button>
              </div>
            </motion.div>
          )}
        </motion.div>
      </div>
    </main>
  );
}

// ============================================
// ICON COMPONENT (if RefreshCw not imported)
// ============================================

function RefreshCw({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
      />
    </svg>
  );
}