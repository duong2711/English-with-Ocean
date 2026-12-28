export default defineNuxtConfig({
  compatibilityDate: '2025-10-01',
  devtools: { enabled: false },
  telemetry: false,
  app: {
    head: {
      title: 'LDD English · Sổ tay học tập',
      htmlAttrs: { lang: 'vi' },
      meta: [
        { name: 'robots', content: 'noindex' },
        { name: 'theme-color', content: '#f6f6f2' },
      ],
    },
  },
})
