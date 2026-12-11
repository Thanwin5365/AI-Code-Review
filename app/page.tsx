
"use client";

import Link from "next/link";
import {
  useRef,
  useState,
  type ReactNode,
  type MouseEvent,
} from "react";

import {
  motion,
  AnimatePresence,
  useScroll,
  useSpring,
  useMotionValue,
  useMotionValueEvent,
} from "framer-motion";

import {
  ArrowUpRight,
  Braces,
  FileSearch,
  UserCheck,
  Sparkles,
  Shield,
  Users,
  Award,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";

/* ============================================================
   TYPES
============================================================ */

type Tool = {
  number: string;
  title: string;
  subtitle: string;
  description: string;
  features: string[];
  href: string;
  color: string;
  icon: LucideIcon;
  visual: ReactNode;
};

/* ============================================================
   MAGNETIC BUTTON
============================================================ */

function MagneticButton({
  children,
  className,
  onClick,
  href,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  href?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 200, damping: 20 });
  const springY = useSpring(y, { stiffness: 200, damping: 20 });

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    x.set((e.clientX - centerX) * 0.35);
    y.set((e.clientY - centerY) * 0.35);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  const content = (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ x: springX, y: springY }}
      className={className}
    >
      {children}
    </motion.div>
  );

  if (href) {
    return (
      <Link href={href} className="inline-block">
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-block cursor-pointer text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300"
    >
      {content}
    </button>
  );
}

/* ============================================================
   REVEAL TEXT
============================================================ */

function RevealText({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <div className="overflow-hidden">
      <motion.div
        initial={{ y: "120%" }}
        animate={{ y: "0%" }}
        transition={{
          delay,
          duration: 1.2,
          ease: [0.16, 1, 0.3, 1],
        }}
        className={className}
      >
        {children}
      </motion.div>
    </div>
  );
}

/* ============================================================
   SCROLL PROGRESS BAR
============================================================ */

function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <motion.div
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-400"
    />
  );
}

/* ============================================================
   TOOL DATA
============================================================ */

const tools: Tool[] = [
  {
    number: "01",
    title: "Document",
    subtitle: "Intelligence",
    description:
      "Transform complex documents into structured information, extracted data, and actionable insights.",
    features: [
      "Document Analysis",
      "Invoice Extraction",
      "PDF Intelligence",
      "Data Insights",
    ],
    href: "/document-ai",
    color: "#22d3ee",
    icon: FileSearch,
    visual: <DocumentVisual />,
  },
  {
    number: "02",
    title: "Resume",
    subtitle: "Intelligence",
    description:
      "Analyze resumes, identify technical skills, calculate ATS compatibility, and discover candidate potential.",
    features: [
      "ATS Scoring",
      "Skill Detection",
      "AI Interview Questions",
      "Candidate Analysis",
    ],
    href: "/resume-ai",
    color: "#34d399",
    icon: UserCheck,
    visual: <ResumeVisual />,
  },
  {
    number: "03",
    title: "Code Review",
    subtitle: "Intelligence",
    description:
      "Analyze source code for bugs, security vulnerabilities, performance problems, and improvement opportunities.",
    features: [
      "Bug Detection",
      "Security Analysis",
      "Performance Review",
      "AI Fix Suggestions",
    ],
    href: "/code-review",
    color: "#f59e0b",
    icon: Braces,
    visual: <CodeVisual />,
  },
];

/* ============================================================
   VISUAL COMPONENTS
============================================================ */

function DocumentVisual() {
  return (
    <div className="relative flex h-full min-h-[240px] w-full items-center justify-center overflow-hidden">
      <div className="absolute h-[260px] w-[260px] rounded-full bg-cyan-400/10 blur-[90px]" />
      <motion.div
        animate={{ y: [0, -8, 0], rotate: [0, -1, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="relative z-10 w-[190px] rounded-2xl border border-cyan-400/20 bg-[#111820]/90 p-5 shadow-[0_0_60px_rgba(34,211,238,0.08)]"
      >
        <div className="flex items-center justify-between">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-400/10">
            <FileSearch className="h-5 w-5 text-cyan-300" />
          </div>
          <p className="text-[8px] uppercase tracking-[0.2em] text-cyan-300">
            AI Analysis
          </p>
        </div>

        <div className="mt-7 space-y-3">
          {[85, 70, 92, 60].map((width, index) => (
            <motion.div
              key={index}
              initial={{ width: 0 }}
              animate={{ width: `${width}%` }}
              transition={{ delay: index * 0.2, duration: 1.2 }}
              className="h-px bg-cyan-400/60"
            />
          ))}
        </div>

        <div className="mt-12 border-t border-cyan-400/30 pt-3">
          <div className="h-1 w-full rounded-full bg-cyan-400/10">
            <motion.div
              animate={{ width: ["20%", "90%", "50%"] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              className="h-full rounded-full bg-cyan-400"
            />
          </div>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        className="absolute right-[5%] top-[15%] z-20 rounded-xl border border-cyan-400/20 bg-[#0a0d12]/90 px-4 py-3 backdrop-blur-xl"
      >
        <p className="text-[8px] uppercase tracking-widest text-slate-500">
          Extracted
        </p>
        <p className="mt-1 text-sm font-bold text-cyan-300">24 Fields</p>
      </motion.div>
    </div>
  );
}

function ResumeVisual() {
  const skills = ["React", "Python", "SQL", "AI"];

  return (
    <div className="relative flex h-full min-h-[240px] w-full items-center justify-center overflow-hidden">
      <div className="absolute h-[260px] w-[260px] rounded-full bg-emerald-400/10 blur-[90px]" />

      <motion.div
        animate={{ y: [0, -7, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="relative z-10 w-[190px] rounded-2xl border border-emerald-400/20 bg-[#111820]/90 p-5"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-400/10">
            <UserCheck className="h-5 w-5 text-emerald-300" />
          </div>
          <div className="space-y-2">
            <div className="h-2 w-20 rounded-full bg-white/30" />
            <div className="h-1.5 w-14 rounded-full bg-white/10" />
          </div>
        </div>

        <div className="mt-7">
          <p className="text-[8px] uppercase tracking-widest text-slate-500">
            Detected Skills
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {skills.map((skill, index) => (
              <motion.span
                key={skill}
                animate={{ opacity: [0.5, 1, 0.5] }}
                transition={{
                  delay: index * 0.3,
                  duration: 2,
                  repeat: Infinity,
                }}
                className="rounded-full border border-emerald-400/20 bg-emerald-400/5 px-2 py-1 text-[8px] text-emerald-300"
              >
                {skill}
              </motion.span>
            ))}
          </div>
        </div>

        <div className="mt-6 border-t border-white/10 pt-4">
          <p className="text-[8px] uppercase tracking-widest text-slate-500">
            ATS Score
          </p>
          <div className="mt-2 flex items-end gap-2">
            <p className="text-4xl font-black text-white">92</p>
            <span className="mb-1 text-[9px] text-emerald-300">
              Excellent
            </span>
          </div>
        </div>
      </motion.div>

      <motion.div
        animate={{ y: [0, 10, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        className="absolute bottom-[15%] left-[5%] z-20 rounded-xl border border-emerald-400/20 bg-[#0a0d12]/90 px-4 py-3 backdrop-blur-xl"
      >
        <p className="text-[8px] uppercase tracking-widest text-slate-500">
          Match
        </p>
        <p className="mt-1 text-sm font-bold text-emerald-300">94%</p>
      </motion.div>
    </div>
  );
}

function CodeVisual() {
  const lines = [
    "const authenticate = async () => {",
    "  const user = await getUser();",
    "  validate(user.token);",
    "  return user;",
    "};",
  ];

  return (
    <div className="relative flex h-full min-h-[240px] w-full items-center justify-center overflow-hidden">
      <div className="absolute h-[260px] w-[260px] rounded-full bg-amber-400/10 blur-[90px]" />

      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
        className="relative z-10 w-[230px] overflow-hidden rounded-2xl border border-amber-400/20 bg-[#111820]/90"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <p className="text-[8px] uppercase tracking-widest text-slate-500">
            Security Scan
          </p>
          <span className="text-[8px] text-amber-300">.ts</span>
        </div>

        <div className="space-y-3 p-5 font-mono text-[9px] text-slate-400">
          {lines.map((line, index) => (
            <div
              key={index}
              className={
                index === 2
                  ? "border-l-2 border-red-400 bg-red-500/10 py-1 pl-3 text-red-300"
                  : ""
              }
            >
              {line}
              {index === 2 && (
                <span className="ml-2 text-[7px] text-red-400">
                  ISSUE
                </span>
              )}
            </div>
          ))}
        </div>

        <motion.div
          animate={{ top: ["20%", "90%", "20%"] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          className="absolute left-0 right-0 h-px bg-amber-400 shadow-[0_0_15px_rgba(245,158,11,0.8)]"
        />
      </motion.div>

      <motion.div
        animate={{ y: [0, -8, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        className="absolute bottom-[15%] right-[5%] z-20 rounded-xl border border-amber-400/20 bg-[#0a0d12]/90 px-4 py-3 backdrop-blur-xl"
      >
        <p className="text-[8px] uppercase tracking-widest text-amber-300">
          Finding
        </p>
        <p className="mt-1 text-[10px] font-bold text-white">
          Fix Available
        </p>
      </motion.div>
    </div>
  );
}

/* ============================================================
   FINAL TOOL CARD
============================================================ */

function FinalToolCard({ tool }: { tool: Tool }) {
  const Icon = tool.icon;

  return (
    <Link
      href={tool.href}
      className="group relative block h-full w-full overflow-hidden rounded-3xl border border-white/10 bg-[#0b0e14]/95 backdrop-blur-xl transition-all duration-500 hover:border-white/25"
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100"
        style={{
          background: `radial-gradient(circle at 80% 50%, ${tool.color}22, transparent 60%)`,
        }}
      />

      <div className="relative grid h-full grid-cols-1 md:grid-cols-[1.05fr_0.95fr]">
        <div className="flex flex-col justify-between p-7 md:p-9">
          <div>
            <div className="flex items-center justify-between">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-2xl border transition-transform duration-500 group-hover:scale-110"
                style={{
                  borderColor: `${tool.color}50`,
                  backgroundColor: `${tool.color}15`,
                }}
              >
                <Icon className="h-5 w-5" style={{ color: tool.color }} />
              </div>

              <div className="text-right">
                <p className="text-[9px] uppercase tracking-[0.3em] text-slate-500">
                  AI System
                </p>
                <p className="mt-1 font-mono text-sm font-semibold text-slate-300">
                  {tool.number} / 03
                </p>
              </div>
            </div>

            <div className="mt-7">
              <h3 className="text-3xl font-black tracking-[-0.04em] text-white md:text-4xl">
                {tool.title}
              </h3>
              <h3
                className="text-3xl font-black tracking-[-0.04em] md:text-4xl"
                style={{ color: tool.color }}
              >
                {tool.subtitle}
              </h3>

              <div
                className="mt-5 h-px w-14"
                style={{ backgroundColor: tool.color }}
              />

              <p className="mt-5 max-w-md text-sm leading-7 text-slate-400">
                {tool.description}
              </p>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap gap-2">
            {tool.features.map((feature) => (
              <span
                key={feature}
                className="rounded-full border px-3 py-1.5 text-[8px] font-medium uppercase tracking-wider"
                style={{
                  color: tool.color,
                  borderColor: `${tool.color}40`,
                  backgroundColor: `${tool.color}08`,
                }}
              >
                {feature}
              </span>
            ))}
          </div>
        </div>

        <div className="relative min-h-[280px] overflow-hidden border-t border-white/10 md:min-h-0 md:border-l md:border-t-0">
          {tool.visual}

          <div className="absolute bottom-6 right-6">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-full border transition-transform duration-500 group-hover:rotate-45"
              style={{
                borderColor: `${tool.color}50`,
                color: tool.color,
              }}
            >
              <ArrowUpRight className="h-5 w-5" />
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

/* ============================================================
   ROTARY ORBIT SECTION
============================================================ */

function ArcCard({
  tool,
  isActive,
}: {
  tool: Tool;
  isActive: boolean;
}) {
  const Icon = tool.icon;

  return (
    <Link
      id={
        tool.title === "Document"
          ? "document"
          : tool.title === "Resume"
            ? "resume"
            : "code"
      }
      href={tool.href}
      className={`group relative block w-[300px] sm:w-[330px] md:w-[360px] overflow-hidden rounded-3xl border transition-all duration-500 shadow-2xl ${
        isActive
          ? "border-white/25 bg-[#0b0e14]/95 shadow-[0_0_50px_rgba(0,0,0,0.8)] ring-1 ring-white/10"
          : "border-white/10 bg-[#090c12]/80 opacity-60 backdrop-blur-md"
      }`}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-700 group-hover:opacity-100"
        style={{
          background: `radial-gradient(circle at 80% 50%, ${tool.color}25, transparent 65%)`,
        }}
      />

      <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5 bg-white/[0.02]">
        <div className="flex items-center gap-3">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-xl border"
            style={{
              borderColor: `${tool.color}50`,
              backgroundColor: `${tool.color}15`,
            }}
          >
            <Icon className="h-4 w-4" style={{ color: tool.color }} />
          </div>

          <div>
            <p className="text-[9px] font-mono uppercase tracking-[0.25em] text-slate-400">
              {tool.number} // {tool.title}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="h-1.5 w-1.5 rounded-full animate-pulse"
            style={{ backgroundColor: tool.color }}
          />
          <span className="text-[8px] font-mono uppercase tracking-widest text-slate-500">
            {isActive ? "ACTIVE" : "STANDBY"}
          </span>

          <div
            className="ml-2 flex h-7 w-7 items-center justify-center rounded-full border transition-transform duration-300 group-hover:rotate-45"
            style={{
              borderColor: `${tool.color}40`,
              color: tool.color,
            }}
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </div>
        </div>
      </div>

      <div className="relative h-[190px] sm:h-[210px] w-full overflow-hidden bg-[#07090e]/60">
        {tool.visual}
      </div>

      <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-2.5 bg-black/40 text-[9px] text-slate-500">
        <span className="font-mono">{tool.subtitle}</span>
        <span
          style={{ color: tool.color }}
          className="font-semibold uppercase tracking-wider"
        >
          Launch Module →
        </span>
      </div>
    </Link>
  );
}


function OrbitToolSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const [activeIdx, setActiveIdx] = useState(0);

  // Track scrolling through the entire 3-stage section
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end end"],
  });

  // Change the active AI based on scroll progress
  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const nextIndex = Math.min(
      2,
      Math.floor(latest * 3)
    );

    setActiveIdx((previous) =>
      previous === nextIndex ? previous : nextIndex
    );
  });

  const currentTool = tools[activeIdx];
  const Icon = currentTool.icon;

  return (
    <section
      ref={sectionRef}
      className="relative h-[300vh] bg-[#080b11]"
    >
      {/* STICKY VIEWPORT */}
      <div className="sticky top-0 flex h-screen items-center overflow-hidden">

        {/* BACKGROUND GRID */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)",
            backgroundSize: "96px 96px",
          }}
        />

        {/* BACKGROUND GLOW */}
        <div className="pointer-events-none absolute right-[-200px] top-1/2 h-[650px] w-[650px] -translate-y-1/2 rounded-full bg-cyan-400/[0.05] blur-[150px]" />

        {/* CONTENT */}
        <div className="relative mx-auto grid w-full max-w-[1800px] grid-cols-1 items-center gap-8 px-6 py-20 md:px-12 lg:grid-cols-[45%_55%] lg:px-16">

          {/* LEFT CONTENT */}
          <div className="relative z-20">

            <p className="text-[11px] font-semibold uppercase tracking-[0.4em] text-cyan-300">
              The Suite / 0{activeIdx + 1}
            </p>

            <AnimatePresence mode="wait">
              <motion.div
                key={currentTool.number}
                initial={{ opacity: 0, y: 35 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -25 }}
                transition={{ duration: 0.45 }}
              >
                <h2 className="mt-8 text-[clamp(42px,5vw,76px)] font-bold leading-[1.05] tracking-tight text-white">
                  {currentTool.title}
                  <br />

                  <span style={{ color: currentTool.color }}>
                    {currentTool.subtitle}
                  </span>
                </h2>

                <p className="mt-8 max-w-[520px] text-base leading-8 text-slate-400">
                  {currentTool.description}
                </p>

                {/* FEATURES */}
                <div className="mt-9 flex flex-wrap gap-3">
                  {currentTool.features.map((feature) => (
                    <span
                      key={feature}
                      className="rounded-full border px-4 py-2 text-xs"
                      style={{
                        color: currentTool.color,
                        borderColor: `${currentTool.color}50`,
                        backgroundColor: `${currentTool.color}10`,
                      }}
                    >
                      {feature}
                    </span>
                  ))}
                </div>

                {/* LAUNCH BUTTON */}
                <Link
                  href={currentTool.href}
                  className="mt-10 inline-flex items-center gap-3 rounded-full border border-white/15 px-7 py-4 text-xs font-semibold uppercase tracking-widest text-white transition hover:border-white/40 hover:bg-white/5"
                >
                  <Icon
                    className="h-4 w-4"
                    style={{ color: currentTool.color }}
                  />
                  Launch {currentTool.title} AI
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </motion.div>
            </AnimatePresence>

            {/* STAGE INDICATORS */}
            <div className="mt-14 flex flex-wrap items-center gap-6">
              {tools.map((tool, index) => (
                <button
                  key={tool.number}
                  onClick={() => {
                    const section = sectionRef.current;
                    if (!section) return;

                    const sectionTop =
                      window.scrollY +
                      section.getBoundingClientRect().top;

                    const scrollDistance =
                      section.offsetHeight - window.innerHeight;

                    window.scrollTo({
                      top:
                        sectionTop +
                        scrollDistance * ((index + 0.5) / 3),
                      behavior: "smooth",
                    });
                  }}
                  className="flex items-center gap-2 text-left"
                >
                  <span
                    className="font-mono text-xs font-bold"
                    style={{
                      color:
                        activeIdx === index
                          ? tool.color
                          : "#64748b",
                    }}
                  >
                    {tool.number}
                  </span>

                  <span
                    className={`text-[10px] uppercase tracking-widest ${
                      activeIdx === index
                        ? "text-white"
                        : "text-slate-600"
                    }`}
                  >
                    {tool.title}
                  </span>
                </button>
              ))}
            </div>

            {/* SCROLL INSTRUCTION */}
            <div className="mt-12 flex items-center gap-3 text-[10px] uppercase tracking-[0.3em] text-slate-600">
              <span className="h-8 w-px bg-cyan-400/50" />
              Scroll to explore the AI systems
            </div>
          </div>

          {/* RIGHT AI SHOWCASE */}
          <div className="relative flex h-[520px] items-center justify-center md:h-[650px]">

            {/* ORBIT CIRCLE */}
            <div
              className="pointer-events-none absolute h-[500px] w-[500px] rounded-full border border-dashed opacity-40 md:h-[650px] md:w-[650px]"
              style={{
                borderColor: currentTool.color,
              }}
            />

            {/* INNER CIRCLE */}
            <div
              className="pointer-events-none absolute h-[380px] w-[380px] rounded-full border opacity-20 md:h-[500px] md:w-[500px]"
              style={{
                borderColor: currentTool.color,
              }}
            />

            {/* CENTER GLOW */}
            <motion.div
              key={`glow-${activeIdx}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="pointer-events-none absolute h-[350px] w-[350px] rounded-full blur-[100px]"
              style={{
                backgroundColor: `${currentTool.color}20`,
              }}
            />

            {/* ACTIVE AI CARD */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentTool.number}
                initial={{
                  opacity: 0,
                  x: 100,
                  scale: 0.8,
                  rotateY: 20,
                }}
                animate={{
                  opacity: 1,
                  x: 0,
                  scale: 1,
                  rotateY: 0,
                }}
                exit={{
                  opacity: 0,
                  x: -100,
                  scale: 0.8,
                  rotateY: -20,
                }}
                transition={{
                  duration: 0.65,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="relative z-20 w-full max-w-[380px]"
              >
                <ArcCard
                  tool={currentTool}
                  isActive={true}
                />
              </motion.div>
            </AnimatePresence>

            {/* ORBIT DOTS */}
            <motion.div
              animate={{ rotate: 360 }}
              transition={{
                duration: 18,
                repeat: Infinity,
                ease: "linear",
              }}
              className="pointer-events-none absolute h-[500px] w-[500px] md:h-[650px] md:w-[650px]"
            >
              <div
                className="absolute left-1/2 top-0 h-3 w-3 -translate-x-1/2 rounded-full"
                style={{
                  backgroundColor: currentTool.color,
                  boxShadow: `0 0 20px ${currentTool.color}`,
                }}
              />
            </motion.div>

            {/* ACTIVE STATUS */}
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap">
              <span
                className="text-[10px] font-mono uppercase tracking-[0.3em]"
                style={{ color: currentTool.color }}
              >
                SYSTEM 0{activeIdx + 1} / 03 — ACTIVE
              </span>
            </div>

          </div>
        </div>

        {/* SCROLL PROGRESS */}
        <div className="absolute bottom-0 left-0 h-[3px] w-full bg-white/5">
          <motion.div
            className="h-full origin-left"
            style={{
              scaleX: scrollYProgress,
              backgroundColor: currentTool.color,
            }}
          />
        </div>

      </div>
    </section>
  );
}


/* ============================================================
   PAGE
============================================================ */

export default function AlphaAISuitePage() {
  const toolsRef = useRef<HTMLDivElement>(null);

  return (
    <main className="min-h-screen overflow-x-clip bg-[#0a0d14] text-white">
      <ScrollProgress />

      {/* NAVBAR */}
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.06] bg-[#0a0d14]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-[1800px] items-center justify-between px-6 md:px-10 lg:px-16">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.02]">
              <Sparkles className="h-4 w-4 text-cyan-300" />
            </div>
            <span className="text-sm font-bold tracking-tight">
              ALPHA AI SUITE
            </span>
          </Link>

          <nav className="hidden items-center gap-10 md:flex">
            <a
              href="#document"
              className="text-[10px] uppercase tracking-[0.25em] text-slate-500 transition hover:text-white"
            >
              Document
            </a>
            <a
              href="#resume"
              className="text-[10px] uppercase tracking-[0.25em] text-slate-500 transition hover:text-white"
            >
              Resume
            </a>
            <a
              href="#code"
              className="text-[10px] uppercase tracking-[0.25em] text-slate-500 transition hover:text-white"
            >
              Code Review
            </a>
          </nav>

          <MagneticButton
            href="/alpha-data-ai"
            className="rounded-full border border-white/10 px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-300 transition hover:border-cyan-400/40 hover:bg-cyan-400/5 hover:text-white"
          >
            ✦ Alpha AI
          </MagneticButton>
        </div>
      </header>

      {/* HERO */}
      <section className="relative flex min-h-screen items-center overflow-hidden px-6 pt-24 md:px-10 lg:px-16">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)",
            backgroundSize: "96px 96px",
          }}
        />

        <div className="absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-500/10 blur-[120px]" />

        <div className="relative mx-auto w-full max-w-[1600px]">
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-[10px] uppercase tracking-[0.5em] text-slate-500"
          >
            Intelligent Workflow Platform
          </motion.p>

          <div className="mt-10">
            <RevealText
              delay={0.1}
              className="text-[clamp(60px,10vw,180px)] font-black leading-[0.82] tracking-[-0.07em]"
            >
              ONE PLATFORM.
            </RevealText>

            <RevealText
              delay={0.25}
              className="text-[clamp(60px,10vw,180px)] font-black leading-[0.82] tracking-[-0.07em] text-white/35"
            >
              THREE SYSTEMS.
            </RevealText>

            <RevealText
              delay={0.4}
              className="text-[clamp(60px,10vw,180px)] font-black leading-[0.82] tracking-[-0.07em]"
            >
              ONE INTELLIGENCE.
            </RevealText>
          </div>

          <motion.p
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7, duration: 0.8 }}
            className="mt-12 max-w-2xl text-lg leading-8 text-slate-400 md:text-xl"
          >
            Three specialized AI systems designed to understand documents,
            analyze resumes, and review code through one unified intelligent
            platform.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9, duration: 0.8 }}
            className="mt-12"
          >
            <MagneticButton
              onClick={() =>
                toolsRef.current?.scrollIntoView({ behavior: "smooth" })
              }
              className="group inline-flex items-center gap-4 text-[11px] font-semibold uppercase tracking-[0.3em] text-white"
            >
              Explore Systems
              <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/15 transition group-hover:rotate-45">
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </MagneticButton>
          </motion.div>
        </div>
      </section>

      {/* INTRO */}
      <section className="border-y border-white/[0.06] px-6 py-28 md:px-10 md:py-36 lg:px-16">
        <div className="mx-auto max-w-[1600px]">
          <p className="text-[10px] uppercase tracking-[0.4em] text-slate-500">
            The Suite
          </p>

          <h2 className="mt-8 max-w-6xl text-[clamp(36px,5vw,80px)] font-bold leading-[1.05] tracking-[-0.05em] text-slate-400">
            Different problems require different intelligence.
            <span className="text-white">
              {" "}Each system is built with a focused purpose.
            </span>
          </h2>
        </div>
      </section>

      {/* ORBIT */}
      <div ref={toolsRef}>
        <OrbitToolSection />
      </div>

      {/* STATS */}
      <section className="border-t border-white/[0.06] px-6 py-24 md:px-10 md:py-32 lg:px-16">
        <div className="mx-auto max-w-[1600px]">
          <p className="mb-16 text-[10px] uppercase tracking-[0.4em] text-slate-500">
            Platform Performance
          </p>

          <div className="grid border-t border-white/10 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Users, value: "1,247", label: "Active Users" },
              { icon: Shield, value: "99.9%", label: "System Uptime" },
              { icon: Award, value: "98.5%", label: "AI Accuracy" },
              { icon: TrendingUp, value: "42,800+", label: "Tasks Processed" },
            ].map((stat) => {
              const Icon = stat.icon;

              return (
                <div
                  key={stat.label}
                  className="border-b border-white/10 px-0 py-10 sm:px-8 lg:border-b-0 lg:border-r"
                >
                  <Icon className="mb-8 h-4 w-4 text-slate-600" />

                  <p className="text-4xl font-black tracking-tight md:text-5xl">
                    {stat.value}
                  </p>

                  <p className="mt-3 text-[10px] uppercase tracking-[0.2em] text-slate-500">
                    {stat.label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative overflow-hidden border-t border-white/[0.06]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.08),transparent_60%)]" />

        <div className="relative mx-auto max-w-[1600px] px-6 py-36 text-center md:px-10 md:py-48 lg:px-16">
          <p className="text-[10px] uppercase tracking-[0.4em] text-slate-500">
            Alpha AI Suite
          </p>

          <h2 className="mx-auto mt-8 max-w-5xl text-[clamp(48px,7vw,120px)] font-black leading-[0.9] tracking-[-0.06em]">
            Intelligence built
            <br />
            for every workflow.
          </h2>

          <MagneticButton
            onClick={() =>
              toolsRef.current?.scrollIntoView({ behavior: "smooth" })
            }
            className="mt-12 inline-flex items-center gap-4 rounded-full border border-white/10 px-7 py-4 text-[10px] font-semibold uppercase tracking-[0.25em] transition hover:border-cyan-400/40 hover:bg-cyan-400/5"
          >
            Explore the Suite
            <ArrowUpRight className="h-4 w-4 text-cyan-300" />
          </MagneticButton>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-white/[0.06] px-6 py-10 md:px-10 lg:px-16">
        <div className="mx-auto flex max-w-[1600px] flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10">
              <Sparkles className="h-4 w-4 text-cyan-300" />
            </div>

            <div>
              <p className="text-xs font-bold">ALPHA AI SUITE</p>
              <p className="mt-1 text-[9px] uppercase tracking-[0.18em] text-slate-500">
                Intelligent Workflow Systems
              </p>
            </div>
          </div>

          <div className="flex gap-6">
            {tools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="text-[10px] uppercase tracking-[0.15em] text-slate-500 transition hover:text-white"
              >
                {tool.title}
              </Link>
            ))}
          </div>

          <p className="text-[9px] uppercase tracking-[0.18em] text-slate-600">
            © 2026 Alpha AI Suite
          </p>
        </div>
      </footer>
    </main>
  );
}
