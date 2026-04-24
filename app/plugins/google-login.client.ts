// plugins/google-login.client.ts

import vue3GoogleLogin from 'vue3-google-login'

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig()
  const googleClientId = config.public.googleClientId

  if (!googleClientId) {
    console.warn('GOOGLE_CLIENT_ID is not set; Google login is disabled in this environment.')
    return
  }

  nuxtApp.vueApp.use(vue3GoogleLogin, {
    clientId: googleClientId,
    config: {
        use_fedcm: true
    }
  })
})
