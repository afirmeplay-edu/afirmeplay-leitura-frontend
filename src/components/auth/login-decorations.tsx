export function LoginDecorations() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <svg className="absolute left-[4%] top-[6%] h-10 w-10 text-[#7C6BF0]/70 sm:h-12 sm:w-12" viewBox="0 0 48 48" fill="none">
        <path d="M6 24 42 8 28 40 22 26 6 24Z" fill="currentColor" opacity="0.85" />
        <path d="M22 26 42 8" stroke="#F8FAFF" strokeWidth="1.5" />
      </svg>

      <svg className="absolute right-[6%] top-[8%] hidden h-11 w-11 text-[#8B7CF6]/55 lg:block" viewBox="0 0 48 48" fill="none">
        <path d="M30 8 40 18 18 40 8 38 10 28 30 8Z" fill="#F6C453" />
        <path d="M30 8 40 18 36 22 26 12 30 8Z" fill="#F4A6C8" />
        <path d="M8 38 12 42" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
      </svg>

      <svg className="absolute bottom-[18%] left-[3%] hidden h-12 w-14 text-[#7C6BF0]/50 lg:block" viewBox="0 0 56 48" fill="none">
        <path d="M8 12c8-4 14-2 20 2 6-4 12-6 20-2v26c-8-4-14-2-20 2-6-4-12-6-20-2V12Z" fill="#C4B5FD" />
        <path d="M28 14v26" stroke="#F8FAFF" strokeWidth="1.5" />
      </svg>

      <span className="absolute left-[18%] top-[22%] h-2 w-2 rounded-full bg-[#F6C453]/80" />
      <span className="absolute left-[12%] top-[48%] h-1.5 w-1.5 rounded-full bg-[#A78BFA]/70" />
      <span className="absolute right-[18%] top-[28%] hidden h-2 w-2 rounded-full bg-[#93C5FD]/80 lg:block" />
      <span className="absolute bottom-[28%] right-[10%] h-1.5 w-1.5 rounded-full bg-[#F9A8D4]/80" />

      <svg className="absolute left-[28%] top-[12%] h-4 w-4 text-[#C4B5FD]" viewBox="0 0 16 16" fill="currentColor">
        <path d="M8 0 9.8 6.2 16 8 9.8 9.8 8 16 6.2 9.8 0 8 6.2 6.2 8 0Z" />
      </svg>
      <svg className="absolute right-[22%] top-[16%] hidden h-3.5 w-3.5 text-[#DDD6FE] lg:block" viewBox="0 0 16 16" fill="currentColor">
        <path d="M8 0 9.8 6.2 16 8 9.8 9.8 8 16 6.2 9.8 0 8 6.2 6.2 8 0Z" />
      </svg>
      <svg className="absolute bottom-[32%] left-[42%] hidden h-3 w-3 text-[#FDE68A] lg:block" viewBox="0 0 16 16" fill="currentColor">
        <path d="M8 0 9.8 6.2 16 8 9.8 9.8 8 16 6.2 9.8 0 8 6.2 6.2 8 0Z" />
      </svg>

      <div className="absolute left-[8%] top-[34%] hidden grid-cols-4 gap-1.5 opacity-40 lg:grid [@media(max-height:420px)]:hidden">
        {Array.from({ length: 12 }).map((_, index) => (
          <span key={index} className="h-1 w-1 rounded-full bg-[#93C5FD]" />
        ))}
      </div>
      <div className="absolute right-[8%] top-[42%] hidden grid-cols-3 gap-1.5 opacity-35 lg:grid">
        {Array.from({ length: 9 }).map((_, index) => (
          <span key={index} className="h-1 w-1 rounded-full bg-[#C4B5FD]" />
        ))}
      </div>

      <svg
        className="absolute bottom-0 left-0 h-[clamp(2.5rem,12dvh,7rem)] w-full"
        viewBox="0 0 1440 180"
        preserveAspectRatio="none"
      >
        <path
          fill="rgba(255,255,255,0.42)"
          d="M0 78c180 52 360-28 540 8 180 36 360-40 540-8 120 22 240 18 360-10v112H0V78Z"
        />
        <path
          fill="rgba(196,181,253,0.28)"
          d="M0 108c200 40 380-24 560 6 180 30 340-34 520-4 140 22 250 10 360-16v86H0v-72Z"
        />
      </svg>
    </div>
  );
}
