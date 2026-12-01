import Link from 'next/link';

export default function Logo({ small = false }) {
  return (
    <Link href="/" className={small ? 'logo logo-pequeno' : 'logo'} aria-label="Charada Imports, página inicial">
      <span className="logo-selo" aria-hidden="true">?</span>
      <span className="logo-nome" aria-hidden="true">Charada<span className="ponto">.</span></span>
    </Link>
  );
}
