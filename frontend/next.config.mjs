const API_URL = process.env.API_URL ?? 'http://localhost:3001';

// Cabeçalhos de segurança de todas as páginas. A CSP aqui só fecha o que não quebra nada
// (iframe de outro site, <object>, <base>): scripts do Mercado Pago, fotos do Cloudinary e o Next continuam livres.
// shortcut: CSP sem lista de scripts; apertar (script-src com nonce) só depois de testar o cartão com o Mercado Pago real.
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000' }, // navegador ignora em http (localhost)
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
];

export default {
  poweredByHeader: false,
  agentRules: false, // não gerar AGENTS.md a cada npm run dev
  // Para o navegador, site e API ficam na MESMA origem: pedidos para /api/* são repassados ao Express.
  // Isso simplifica cookies de sessão e proteção CSRF nas próximas etapas.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};
