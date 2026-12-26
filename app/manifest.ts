import type { MetadataRoute } from 'next';

/**
 * Web-App-Manifest: WasJetzt lässt sich auf den Home-Bildschirm legen und
 * startet dann ohne Browserleiste. Dieselben Angaben nutzt die iOS-Hülle
 * unter `mobile/`.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'WasJetzt',
    short_name: 'WasJetzt',
    description: 'Dein Freizeitplan für Berlin und Brandenburg – mit Orten, Öffnungszeiten und Wegen.',
    start_url: '/',
    display: 'standalone',
    background_color: '#fbf8f5',
    theme_color: '#fbf8f5',
    lang: 'de',
    icons: [
      { src: '/icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  };
}
