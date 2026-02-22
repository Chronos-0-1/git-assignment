import React from "react";

interface HeaderProps {
  onSearchClick?: () => void;
  onMenuClick?: () => void;
  showBack?: boolean;
  onBack?: () => void;
}

export function Header({ onSearchClick, onMenuClick, showBack, onBack }: HeaderProps) {
  return (
    <div className="sticky top-0 z-50 bg-[#050505]/95 backdrop-blur-sm border-b border-[rgba(255,255,255,0.05)] h-[64px] w-full flex items-center justify-between px-6 relative">
      {showBack ? (
        <button onClick={onBack} className="size-6 flex items-center justify-center">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M8 12.66L3.33 8L8 3.33" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.33" />
            <path d="M12.66 8H3.33" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.33" />
          </svg>
        </button>
      ) : (
        <button onClick={onMenuClick} className="size-6 flex flex-col justify-center gap-[5px]">
          <div className="w-4 h-[1.5px] bg-white rounded-full" />
          <div className="w-4 h-[1.5px] bg-white rounded-full" />
          <div className="w-4 h-[1.5px] bg-white rounded-full" />
        </button>
      )}
      <p className="absolute left-1/2 -translate-x-1/2 font-['Cinzel:Regular',sans-serif] text-[20px] text-white tracking-[-0.4px] leading-[20px]">ARTÉ</p>
      <div className="flex items-center gap-4">
        <button onClick={onSearchClick} className="size-6">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M21 21L16.66 16.66" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.25" />
            <path d="M11 19C15.4183 19 19 15.4183 19 11C19 6.58172 15.4183 3 11 3C6.58172 3 3 6.58172 3 11C3 15.4183 6.58172 19 11 19Z" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.25" />
          </svg>
        </button>
        <button className="size-6">
          <svg width="20" height="17" viewBox="0 0 20 17" fill="none">
            <path d="M1.01103 14.0715C0.880393 14.2146 0.794182 14.3926 0.762884 14.5838C0.731585 14.775 0.756548 14.9712 0.834735 15.1485C0.912922 15.3258 1.04096 15.4766 1.20328 15.5825C1.3656 15.6883 1.55521 15.7448 1.74903 15.7449H17.749C17.9428 15.745 18.1325 15.6888 18.2949 15.5831C18.4573 15.4774 18.5855 15.3268 18.6639 15.1496C18.7423 14.9725 18.7675 14.7763 18.7365 14.5851C18.7054 14.3939 18.6195 14.2158 18.489 14.0725C17.159 12.7019 15.749 11.2454 15.749 6.74783C15.749 5.15704 15.1169 3.63141 13.9917 2.50655C12.8665 1.3817 11.3403 0.749759 9.74903 0.749759C8.15773 0.749759 6.63161 1.3817 5.50639 2.50655C4.38117 3.63141 3.74903 5.15704 3.74903 6.74783C3.74903 11.2454 2.33803 12.7019 1.01103 14.0715Z" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.92" />
            <path d="M0.75 0.75C1.003 1.358 1.368 1.863 1.807 2.214C2.245 2.565 2.743 2.75 3.25 2.75C3.757 2.75 4.254 2.565 4.693 2.214C5.132 1.863 5.497 1.358 5.75 0.75" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" transform="translate(6.5, 14)" />
          </svg>
        </button>
      </div>
    </div>
  );
}
