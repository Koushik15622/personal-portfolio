function ResearchMark({ title, children, fontSize = 43 }) {
  return (
    <svg viewBox="0 0 500 500" width="100%" className="d-block" aria-hidden="true" focusable="false">
      <rect width="500" height="500" fill="white" />
      {children}
      <text x="250" y="380" textAnchor="middle" fontFamily="Arial, sans-serif"
        fontWeight="900" fontSize={fontSize} letterSpacing="-1.4" fill="black">
        {title}
      </text>
    </svg>
  );
}

export function FederationMark({ title }) {
  return (
    <ResearchMark title={title}>
      <path d="M250 233V212M250 233 155 284M250 233 345 284M250 233V293"
        fill="none" stroke="#14bcab" strokeWidth="16" strokeLinejoin="round" />
      <path fill="#095c75" d="M179 228a42 42 0 0 1 0-84 54 54 0 0 1 100-13
        37 37 0 0 1 53 22 38 38 0 0 1-7 75Z" />
      <g stroke="white" strokeWidth="10" fill="white">
        <path d="m206 189 39-38 48 38" fill="none" />
        <circle cx="206" cy="189" r="9" />
        <circle cx="245" cy="151" r="9" />
        <circle cx="293" cy="189" r="9" />
      </g>
      <g fill="#14bcab" stroke="white" strokeWidth="7">
        <rect x="127" y="261" width="56" height="56" rx="16" />
        <rect x="222" y="269" width="56" height="56" rx="16" />
        <rect x="317" y="261" width="56" height="56" rx="16" />
      </g>
    </ResearchMark>
  );
}
