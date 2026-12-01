import Link from 'next/link';

export default function Logo({ small = false }) {
  return (
    <Link href="/" className={small ? 'logo logo-pequeno' : 'logo'} aria-label="Charada Imports, página inicial">
      <span className="logo-selo" aria-hidden="true">?</span>
      <span className="logo-texto" aria-hidden="true">
        <span className="logo-nome">Charada</span>
        <span className="logo-script">Imports_</span>
      </span>
    </Link>
  );
}
