"use client";

import Link from "next/link";

import { motion, useScroll, useTransform, useMotionValue, useSpring } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Sparkles,
  Shield,
  Zap,
  Users,
  CheckCircle2,
  Clock,
  Star,
  TrendingUp,
  Award,
  FileSearch,
  UserCheck,
  Braces,
  Rocket,
  Gem,
  Sparkle,
  Scan,
  Users2,
  GitBranch,
  ShieldCheck,
  Cpu,
} from "lucide-react";

// ============================================
// CANVAS BACKGROUND INTERACTIVE NEURAL NETWORK
// ============================================
function NeuralCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", handleResize);

    const particles: Array<{
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      color: string;
    }> = [];

    const colors = ["#22d3ee", "#3b82f6", "#a855f7", "#10b981"];
    const particleCount = Math.min(Math.floor((width * height) / 12000), 90);

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.8,
        vy: (Math.random() - 0.5) * 0.8,
        size: Math.random() * 2 + 1,
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    let mouseX = -1000;
    let mouseY = -1000;

    const handleMouseMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };
    window.addEventListener("mousemove", handleMouseMove);

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      // Draw particle nodes & links
      for (let i = 0; i < particles.length; i++) {
        const p1 = particles[i];
        p1.x += p1.vx;
        p1.y += p1.vy;

        if (p1.x < 0 || p1.x > width) p1.vx *= -1;
        if (p1.y < 0 || p1.y > height) p1.vy *= -1;

        // Repel from mouse
        const dxMouse = mouseX - p1.x;
        const dyMouse = mouseY - p1.y;
        const distMouse = Math.sqrt(dxMouse * dxMouse + dyMouse * dyMouse);
        if (distMouse < 140) {
          p1.x -= (dxMouse / distMouse) * 2;
          p1.y -= (dyMouse / distMouse) * 2;
        }

        ctx.beginPath();
        ctx.arc(p1.x, p1.y, p1.size, 0, Math.PI * 2);
        ctx.fillStyle = p1.color;
        ctx.shadowColor = p1.color;
        ctx.shadowBlur = 8;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j++) {
          const p2 = particles[j];
          const dx = p1.x - p2.x;
          const dy = p1.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < 130) {
            ctx.beginPath();
            ctx.moveTo(p1.x, p1.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = p1.color;
            ctx.globalAlpha = (1 - dist / 130) * 0.25;
            ctx.lineWidth = 0.8;
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("mousemove", handleMouseMove);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none z-0" />;
}

export default function Home() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredCard, setHoveredCard] = useState<number | null>(null);

  // Smooth mouse coordinates for card light glare
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springConfig = { damping: 25, stiffness: 150 };
  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, [mouseX, mouseY]);

  // Parallax scroll effect
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [0, 150]);
  const opacity = useTransform(scrollYProgress, [0, 0.6], [1, 0.2]);

  // Animation variants
  const cardVariants = {
    hidden: { opacity: 0, y: 60, scale: 0.95 },
    visible: (index: number) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        delay: index * 0.15,
        duration: 0.8,
        ease: [0.16, 1, 0.3, 1] as const,
      },
    }),
  };

  // Complex multi-layer animation keyframes for main header icons
  const headerIconVariants = {
    idle: {
      rotate: 0,
      scale: 1,
      y: 0,
    },
    hover: {
      scale: [1, 1.25, 0.95, 1.15, 1],
      rotate: [0, -12, 12, -6, 0],
      y: [0, -10, -2, -6, 0],
      transition: {
        duration: 0.8,
        ease: "easeInOut" as const,
      },
    },
  };

  // Rotating outer ring variants
  const orbRingVariants = {
    idle: { rotate: 0 },
    hover: {
      rotate: 360,
      scale: 1.08,
      transition: { duration: 12, repeat: Infinity, ease: "linear" as const },
    },
  };

  // Center orb breathing icon
  const orbIconVariants = {
  idle: { scale: 1, rotate: 0 },
  hover: {
    scale: [1, 1.2, 0.9, 1.1, 1],
    rotate: [0, 180, 360],
    transition: {
      duration: 2,
      repeat: Infinity,
      ease: "easeInOut" as const,
    },
  },
};

  // Dynamic Data Sets
  const stats = [
    { label: "Active Users", value: "1,247", icon: Users, trend: "+12%", color: "from-cyan-400 to-blue-500" },
    { label: "Uptime", value: "99.9%", icon: Shield, trend: "99.9%", color: "from-emerald-400 to-teal-500" },
    { label: "Accuracy", value: "98.5%", icon: Award, trend: "+2.3%", color: "from-purple-400 to-pink-500" },
    { label: "Processed", value: "42.8K", icon: TrendingUp, trend: "+18%", color: "from-amber-400 to-orange-500" },
  ];

  const cardData = [
    {
      id: 0,
      title: "Document",
      subtitle: "Intelligence",
      badge: "AI-Powered",
      badgeIcon: Sparkle,
      badgeColor: "bg-cyan-500/10 text-cyan-400 border-cyan-500/30",
      accentGradient: "from-cyan-500 to-blue-600",
      glowColor: "rgba(34, 211, 238, 0.25)",
      borderColor: "hover:border-cyan-400/50",
      MainIcon: FileSearch,
      OrbIcon: Scan,
      description: "Extract structured datasets, parse invoices, and summarize complex PDFs dynamically.",
      features: ["PDF & Document Analysis", "Invoice Parsing & Extraction", "Smart Report Summarization", "Data Extraction & Insights"],
      href: "/document-ai",
      btnGradient: "from-cyan-500 via-blue-500 to-cyan-600",
      btnGlow: "shadow-cyan-500/25",
    },
    {
      id: 1,
      title: "Resume",
      subtitle: "Intelligence",
      badge: "Most Popular",
      badgeIcon: Star,
      badgeColor: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
      accentGradient: "from-emerald-500 to-teal-600",
      glowColor: "rgba(16, 185, 129, 0.25)",
      borderColor: "hover:border-emerald-400/50",
      MainIcon: UserCheck,
      OrbIcon: Users2,
      description: "Score resumes against ATS constraints, auto-detect technical skills, and craft interview paths.",
      features: ["ATS Score Calculation", "Skill Detection & Analysis", "AI Interview Questions", "Candidate Ranking System"],
      href: "/resume-ai",
      btnGradient: "from-emerald-500 via-teal-500 to-emerald-600",
      btnGlow: "shadow-emerald-500/25",
    },
    {
      id: 2,
      title: "Code Review",
      subtitle: "Intelligence",
      badge: "Security Tier",
      badgeIcon: ShieldCheck,
      badgeColor: "bg-amber-500/10 text-amber-400 border-amber-500/30",
      accentGradient: "from-amber-500 to-orange-600",
      glowColor: "rgba(245, 158, 11, 0.25)",
      borderColor: "hover:border-amber-400/50",
      MainIcon: Braces,
      OrbIcon: GitBranch,
      description: "Automate code reviews, detect zero-day security gaps, and auto-refactor performance bottlenecks.",
      features: ["Bug Detection & Fixing", "Security Vulnerability Audit", "Performance Optimization", "Code Quality Scoring"],
      href: "/code-review",
      btnGradient: "from-amber-500 via-orange-500 to-amber-600",
      btnGlow: "shadow-amber-500/25",
    },
  ];

  return (
    <main ref={containerRef} className="relative min-h-screen overflow-hidden bg-[#030712] text-white selection:bg-cyan-500 selection:text-black">
      {/* Background Interactive Neural Matrix Canvas */}
      <NeuralCanvas />

      {/* Radiant Glowing Background Spheres */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 h-[500px] w-[1000px] rounded-full bg-gradient-to-b from-cyan-500/15 via-blue-600/10 to-transparent blur-[140px]" />
        <div className="absolute top-1/3 left-[-10%] h-[400px] w-[400px] rounded-full bg-purple-600/10 blur-[130px]" />
        <div className="absolute bottom-1/4 right-[-5%] h-[400px] w-[400px] rounded-full bg-emerald-600/10 blur-[130px]" />
      </div>

      {/* Cyber Grid Overlay */}
      <div className="absolute inset-0 -z-5 opacity-20 bg-[linear-gradient(to_right,#1f2937_1px,transparent_1px),linear-gradient(to_bottom,#1f2937_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)]" />

      {/* ================= HERO SECTION ================= */}
      <motion.section style={{ y, opacity }} className="relative z-10 pt-28 pb-16 text-center px-4 max-w-6xl mx-auto">
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-5 py-2 mb-8 backdrop-blur-md shadow-[0_0_20px_rgba(34,211,238,0.2)]"
        >
          <Sparkles className="w-4 h-4 text-cyan-400 animate-pulse" />
          <span className="text-xs md:text-sm font-semibold tracking-wider text-cyan-300 uppercase">Next-Gen AI Platform</span>
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
        </motion.div>

        <motion.h1
          className="text-5xl md:text-7xl lg:text-8xl font-black tracking-tight leading-none"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.8 }}
        >
          <span className="bg-gradient-to-r from-cyan-300 via-blue-400 to-purple-400 bg-clip-text text-transparent bg-[length:200%_auto] animate-gradient">
            Autonomous AI
          </span>
          <br />
          <span className="text-white drop-shadow-[0_0_35px_rgba(255,255,255,0.2)]">Suite Dashboard</span>
        </motion.h1>

        <motion.p
          className="mt-6 text-base md:text-xl text-slate-400 max-w-2xl mx-auto font-normal leading-relaxed"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4, duration: 0.8 }}
        >
          Supercharge production workflows with real-time vector analysis, deep code inspection, and automated document extraction.
        </motion.p>

        {/* Dashboard Stats Panel */}
        <motion.div
          className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-5xl mx-auto px-2"
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.8 }}
        >
          {stats.map((stat, index) => (
            <motion.div
              key={index}
              className="group relative bg-slate-900/40 backdrop-blur-xl rounded-2xl border border-white/10 p-5 hover:border-cyan-400/40 transition-all duration-500 text-left overflow-hidden"
              whileHover={{ y: -6, scale: 1.02 }}
            >
              <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-br ${stat.color} opacity-0 group-hover:opacity-15 blur-2xl transition-opacity duration-500`} />
              <div className="flex items-center justify-between mb-3">
                <div className={`p-2.5 rounded-xl bg-gradient-to-br ${stat.color} bg-opacity-20 shadow-md`}>
                  <stat.icon className="w-5 h-5 text-white" />
                </div>
                <span className="text-xs font-semibold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                  {stat.trend}
                </span>
              </div>
              <p className="text-3xl font-extrabold text-white tracking-tight">{stat.value}</p>
              <p className="text-xs text-slate-400 mt-1 font-medium">{stat.label}</p>
            </motion.div>
          ))}
        </motion.div>
      </motion.section>

      {/* ================= CARDS SECTION ================= */}
      <section className="relative z-10 mx-auto max-w-7xl px-4 md:px-6 pb-32 grid grid-cols-1 md:grid-cols-3 gap-8">
        {cardData.map((card) => (
          <motion.div
            key={card.id}
            custom={card.id}
            initial="hidden"
            animate="visible"
            variants={cardVariants}
            className="group relative flex"
            onMouseEnter={() => setHoveredCard(card.id)}
            onMouseLeave={() => setHoveredCard(null)}
          >
            {/* Holographic Glowing Shell */}
            <div className={`relative w-full rounded-3xl bg-slate-900/60 backdrop-blur-2xl border border-white/10 ${card.borderColor} transition-all duration-500 flex flex-col justify-between overflow-hidden shadow-2xl`}>
              {/* Card Cursor Pointer Glare Dynamic Overlay */}
              <motion.div
                className="pointer-events-none absolute -inset-px rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 z-10"
                style={{
                  background: useTransform(
                    [smoothX, smoothY],
                    ([latestX, latestY]) =>
                      `radial-gradient(600px circle at ${latestX}px ${latestY}px, ${card.glowColor}, transparent 40%)`
                  ),
                }}
              />

              {/* Background Ambient Glow */}
              <div className={`absolute top-0 right-0 w-64 h-64 bg-gradient-to-br ${card.accentGradient} opacity-5 group-hover:opacity-20 blur-3xl transition-opacity duration-500`} />

              <div className="p-8 relative z-20 flex-1 flex flex-col">
                {/* Header Row */}
                <div className="flex items-start justify-between gap-2 mb-8">
                  <div className="flex items-center gap-4">
                    {/* Animated Feature Icon Box */}
                    <div className="relative">
                      <div className={`absolute inset-0 bg-gradient-to-r ${card.accentGradient} blur-xl rounded-2xl opacity-40 group-hover:opacity-100 transition-opacity duration-500`} />
                      <motion.div
                        className={`relative w-16 h-16 rounded-2xl bg-gradient-to-br ${card.accentGradient} flex items-center justify-center shadow-xl`}
                        variants={headerIconVariants}
                        initial="idle"
                        animate={hoveredCard === card.id ? "hover" : "idle"}
                      >
                        <card.MainIcon className="w-8 h-8 text-white drop-shadow-md" />
                      </motion.div>
                    </div>

                    <div>
                      <h2 className="text-xl font-bold text-white tracking-tight">{card.title}</h2>
                      <p className={`text-lg font-black bg-gradient-to-r ${card.accentGradient} bg-clip-text text-transparent`}>
                        {card.subtitle}
                      </p>
                    </div>
                  </div>

                  <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border backdrop-blur-md ${card.badgeColor}`}>
                    <card.badgeIcon className="w-3.5 h-3.5 animate-pulse" />
                    {card.badge}
                  </span>
                </div>

                {/* Animated Rotating Center Orb Visual */}
                <div className="flex justify-center my-6 py-4">
                  <div className="relative">
                    {/* Outer Rotating Dotted Tech Ring */}
                    <motion.div
                      className="w-40 h-40 rounded-full border-2 border-dashed border-white/20 flex items-center justify-center"
                      variants={orbRingVariants}
                      initial="idle"
                      animate={hoveredCard === card.id ? "hover" : "idle"}
                    />

                    {/* Glowing Core Orb */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <motion.div
                        className={`w-28 h-28 rounded-full bg-gradient-to-br ${card.accentGradient} bg-opacity-20 border border-white/20 backdrop-blur-md flex items-center justify-center shadow-[0_0_40px_rgba(255,255,255,0.1)]`}
                        variants={orbIconVariants}
                        initial="idle"
                        animate={hoveredCard === card.id ? "hover" : "idle"}
                      >
                        <card.OrbIcon className="w-12 h-12 text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.8)]" />
                      </motion.div>
                    </div>
                  </div>
                </div>

                <p className="text-slate-300 text-sm leading-relaxed mb-6 font-normal text-center">
                  {card.description}
                </p>

                {/* Feature Bullet Points */}
                <ul className="space-y-3 mb-8 mt-auto">
                  {card.features.map((feature, i) => (
                    <li key={i} className="flex items-center text-xs md:text-sm text-slate-400 font-medium">
                      <div className={`w-5 h-5 rounded-md bg-gradient-to-br ${card.accentGradient} bg-opacity-20 flex items-center justify-center mr-3 flex-shrink-0 border border-white/10`}>
                        <Gem className="w-3 h-3 text-white" />
                      </div>
                      {feature}
                    </li>
                  ))}
                </ul>

                {/* Launch Button */}
                <Link href={card.href} className="mt-auto">
                  <motion.button
                    className={`w-full py-4 px-6 rounded-2xl bg-gradient-to-r ${card.btnGradient} text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg ${card.btnGlow} transition-all duration-300 hover:brightness-110`}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                  >
                    <Rocket className="w-4 h-4 animate-bounce" />
                    <span>Launch {card.title} AI</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </motion.button>
                </Link>
              </div>
            </div>
          </motion.div>
        ))}
      </section>

      {/* ================= FLOATING ALPHA DATA AI CHAT ================= */}
      <div className="fixed bottom-8 right-8 z-50">
        <Link href="/alpha-data-ai">
          <motion.div
            className="group relative cursor-pointer"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            initial={{ opacity: 0, scale: 0 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.8, type: "spring", stiffness: 200 }}
          >
            {/* Hover Tooltip Popup */}
            <div className="absolute right-24 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-all duration-300 pointer-events-none translate-x-4 group-hover:translate-x-0">
              <div className="whitespace-nowrap rounded-2xl border border-cyan-400/40 bg-slate-950/90 px-5 py-3 backdrop-blur-2xl shadow-[0_0_30px_rgba(34,211,238,0.3)]">
                <p className="text-cyan-300 font-bold text-sm flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400 animate-spin" />
                  Alpha Data AI Chat
                </p>
                <p className="text-slate-400 text-xs mt-0.5 font-medium">Click to initiate neural session</p>
              </div>
            </div>

            {/* Glowing Radar Pulse Rings */}
            <div className="absolute inset-0 rounded-full bg-cyan-400/30 animate-ping" />
            <div className="absolute -inset-3 rounded-full border border-cyan-400/30 animate-pulse" />

            {/* Main Floating Button Badge */}
            <div className="relative w-16 h-16 rounded-full bg-slate-950 border-2 border-cyan-400 shadow-[0_0_30px_rgba(34,211,238,0.6)] flex items-center justify-center overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-tr from-cyan-500/20 to-purple-500/20" />
              <Cpu className="w-8 h-8 text-cyan-300 group-hover:rotate-12 transition-transform duration-300" />
              <div className="absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-slate-950 animate-pulse" />
            </div>
          </motion.div>
        </Link>
      </div>

      {/* Keyframe Gradient Animations */}
      <style jsx global>{`
        @keyframes gradient {
          0% { background-position: 0% 50%; }
          50% { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        .animate-gradient {
          background-size: 200% auto;
          animation: gradient 5s ease infinite;
        }
      `}</style>
    </main>
  );
}