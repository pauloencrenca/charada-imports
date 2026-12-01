import fs from 'node:fs';
import path from 'node:path';
import Link from 'next/link';

// Logo oficial: coloque o arquivo em frontend/public/logo.png e ele passa a ser usado aqui.
// Sem o arquivo, aparece o nome em texto branco.
const HAS_LOGO = fs.existsSync(path.join(process.cwd(), 'public', 'logo.png'));

export default function Logo({ small = false }) {
  return (
    <Link href="/" className={small ? 'logo logo-pequeno' : 'logo'} aria-label="Charada Imports, página inicial">
      {HAS_LOGO ? (
        <img src="/logo.png" alt="" className="logo-img" />
      ) : (
        <span className="logo-texto" aria-hidden="true">Charada <span className="logo-imports">Imports</span></span>
      )}
    </Link>
  );
}
