"use client";

interface HeroSlideProps {
  image: string;
  title: string;
  description: string;
}

export default function HeroSlide({
  image,
  title,
  description,
}: HeroSlideProps) {
  return (
    <section
      className="relative h-screen bg-cover bg-center"
      style={{
        backgroundImage: `url(${image})`,
      }}
    >
      <div className="absolute inset-0 bg-black/60" />

      <div className="relative z-10 flex h-full items-center max-w-7xl mx-auto px-10">
        <div>
          <p className="uppercase tracking-[6px] text-[#A6CE39] mb-4">
            Welcome to Alpha AI
          </p>

          <h1 className="text-7xl font-extrabold text-white">
            {title}
          </h1>

          <p className="mt-8 max-w-2xl text-xl leading-9 text-gray-200">
            {description}
          </p>

          <div className="mt-10 flex gap-6">
            <button className="rounded-full bg-[#A6CE39] px-10 py-4 font-semibold text-black">
              Explore Solutions
            </button>

            <button className="rounded-full border border-white px-10 py-4 text-white">
              Learn More
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}