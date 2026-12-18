export function SunShareLogo({
  size = 32,
  lightText = false,
}: {
  size?: number;
  lightText?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="10" fill="#082C65" />
        <circle cx="18" cy="15.5" r="5.5" fill="#C9F75D" />
        <path
          d="M18 5.5V7.5M18 23.5V25.5M8 15.5H10M26 15.5H28M10.9 8.4L12.3 9.8M23.7 21.2L25.1 22.6M25.1 8.4L23.7 9.8M12.3 21.2L10.9 22.6"
          stroke="#38BDF8"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M9 26.5C12.2 24.4 15.4 23.6 18 23.6C20.6 23.6 23.8 24.4 27 26.5"
          stroke="#C9F75D"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
      <span
        className={`font-bold text-base tracking-tight ${
          lightText ? 'text-white' : 'text-[var(--text-primary)]'
        }`}
        style={{ fontFamily: 'var(--font-display)' }}
      >
        SunShare
      </span>
    </span>
  );
}
