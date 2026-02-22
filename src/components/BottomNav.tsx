import React from "react";

type TabType = "home" | "explore" | "archive" | "profile";

interface BottomNavProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
}

export function BottomNav({ activeTab, onTabChange }: BottomNavProps) {
  return (
    <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[394px] z-50 bg-[#050505]/95 backdrop-blur-sm border-t border-[rgba(255,255,255,0.05)] h-[80px] flex items-center justify-between px-7">
      {/* Home */}
      <button onClick={() => onTabChange("home")} className="w-16 h-10 flex items-center justify-center">
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className={activeTab === "home" ? "opacity-100" : "opacity-40"}>
          <path d="M17.5 24.5V15.1667C17.5 14.8572 17.3771 14.5605 17.1583 14.3417C16.9395 14.1229 16.6428 14 16.3333 14H11.6667C11.3572 14 11.0605 14.1229 10.8417 14.3417C10.6229 14.5605 10.5 14.8572 10.5 15.1667V24.5" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.92" />
          <path d="M3.5 11.6667C3.49992 11.3272 3.57389 10.9919 3.71675 10.684C3.85962 10.3761 4.06793 10.1031 4.32717 9.88399L12.4938 2.88399C12.915 2.52805 13.4486 2.33276 14 2.33276C14.5514 2.33276 15.085 2.52805 15.5062 2.88399L23.6728 9.88399C23.9321 10.1031 24.1404 10.3761 24.2832 10.684C24.4261 10.9919 24.5001 11.3272 24.5 11.6667V22.1667C24.5 22.7855 24.2542 23.379 23.8166 23.8166C23.379 24.2542 22.7855 24.5 22.1667 24.5H5.83333C5.21449 24.5 4.621 24.2542 4.18342 23.8166C3.74583 23.379 3.5 22.7855 3.5 22.1667V11.6667Z" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.92" />
        </svg>
      </button>

      {/* Explore */}
      <button onClick={() => onTabChange("explore")} className="w-16 h-10 flex items-center justify-center">
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className={activeTab === "explore" ? "opacity-100" : "opacity-40"}>
          <path d="M18.9467 9.05334L16.842 15.3662C16.7274 15.7099 16.5344 16.0221 16.2783 16.2783C16.0221 16.5345 15.7098 16.7275 15.3662 16.842L9.05333 18.9467L11.158 12.6338C11.2725 12.2902 11.4655 11.9779 11.7217 11.7217C11.9779 11.4656 12.2901 11.2726 12.6338 11.158L18.9467 9.05334Z" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.92" />
          <path d="M14 25.6666C20.4433 25.6666 25.6667 20.4433 25.6667 14C25.6667 7.55665 20.4433 2.33331 14 2.33331C7.55667 2.33331 2.33333 7.55665 2.33333 14C2.33333 20.4433 7.55667 25.6666 14 25.6666Z" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.92" />
        </svg>
      </button>

      {/* Archive */}
      <button onClick={() => onTabChange("archive")} className="w-16 h-10 flex items-center justify-center">
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className={activeTab === "archive" ? "opacity-100" : "opacity-40"}>
          <path d="M25.6667 7H2.33333" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.92" />
          <path d="M25.6667 21H2.33333" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.92" />
          <path d="M7 2.33331V25.6666" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.92" />
          <path d="M21 2.33331V25.6666" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.92" />
        </svg>
      </button>

      {/* Profile */}
      <button onClick={() => onTabChange("profile")} className="relative w-16 h-10 flex items-center justify-center">
        <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className={activeTab === "profile" ? "opacity-100" : "opacity-40"}>
          <path d="M22.1667 24.5V22.1667C22.1667 20.929 21.675 19.742 20.7998 18.8668C19.9247 17.9917 18.7377 17.5 17.5 17.5H10.5C9.26234 17.5 8.07535 17.9917 7.20018 18.8668C6.32501 19.742 5.83335 20.929 5.83335 22.1667V24.5" fill="rgba(255,255,255,0.1)" />
          <path d="M22.1667 24.5V22.1667C22.1667 20.929 21.675 19.742 20.7998 18.8668C19.9247 17.9917 18.7377 17.5 17.5 17.5H10.5C9.26234 17.5 8.07535 17.9917 7.20018 18.8668C6.32501 19.742 5.83335 20.929 5.83335 22.1667V24.5" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.92" />
          <path d="M14 12.8333C16.5773 12.8333 18.6667 10.744 18.6667 8.16667C18.6667 5.58934 16.5773 3.5 14 3.5C11.4227 3.5 9.33335 5.58934 9.33335 8.16667C9.33335 10.744 11.4227 12.8333 14 12.8333Z" fill="rgba(255,255,255,0.1)" stroke="white" strokeLinecap="round" strokeLinejoin="round" strokeWidth="0.92" />
        </svg>
      </button>
    </div>
  );
}
