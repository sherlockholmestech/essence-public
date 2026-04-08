export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@nuxtjs/supabase'
  ],

  devtools: {
    enabled: false
  },

  css: ['~/assets/css/main.css'],

  compatibilityDate: '2025-01-15',

  supabase: {
    types: '~/types/database.types.ts',
    redirectOptions: {
      login: '/auth/login',
      callback: '/confirm',
      exclude: ['/']
    }
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  runtimeConfig: {
    openrouterApiKey: process.env.OPENROUTER_API_KEY
  }
})
