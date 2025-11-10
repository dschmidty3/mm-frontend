import React from 'react';
import { useNavigate } from 'react-router-dom';

const Home = () => {
  const nav = useNavigate();

// button to register or login

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-800 to-slate-900 text-white">
      <div className="container mx-auto px-6 py-20 max-w-6xl">
        <div className="flex items-center justify-between">
          <div className="text-left max-w-2xl">
            <div className="mb-8">
              <h1 className="text-6xl font-extrabold leading-tight">From Manuscript to Published in <span className="text-blue-300">10 Minutes</span> — <span className="text-white">Guaranteed!</span></h1>
              <p className="mt-6 text-lg text-slate-200">AI-powered formatting that guarantees acceptance across Amazon KDP, IngramSpark, and Apple Books. From upload to published — in just 10 minutes.</p>
            </div>

            <div className="flex items-center space-x-4">
              <button onClick={() => nav('/workflow/start')} className="bg-blue-600 hover:bg-blue-700 px-6 py-3 rounded text-white font-medium">Start Formatting Now</button>
              <button onClick={() => nav('/workflow/start')} className="border border-white/30 px-6 py-3 rounded text-white/90">See How It Works</button>
            </div>
            <div className="mt-8 text-sm text-slate-300">Trusted by 10,000+ authors worldwide • ★ 4.9 / 5 average rating</div>
          </div>

          <div className="hidden md:block w-1/2">
            {/* Decorative hero image or illustration — use your own image */}
            <div className="w-full h-96 bg-gradient-to-br from-blue-700/40 to-slate-900 rounded-xl shadow-xl flex items-center justify-center">
              <div className="text-center">
                <img alt="book" src="/hero-book.png" className="w-56 mx-auto" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;
