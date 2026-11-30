import type { NextConfig } from "next";
import path from 'node:path';

const nextConfig: NextConfig = {
  ...(process.env.AGENTMART_RUNTIME === 'render' ? {
    env: { NEXT_PUBLIC_AUTH_MODE: 'agentmart' },
    serverExternalPackages: ['pg'],
    webpack(config, { webpack }) {
      config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^cloudflare:workers$/, (resource: { request: string }) => {
        resource.request = path.resolve(process.cwd(), 'lib/render-bindings.mjs');
      }));
      return config;
    },
  } : {}),
};

export default nextConfig;
