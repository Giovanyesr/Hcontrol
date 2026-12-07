import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://hcontrol.org.pe'
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/hotel/', '/recepcion/', '/admin/', '/portal/', '/login/'],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
