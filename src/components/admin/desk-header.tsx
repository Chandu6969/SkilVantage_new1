import { deskDate } from "@/lib/batches";

export function DeskHeader({
  eyebrow,
  title,
  subtitle,
  tone,
}: {
  eyebrow: string;
  title: React.ReactNode;
  subtitle: string;
  tone?: { from: string; to: string };
}) {
  return (
    <header className="desk-hero" style={tone ? { background: `linear-gradient(90deg, ${tone.from} 0%, ${tone.to} 100%)` } : undefined}>
      <div>
        <p className="desk-pill"><span className={`size-1.5 rounded-full ${tone ? "bg-white/80" : "bg-[#b8ffd4]"}`} /> {eyebrow}</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-white/80">{subtitle}</p>
      </div>
      <p className="shrink-0 text-sm text-white/90">{deskDate()}</p>
    </header>
  );
}

export function DeskTitle() {
  return (
    <>
      <span className="desk-skil">Skil</span>
      <span className="text-white">Vantage</span> Dashboard
    </>
  );
}
