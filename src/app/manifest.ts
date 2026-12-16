import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'CertTrust Digital Certificates',
    short_name: 'CertTrust',
    start_url: '/',
    display: 'standalone',
    theme_color: '#24144f',
    background_color: '#24144f',
    icons: [192, 512].map((size) => ({
      src: `/certtrust-${size}.png`,
      sizes: `${size}x${size}`,
      type: 'image/png',
    })),
    shortcuts: [
      { name: 'Verify', url: '/verify' },
      { name: 'Wallet', url: '/wallet' },
    ],
  };
}
