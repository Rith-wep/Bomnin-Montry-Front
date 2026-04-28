// plugins/google-login.client.ts

import { GoogleLogin, googleSdkLoaded } from 'vue3-google-login'

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig()
  const googleClientId = config.public.googleClientId

  if (!googleClientId) {
    console.warn('GOOGLE_CLIENT_ID is not set; Google login is disabled in this environment.')
    return
  }

  nuxtApp.vueApp.component('GoogleLogin', GoogleLogin)

  const warmGoogleSdk = () => {
    googleSdkLoaded(() => {
      window.google?.accounts.id.initialize({
        client_id: googleClientId,
        use_fedcm_for_prompt: true,
        callback: () => {},
      })
    })
  }

  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(warmGoogleSdk, { timeout: 2500 })
  } else {
    window.setTimeout(warmGoogleSdk, 1200)
  }
})
