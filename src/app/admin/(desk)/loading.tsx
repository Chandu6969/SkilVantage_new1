export default function DeskLoading() {
  return (
    <div className="sv-loader" role="status" aria-live="polite">
      <div className="sv-loader-inner">
        {/* eslint-disable-next-line @next/next/no-img-element -- small fixed brand mark, shown while the page loads */}
        <img src="/brand/skilvantage-logo.png" alt="" width={56} height={56} className="sv-loader-logo" />
        <p className="sv-loader-word" aria-hidden="true">SKILVANTAGE</p>
        <p className="sv-loader-tag" aria-hidden="true">LEARN • PRACTICE • GROW</p>
        <div className="sv-loader-track" aria-hidden="true"><span /></div>
      </div>
      <span className="sr-only">Loading</span>
    </div>
  );
}
