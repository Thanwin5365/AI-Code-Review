"use client";
import { motion, AnimatePresence } from "framer-motion";

import { useEffect, useState } from "react";

const slides = [
  {
    title: "Cyber Security",
    subtitle: "Protect Your Digital Future",
    image: "/images/hero/hero1.jpg",
  },
  {
    title: "Artificial Intelligence",
    subtitle: "Smarter Business with AI",
    image: "/images/hero/hero2.jpg",
  },
  {
    title: "Cloud Computing",
    subtitle: "Scale Your Business",
    image: "/images/hero/hero3.jpg",
  },
  {
    title: "Big Data",
    subtitle: "Transform Data into Insights",
    image: "/images/hero/hero4.jpg",
  },
  {
    title: "Digital Transformation",
    subtitle: "Empowering the Future",
    image: "/images/hero/hero5.jpg",
  },
];

export default function HeroSlider() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent((prev) => (prev + 1) % slides.length);
    }, 4000);

    return () => clearInterval(timer);
  }, []);

  // Previous Slide
  const prevSlide = () => {
    setCurrent((prev) => (prev - 1 + slides.length) % slides.length);
  };

  // Next Slide
  const nextSlide = () => {
    setCurrent((prev) => (prev + 1) % slides.length);
  };


  return (
 <section
  className="relative h-screen bg-cover bg-center transition-all duration-700"
  style={{
    backgroundImage: `url(${slides[current].image})`,
  }}
>
    
{/* Dark Overlay */}

    {/* Dark Overlay */}
    <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/55 to-black/30" />

    {/* Content */}
    <div className="relative z-10 flex h-full items-center">
  <AnimatePresence mode="wait">

    <motion.div
      key={current}
      initial={{ opacity: 0, x: -80 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 80 }}
      transition={{ duration: 0.7 }}
      className="max-w-3xl px-16 md:px-24"
    >

      <p className="uppercase tracking-[10px] text-[#A6CE39] text-sm md:text-base font-semibold">
        Welcome To Alpha Data AI
      </p>

      <h1 className="mt-6 text-5xl md:text-7xl font-extrabold leading-tight text-white">
        {slides[current].title}
      </h1>

      <p className="mt-6 max-w-xl text-lg md:text-2xl text-gray-200 leading-9">
        {slides[current].subtitle}
      </p>

      <div className="mt-10 flex gap-5">
        <button className="rounded-full bg-cyan-500 px-8 py-4 text-lg font-semibold text-white hover:bg-cyan-600 transition">
          Explore Services
        </button>

        <button className="rounded-full border-2 border-white px-8 py-4 text-lg font-semibold text-white hover:bg-white hover:text-black transition">
          Contact Us
        </button>
      </div>

      <div className="mt-14 text-gray-300 text-lg">
        <span className="text-cyan-400 font-bold">
          {String(current + 1).padStart(2, "0")}
        </span>
        <span> / </span>
        <span>{String(slides.length).padStart(2, "0")}</span>
      </div>

    </motion.div>

  </AnimatePresence>
</div>
    {/* Previous Button */}
    <button
      onClick={prevSlide}
      className="absolute left-8 top-1/2 -translate-y-1/2 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-black/50 text-3xl text-white backdrop-blur-md hover:bg-cyan-500 transition-all duration-300"
    >
      &#10094;
    </button>

    {/* Next Button */}
    <button
      onClick={nextSlide}
      className="absolute right-8 top-1/2 -translate-y-1/2 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-black/50 text-3xl text-white backdrop-blur-md hover:bg-cyan-500 transition-all duration-300"
    >
      &#10095;
    </button>
    {/* Slide Indicators */}
<div className="absolute bottom-10 left-1/2 z-50 flex -translate-x-1/2 gap-3">
  {slides.map((_, index) => (
    <button
      key={index}
      onClick={() => setCurrent(index)}
      className={`h-3 w-3 rounded-full transition-all duration-300 ${
        current === index
          ? "w-10 bg-cyan-400"
          : "bg-white/50 hover:bg-white"
      }`}
    />
  ))}
</div>
  </section>
);
}