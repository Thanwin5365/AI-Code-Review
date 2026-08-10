"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Mic,
  Loader2,
  Clock,
  Sparkles,
  Crown,
  Bot,
} from "lucide-react";

export default function VoiceInterviewPage() {
  const router = useRouter();

  const [resume, setResume] = useState("");
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState("");
  const [loading, setLoading] = useState(false);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [finished, setFinished] = useState(false);
  const [finalReport, setFinalReport] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [audioLevel] = useState(0);
  const [showQuestion, setShowQuestion] = useState(true);
  const [waves, setWaves] = useState<number[]>(Array(40).fill(0));

  // FIXED: Properly typed useRef for animation frame
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationRef = useRef<number | undefined>(undefined);

  // Timer - FIXED with cleanup
  useEffect(() => {
    if (!finished && startTime) {
      const interval = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime.getTime()) / 1000));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [finished, startTime]);

  // Initialize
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

  // Audio visualization - FIXED with cleanup
  useEffect(() => {
    if (isRecording) {
      startAudioVisualization();
    } else {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = undefined;
      }
      setWaves(Array(40).fill(0));
    }
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = undefined;
      }
    };
  }, [isRecording]);

  async function startAudioVisualization() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContextRef.current = new AudioContext();
      analyserRef.current = audioContextRef.current.createAnalyser();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);
      analyserRef.current.fftSize = 256;
      
      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
      
      function updateWaves() {
        if (!analyserRef.current || !isRecording) return;
        
        analyserRef.current.getByteFrequencyData(dataArray);
        const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        const level = Math.min(1, average / 128);
        
        // Generate wave heights
        const newWaves = Array(40).fill(0).map((_, i) => {
          const position = i / 40;
          const value = Math.sin(position * Math.PI * 2 + Date.now() / 500) * level * 0.8 + 0.2;
          return Math.max(0.05, value * level * 2);
        });
        setWaves(newWaves);
        
        animationRef.current = requestAnimationFrame(updateWaves);
      }
      
      updateWaves();
    } catch (error) {
      console.error("Audio error:", error);
    }
  }

  async function loadQuestion(
    currentQuestion: number,
    previousAnswer: string,
    history: string
  ) {
    try {
      setLoading(true);
      setShowQuestion(false);
      
      setTimeout(() => setShowQuestion(true), 300);

      const response = await fetch("/api/interview-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume,
          answer: previousAnswer,
          history,
          questionNumber: currentQuestion,
        }),
      });

      const data = await response.json();

      if (currentQuestion > 5) {
        setFinished(true);
        setFinalReport(data.reply);
      } else {
        setQuestion(data.reply);
      }
    } catch {
      alert("Something went wrong. Please try again.");
    }
    setLoading(false);
  }

  async function handleSubmitAnswer(answer: string) {
    if (questionNumber === 5) {
      const finalHistory =
        history +
        `
Question ${questionNumber}
${question}
Answer
${answer}
`;
      setHistory(finalHistory);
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
    await loadQuestion(next, answer, newHistory);
  }

  function toggleRecording() {
    if (isRecording) {
      setIsRecording(false);
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      // Simulated answer
      const simulatedAnswer = "I have extensive experience in software development, team leadership, and building scalable applications.";
      handleSubmitAnswer(simulatedAnswer);
    } else {
      setIsRecording(true);
    }
  }

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const progress = ((questionNumber - 1) / 5) * 100;
  const isFirstQuestion = questionNumber === 1;

  return (
    <main className="min-h-screen bg-[#050B16] text-white overflow-hidden relative">

      {/* ================= DYNAMIC BACKGROUND ================= */}
      <div className="absolute inset-0 -z-10">
        <div 
          className="absolute inset-0 transition-all duration-1000"
          style={{
            background: `radial-gradient(ellipse at center, 
              ${isRecording ? 'rgba(168,85,247,0.3)' : 'rgba(34,211,238,0.1)'} 0%, 
              transparent 70%)`
          }}
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle,rgba(168,85,247,0.03)_1px,transparent_1px)] bg-[size:40px_40px]" />
        
        {/* Animated gradient orbs */}
        <motion.div
          animate={{
            scale: isRecording ? [1, 1.2, 1] : 1,
            opacity: isRecording ? [0.3, 0.6, 0.3] : 0.1,
          }}
          transition={{ duration: 2, repeat: Infinity }}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-purple-500/20 blur-[150px]"
        />
        <motion.div
          animate={{
            scale: isRecording ? [1, 1.1, 1] : 1,
          }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="absolute left-1/4 top-1/4 w-[400px] h-[400px] rounded-full bg-pink-500/10 blur-[100px]"
        />
      </div>

      {/* ================= HEADER ================= */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-20 px-6 py-4 bg-[#0B1220]/80 backdrop-blur-xl border-b border-purple-500/20"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link
            href="/interview"
            className="group flex items-center gap-2 text-purple-400 hover:text-purple-300 transition-colors text-sm"
          >
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
            <span>Back</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/10 border border-purple-500/20">
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-xs text-gray-400">Live</span>
            </div>
            {!finished && (
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <Clock className="w-3 h-3 text-purple-400" />
                {formatTime(elapsedTime)}
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* ================= MAIN CONTENT ================= */}
      {!finished ? (
        <div className="relative z-10 flex items-center justify-center min-h-[calc(100vh-80px)] p-6">
          
          <div className="w-full max-w-4xl">
            
            {/* ================= PROGRESS BAR ================= */}
            <div className="mb-12 max-w-md mx-auto">
              <div className="flex justify-between text-xs text-gray-400 mb-1">
                <span>Q{questionNumber}/5</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <div className="w-full h-1.5 bg-gray-800 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-gradient-to-r from-purple-400 to-pink-400 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
            </div>

            {/* ================= QUESTION BUBBLE ================= */}
            <AnimatePresence mode="wait">
              {showQuestion && (
                <motion.div
                  key={questionNumber}
                  initial={{ opacity: 0, y: 30, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -30, scale: 0.9 }}
                  transition={{ duration: 0.4, type: "spring" }}
                  className="bg-gradient-to-br from-gray-900/80 to-gray-800/40 backdrop-blur-xl border border-purple-500/20 rounded-3xl p-8 mb-10 relative overflow-hidden"
                >
                  {/* Question number badge */}
                  <div className="absolute -top-3 -right-3 w-12 h-12 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center text-sm font-bold shadow-lg shadow-purple-500/25">
                    {questionNumber}
                  </div>

                  {loading ? (
                    <div className="flex flex-col items-center justify-center py-8 gap-4">
                      <Loader2 className="w-10 h-10 text-purple-400 animate-spin" />
                      <p className="text-gray-400 text-sm">Generating question...</p>
                    </div>
                  ) : (
                    <div className="flex items-start gap-4">
                      <div className="p-2 rounded-xl bg-purple-500/20 flex-shrink-0">
                        <Bot className="w-6 h-6 text-purple-400" />
                      </div>
                      <p className="text-xl leading-relaxed text-gray-100">
                        {question || "Ready to begin your interview?"}
                      </p>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* ================= VOICE CONTROLS ================= */}
            <div className="flex flex-col items-center gap-8">
              
              {/* Microphone with animated rings */}
              <div className="relative">
                {/* Outer rings */}
                <motion.div
                  animate={{
                    scale: isRecording ? [1, 1.4, 1] : 1,
                    opacity: isRecording ? [0.3, 0, 0.3] : 0,
                  }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                  className="absolute inset-0 rounded-full border-2 border-purple-500/30"
                />
                <motion.div
                  animate={{
                    scale: isRecording ? [1, 1.2, 1] : 1,
                    opacity: isRecording ? [0.5, 0, 0.5] : 0,
                  }}
                  transition={{ duration: 1, repeat: Infinity, delay: 0.3 }}
                  className="absolute inset-0 rounded-full border-2 border-pink-500/20"
                />
                
                {/* Main microphone button */}
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={toggleRecording}
                  disabled={loading || !question}
                  className={`relative w-28 h-28 rounded-full flex items-center justify-center transition-all duration-300 ${
                    isRecording
                      ? "bg-gradient-to-r from-red-500 to-red-600 shadow-2xl shadow-red-500/50"
                      : "bg-gradient-to-r from-purple-500 to-pink-500 shadow-2xl shadow-purple-500/30 hover:shadow-purple-500/50"
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  {isRecording ? (
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full bg-white animate-pulse" />
                    </div>
                  ) : loading ? (
                    <Loader2 className="w-10 h-10 text-white animate-spin" />
                  ) : (
                    <Mic className="w-12 h-12 text-white" />
                  )}
                </motion.button>
              </div>

              {/* Status text */}
              <div className="text-center">
                {isRecording ? (
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-red-400 font-medium flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                      Recording...
                    </span>
                    <span className="text-xs text-gray-400">Speak clearly into your microphone</span>
                  </div>
                ) : loading ? (
                  <span className="text-yellow-400 font-medium">Processing your response...</span>
                ) : (
                  <span className="text-gray-400">
                    {isFirstQuestion ? "Ready to begin?" : "Ready for the next question?"}
                  </span>
                )}
              </div>

              {/* Waveform visualization */}
              {isRecording && (
                <div className="flex items-center justify-center gap-1 h-12 w-full max-w-md">
                  {waves.map((height, i) => (
                    <motion.div
                      key={i}
                      className="w-1.5 rounded-full bg-gradient-to-t from-purple-400 to-pink-400"
                      animate={{ height: height * 40 + 4 }}
                      transition={{ duration: 0.05 }}
                      style={{ height: height * 40 + 4 }}
                    />
                  ))}
                </div>
              )}

              {/* Action hint */}
              {!isRecording && !loading && question && (
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-xs text-gray-500"
                >
                  {isFirstQuestion ? "Click the microphone to start" : "Click the microphone to answer"}
                </motion.p>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* ================= COMPLETED SCREEN ================= */
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative z-10 min-h-[calc(100vh-80px)] flex items-center justify-center p-6"
        >
          <div className="w-full max-w-3xl">
            
            {/* Celebration */}
            <div className="text-center mb-10">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 200 }}
                className="inline-flex items-center gap-3 rounded-full border border-green-400/30 bg-green-500/10 px-6 py-2 mb-4"
              >
                <Crown className="w-5 h-5 text-green-400" />
                <span className="text-sm font-medium text-green-400">Complete!</span>
              </motion.div>
              <h2 className="text-4xl font-bold bg-gradient-to-r from-green-400 to-emerald-400 bg-clip-text text-transparent">
                🎉 Interview Complete!
              </h2>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-4 max-w-md mx-auto mb-10">
              <div className="bg-[#0F172A]/80 backdrop-blur border border-gray-700 rounded-2xl p-4 text-center">
                <p className="text-2xl font-bold text-white">5</p>
                <p className="text-xs text-gray-400">Questions</p>
              </div>
              <div className="bg-[#0F172A]/80 backdrop-blur border border-gray-700 rounded-2xl p-4 text-center">
                <p className="text-2xl font-bold text-white">{formatTime(elapsedTime)}</p>
                <p className="text-xs text-gray-400">Time</p>
              </div>
              <div className="bg-[#0F172A]/80 backdrop-blur border border-gray-700 rounded-2xl p-4 text-center">
                <p className="text-2xl font-bold text-green-400">✓</p>
                <p className="text-xs text-gray-400">Complete</p>
              </div>
            </div>

            {/* Report */}
            <div className="bg-gradient-to-br from-gray-900/80 to-gray-800/40 backdrop-blur-xl border border-green-500/20 rounded-2xl p-6 mb-8 max-h-64 overflow-y-auto">
              <div className="flex items-center gap-3 mb-4">
                <Sparkles className="w-5 h-5 text-green-400" />
                <h3 className="text-lg font-semibold text-green-400">Feedback Report</h3>
              </div>
              <div className="whitespace-pre-wrap leading-8 text-gray-300 text-sm">
                {finalReport}
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => router.push("/resume-ai")}
                className="px-8 py-3 rounded-xl bg-gradient-to-r from-green-500 to-emerald-500 text-white font-semibold hover:shadow-lg hover:shadow-green-500/25 transition-all"
              >
                Back to Resume
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  setFinished(false);
                  setQuestionNumber(1);
                  setHistory("");
                  setStartTime(new Date());
                  setElapsedTime(0);
                  loadQuestion(1, "", "");
                }}
                className="px-8 py-3 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30 font-semibold hover:bg-purple-500/30 transition-all"
              >
                Retake
              </motion.button>
            </div>
          </div>
        </motion.div>
      )}
    </main>
  );
}