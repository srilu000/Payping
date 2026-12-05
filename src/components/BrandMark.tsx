interface BrandMarkProps {
  size?: 'sm' | 'md';
}

export function BrandMark({ size = 'md' }: BrandMarkProps) {
  const iconSize = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <div
        className={`${iconSize} rounded-lg bg-blue-600 flex items-center justify-center shrink-0`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none">
          <path
            d="M5 6.5C5 5.67 5.67 5 6.5 5H13.5C16.26 5 18.5 7.24 18.5 10C18.5 12.76 16.26 15 13.5 15H9.5V19"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="17.5" cy="17.5" r="2.5" fill="#A78BFA" />
        </svg>
      </div>
      <span className={`${textSize} font-bold tracking-tight text-slate-900 font-display`}>
        PayPing
      </span>
    </div>
  );
}
