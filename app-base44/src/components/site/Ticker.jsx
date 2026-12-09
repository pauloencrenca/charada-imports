export default function Ticker({ items, className = "bg-primary text-primary-foreground" }) {
  return (
    <div className={`overflow-hidden ${className}`} aria-hidden="true">
      <div className="flex w-max animate-marquee">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 items-center">
            {items.map((item) => (
              <span key={item} className="label-mono whitespace-nowrap px-6 py-2.5">
                {item}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}