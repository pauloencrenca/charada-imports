const API_URL = process.env.API_URL ?? 'http://localhost:3001';

export default {
  poweredByHeader: false,
  agentRules: false, // não gerar AGENTS.md a cada npm run dev
  // Para o navegador, site e API ficam na MESMA origem: pedidos para /api/* são repassados ao Express.
  // Isso simplifica cookies de sessão e proteção CSRF nas próximas etapas.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
};
