// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  
  modules: ['@nuxtjs/tailwindcss'],

  // ✅ Global CSS (correct place)
  css: [
    '@/assets/css/font.css'
  ],

  app: {
    head: {
      title: 'ប្រព័ន្ធបំណិនមន្ត្រីវិទ្យា',
      htmlAttrs: {
        lang: 'kh' 
      },
      meta: [
        { name: 'google', content: 'notranslate' }
      ]
    },
  },

  runtimeConfig: {
    // public: សម្រាប់ទិន្នន័យដែលអាចបង្ហាញឱ្យអ្នកប្រើប្រាស់ (Client-side) ឃើញបាន
    public: {
      googleClientId: process.env.GOOGLE_CLIENT_ID,
      apiBase: process.env.NUXT_PUBLIC_API_BASE || 'http://127.0.0.1:8000/api',
      aiBase: process.env.NUXT_PUBLIC_AI_BASE || 'http://127.0.0.1:8000',
    }
  }
})
