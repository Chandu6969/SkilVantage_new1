export function LoginScene() {
  return (
    <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="login-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e7eefc" />
          <stop offset="45%" stopColor="#d5e4f8" />
          <stop offset="100%" stopColor="#b7ccea" />
        </linearGradient>
      </defs>
      <rect width="1440" height="900" fill="url(#login-sky)" />
      <g fill="#f7f9ff">
        <ellipse cx="180" cy="78" rx="92" ry="34" />
        <ellipse cx="250" cy="64" rx="70" ry="28" />
        <ellipse cx="130" cy="96" rx="64" ry="24" />
        <ellipse cx="620" cy="54" rx="110" ry="36" />
        <ellipse cx="720" cy="70" rx="78" ry="26" />
        <ellipse cx="1120" cy="86" rx="120" ry="38" />
        <ellipse cx="1220" cy="64" rx="80" ry="28" />
        <ellipse cx="1040" cy="108" rx="70" ry="22" />
      </g>
      <path fill="#c5d6f0" d="M0 430 L160 300 L300 390 L470 250 L640 400 L820 230 L1020 380 L1200 260 L1440 390 L1440 900 L0 900 Z" />
      <path fill="#8eafd6" d="M0 520 L150 390 L310 500 L490 360 L680 510 L860 370 L1060 500 L1240 400 L1440 500 L1440 900 L0 900 Z" />
      <path fill="#5d8cbc" d="M0 620 L180 470 L360 600 L540 490 L740 640 L940 500 L1140 630 L1440 520 L1440 900 L0 900 Z" />
      <path fill="#2f628f" d="M0 720 L220 560 L420 700 L640 580 L860 730 L1080 600 L1280 720 L1440 640 L1440 900 L0 900 Z" />
      <path fill="#1a456c" d="M0 800 C220 740 420 820 680 770 C940 720 1180 830 1440 760 L1440 900 L0 900 Z" />
      <g fill="none" stroke="#1a2740" strokeWidth="2.4" strokeLinecap="round">
        <path d="M150 170q12-16 22 0" />
        <path d="M172 170q12-16 22 0" />
        <path d="M210 148q11-14 20 0" />
        <path d="M230 148q11-14 20 0" />
        <path d="M1040 150q12-16 22 0" />
        <path d="M1062 150q12-16 22 0" />
        <path d="M1160 176q11-14 20 0" />
        <path d="M1180 176q11-14 20 0" />
      </g>
      <g fill="#071422">
        <Pine x={70} h={430} />
        <Pine x={150} h={360} />
        <Pine x={40} h={300} />
        <Pine x={210} h={250} />
        <Pine x={1180} h={280} />
        <Pine x={1280} h={400} />
        <Pine x={1360} h={460} />
        <Pine x={1230} h={220} />
      </g>
    </svg>
  );
}

function Pine({ x, h }: { x: number; h: number }) {
  const base = 920;
  const top = base - h;
  const w = h * 0.22;
  return (
    <g>
      <polygon points={`${x},${top} ${x - w * 0.62},${top + h * 0.38} ${x + w * 0.62},${top + h * 0.38}`} />
      <polygon points={`${x},${top + h * 0.2} ${x - w * 0.86},${top + h * 0.62} ${x + w * 0.86},${top + h * 0.62}`} />
      <polygon points={`${x},${top + h * 0.4} ${x - w},${base - 8} ${x + w},${base - 8}`} />
    </g>
  );
}
