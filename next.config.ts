import type { NextConfig } from 'next'

const config: NextConfig = {
  // Required by the platform: the build is packaged as a standalone bundle that
  // boots with `node server.js`, without shipping node_modules to the runtime.
  output: 'standalone',
}

export default config
