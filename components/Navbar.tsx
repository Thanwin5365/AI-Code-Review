"use client";

import Link from "next/link";
import { ChevronDown, Menu, Search } from "lucide-react";
import { useState } from "react";

export default function Navbar() {
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <header className="fixed top-0 left-0 w-full z-50 bg-[#A6CE39]/95 backdrop-blur-md shadow-lg">
      <div className="max-w-7xl mx-auto flex items-center justify-between h-20 px-6">

        {/* Logo */}
        <Link href="/" className="flex items-center gap-3">
          <img
            src="/alpha-data-logo.png"
            alt="Alpha Data"
            className="h-12 w-12 rounded-full"
          />

          <div>
            <h1 className="text-2xl font-bold text-white">
              Alpha AI
            </h1>

            <p className="text-xs text-white/80">
              Powered by Alpha Data
            </p>
          </div>
        </Link>

        {/* Desktop Menu */}
        <nav className="hidden lg:flex items-center gap-8 font-medium text-white">

          <button className="flex items-center gap-1 hover:text-black transition">
            Solutions
            <ChevronDown size={18} />
          </button>

          <button className="flex items-center gap-1 hover:text-black transition">
            Services
            <ChevronDown size={18} />
          </button>

          <button className="flex items-center gap-1 hover:text-black transition">
            Products
            <ChevronDown size={18} />
          </button>

          <button className="hover:text-black transition">
            Partners
          </button>

          <button className="hover:text-black transition">
            About
          </button>

          <button className="hover:text-black transition">
            Contact
          </button>

        </nav>

        {/* Right Side */}
        <div className="flex items-center gap-4">

          <button className="hidden lg:flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#7BB900] hover:scale-110 transition">
            <Search size={20} />
          </button>

          <button
            onClick={() => setMobileMenu(!mobileMenu)}
            className="lg:hidden text-white"
          >
            <Menu size={30} />
          </button>

        </div>

      </div>

      {/* Mobile Menu */}
      {mobileMenu && (
        <div className="lg:hidden bg-[#A6CE39] text-white px-6 pb-5 space-y-4">

          <p>Solutions</p>
          <p>Services</p>
          <p>Products</p>
          <p>Partners</p>
          <p>About</p>
          <p>Contact</p>

        </div>
      )}
    </header>
  );
}