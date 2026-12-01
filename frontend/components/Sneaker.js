// Silhueta usada quando o produto ou o banner não tem foto.
export default function Sneaker({ className = '', label }) {
  return (
    <svg viewBox="0 0 200 100" className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      <path d="M14 74C14 58 22 46 40 42L70 30Q80 26 86 34L96 46Q120 52 150 56Q186 60 190 74Z" fill="currentColor" />
      <path d="M10 76H194V80Q194 88 184 88H22Q10 88 10 80Z" fill="#fff" />
    </svg>
  );
}
