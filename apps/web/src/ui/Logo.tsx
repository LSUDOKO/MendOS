import { useId } from "react";

/** MendOS mark: four soft petals closing into a plus, the sign for "mend". */
export function Mark({ size = 36 }: { size?: number }) {
  const u = useId().replace(/:/g, "");
  return (
    <svg className="mark" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={`${u}p1`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe455" /><stop offset="1" stopColor="#ffc46b" /></linearGradient>
        <linearGradient id={`${u}p2`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f8c6dd" /><stop offset="1" stopColor="#e9a9d6" /></linearGradient>
        <linearGradient id={`${u}p3`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#c8e4f4" /><stop offset="1" stopColor="#a8c8f0" /></linearGradient>
        <linearGradient id={`${u}p4`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e4ec93" /><stop offset="1" stopColor="#bfe0a0" /></linearGradient>
      </defs>
      <rect x="22" y="3" width="20" height="27" rx="10" fill={`url(#${u}p1)`} />
      <rect x="34" y="22" width="27" height="20" rx="10" fill={`url(#${u}p2)`} />
      <rect x="22" y="34" width="20" height="27" rx="10" fill={`url(#${u}p3)`} />
      <rect x="3" y="22" width="27" height="20" rx="10" fill={`url(#${u}p4)`} />
      <rect x="27" y="17" width="10" height="30" rx="5" fill="#000" />
      <rect x="17" y="27" width="30" height="10" rx="5" fill="#000" />
    </svg>
  );
}

export function Wordmark({ size = 30 }: { size?: number }) {
  return (
    <span className="wordmark"><Mark size={size} />MendOS</span>
  );
}
