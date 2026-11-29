import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // O repositório já tem AGENTS.md na raiz. Sem isto o next dev grava outro em apps/web.
  agentRules: false,
  transpilePackages: [
    '@az-news/core',
    '@az-news/contracts',
    '@az-news/adapters',
    '@az-news/db',
  ],
};

export default nextConfig;
