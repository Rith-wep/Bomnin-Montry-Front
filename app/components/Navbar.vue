<script setup>
import { computed, ref, onMounted } from 'vue';
import { GoogleLogin } from 'vue3-google-login';
import { useRouter } from 'vue-router'; 

const router = useRouter(); 

const config = useRuntimeConfig();
const hasGoogleClientId = computed(() => !!config.public.googleClientId);

// --- AUTH STATE & COOKIE (ជាប់ ៣០ ថ្ងៃ) ---
const user = useCookie('user_data', { maxAge: 60 * 60 * 24 * 30, path: '/' }); 
const authToken = useCookie('auth_token', { maxAge: 60 * 60 * 24 * 30, path: '/' });

const isProfileMenuOpen = ref(false); 
const isLoading = ref(false);
// const isLoginModalOpen = ref(false);
const isLoginModalOpen = useState('loginModal', () => false);
const isCheckingSession = ref(!!authToken.value && !user.value);
// Start as false for SSR consistency
// const isCheckingSession = ref(false); 

const openLoginModal = () => isLoginModalOpen.value = true;
const closeLoginModal = () => isLoginModalOpen.value = false;
const toggleProfileMenu = () => isProfileMenuOpen.value = !isProfileMenuOpen.value;

const handleSignOut = async () => {
  authToken.value = null; 
  user.value = null;      
  isProfileMenuOpen.value = false;
  window.location.reload(); 
};

// --- FUNCTION កាត់ទំហំរូបភាពពី Google ឱ្យលោតចេញមកលឿន ---
const getOptimizedAvatar = (url, name) => {
    const defaultName = name || 'Guest';
    if (!url) return `https://ui-avatars.com/api/?name=${defaultName}&background=1e3a8a&color=fff`;
    
    if (url.includes('googleusercontent.com')) {
        return url.split('=')[0] + '=s120-c';
    }
    return url;
};

const handleImageError = (event) => {
    event.target.onerror = null;
    const name = encodeURIComponent(user.value?.name || 'User');
    event.target.src = `https://ui-avatars.com/api/?name=${name}&background=1e3a8a&color=fff&rounded=true&bold=true`;
};

// 1. CHECK SESSION ON LOAD (Background Sync)
onMounted(async () => {
  if (authToken.value) {
      try {
        const data = await $fetch(`${config.public.apiBase}/user`, {
          headers: {
            'Accept': 'application/json',
            'Authorization': `Bearer ${authToken.value}` 
          }   
        });
        if (data) {
          user.value = data; 
        }
      } catch (error) {
        console.error("Session sync issue:", error);
        if (error.response?.status === 401) {
            authToken.value = null; 
            user.value = null;
        }
      } finally {
        isCheckingSession.value = false; 
      }
  }
});

// 2. មុខងារ Login ថ្មីជាមួយ Native Google Button
const handleGoogleLoginSuccess = async (response) => {
  try {
    isLoading.value = true;
    
    const data = await $fetch(`${config.public.apiBase}/auth/google/callback`, {
      method: 'POST',
      body: { 
        credential: response.credential, 
        driver: 'google' 
      }
    });

    if (data.token) {
        authToken.value = data.token;
        user.value = data.user; 
        closeLoginModal();
    }
  } catch (err) {
    console.error("Backend Verification Failed:", err);
    alert("មានបញ្ហាក្នុងការភ្ជាប់គណនី Google");
  } finally {
    isLoading.value = false;
  }
};

const menuItems = [
  { name: 'ទំព័រដើម', id: 'home', to: '/' },
  { name: 'អនុវត្តប្រចាំថ្ងៃ', id: 'daily', to: '/daily' },
  { name: 'ពិន្ទុប្រចាំសប្ដាហ៍', id: 'weekly', to: '/weekly' },
  { name: 'ប្រភពគោល', id: 'source', to: '/source' },
];
</script>

<template>
  <div class="relative w-full">
    <nav class="bg-[#1e3a8a] text-white relative z-10 shadow-md">
      <div class="container mx-auto py-3 px-4 md:py-0 flex flex-wrap justify-between items-center gap-y-2 lg:gap-0">
        
        <div class="order-1 flex items-center shrink-0">
            <NuxtLink to="/" class="flex items-center justify-center hover:opacity-90 transition-opacity">
                <img src="/logo.png" alt="Logo" class="w-16 h-16 md:w-20 md:h-20 lg:w-28 lg:h-28 object-contain" />
            </NuxtLink>
        </div>

        <div class="order-2 lg:order-3 flex items-center justify-end gap-2 md:gap-4 relative shrink-0 z-20">
           <NuxtLink 
              to="/chat"
              class="group flex items-center justify-center gap-1.5 md:gap-2 w-[120px] md:w-[140px] h-9 md:h-11 rounded-xl bg-gradient-to-r from-yellow-300 to-yellow-500 hover:from-yellow-300 hover:to-yellow-200 transition-all duration-300 shadow-[0_0_2px_3px_rgba(250,204,21,0.7)] hover:shadow-[0_0_5px_5px_rgba(250,204,21,0.9)] shrink-0"
            >
              <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 md:w-5 md:h-5 text-yellow-100 drop-shadow-[0_0_8px_rgba(253,224,71,0.8)] group-hover:drop-shadow-[0_0_12px_rgba(253,224,71,1)] transition-all duration-300 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="4" r="1"></circle>
                <line x1="12" y1="5" x2="12" y2="9"></line>
                <rect x="5" y="9" width="14" height="10" rx="3"></rect>
                <path d="M5 12H4a1 1 0 0 0-1 1v2a1 1 0 0 0 1 1h1"></path>
                <path d="M19 12h1a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-1"></path>
                <path d="M9 13h.01" stroke-width="2.5"></path>
                <path d="M15 13h.01" stroke-width="2.5"></path>
                <path d="M9.5 15.5a2.5 2.5 0 0 0 5 0"></path>
              </svg>
              <span class="text-[12px] md:text-[14px] lg:text-[15px] text-yellow-100 font-bold tracking-wide [text-shadow:0_0_10px_rgba(253,224,71,0.5)] whitespace-nowrap">
                AI ChatBot
              </span>
            </NuxtLink>

            <ClientOnly>
                <div v-if="isCheckingSession" class="w-9 h-9 md:w-11 md:h-11 rounded-full bg-blue-800/50 animate-pulse"></div>

                <div v-else-if="user" class="relative shrink-0">
                    <button @click="toggleProfileMenu" class="flex items-center gap-2 focus:outline-none transition-transform hover:scale-105">
                        <div class="w-9 h-9 md:w-11 md:h-11 rounded-full border-2 border-yellow-400 overflow-hidden shadow-md">
                              <img :src="getOptimizedAvatar(user?.avatar, user?.name)" @error="handleImageError" alt="Profile" class="w-full h-full object-cover bg-white" referrerpolicy="no-referrer">
                        </div>
                    </button>

                    <div v-if="isProfileMenuOpen" class="absolute right-0 mt-3 w-48 bg-white rounded-xl shadow-xl py-2 z-50 animate-fade-in-up border border-gray-100">
                        <div class="px-4 py-3 border-b border-gray-100">
                            <p class="text-sm font-bold text-gray-800 truncate">{{ user?.name }}</p>
                            <p class="text-xs text-gray-500 truncate">{{ user?.email }}</p>
                        </div>
                        <button @click="handleSignOut" class="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 font-siemreap transition-colors">
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg> ចាកចេញ
                        </button>
                        <div class="px-3 mt-4 mb-1">
                          <button 
                            @click="router.push('/profile')" 
                            class="mt-5 mb-2 relative group overflow-hidden bg-white text-blue-600 border-2 border-blue-500 font-kantumruy font-bold text-sm py-2.5 rounded-full shadow-sm hover:shadow-lg transition-all flex items-center justify-center gap-2 w-full"
                          >
                            <span class="absolute inset-0 bg-blue-50 opacity-0 group-hover:opacity-100 transition-opacity"></span>
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4 relative z-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                            <span class="relative z-10">គណនីរបស់ខ្ញុំ</span>
                          </button>
                        </div>
                    </div>

                    
                    <Teleport to="body">
                      <div v-if="isProfileMenuOpen" @click="isProfileMenuOpen = false" class="fixed inset-0 z-[90]"></div>
                    </Teleport>
                </div>

                <button 
                    v-else
                    @click="openLoginModal"
                    class="flex items-center justify-center gap-1.5 md:gap-2 w-[120px] md:w-[140px] h-9 md:h-11 rounded-xl shrink-0 bg-gradient-to-b from-yellow-300 to-yellow-500 hover:from-yellow-200 hover:to-yellow-400 text-blue-700 shadow-[0_0_15px_rgba(250,204,21,0.5)] transition-all transform hover:scale-105 border-t border-yellow-200"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="w-4 h-4 md:w-5 md:h-5 shrink-0">
                      <line x1="15" y1="12" x2="3" y2="12"></line>
                      <polyline points="10 7 15 12 10 17"></polyline>
                      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
                    </svg>
                    <span class="text-[12px] md:text-[14px] lg:text-[15px] font-kantumruy font-bold whitespace-nowrap">Login</span>
                </button>

                <template #fallback>
                    <div class="w-9 h-9 md:w-11 md:h-11 rounded-full bg-blue-800/50 animate-pulse"></div>
                </template>
            </ClientOnly>
        </div>

        <div class="order-3 lg:order-2 w-full lg:w-auto flex lg:flex-1 justify-start sm:justify-center items-center gap-5 md:gap-8 lg:gap-12 overflow-x-auto hide-scrollbar pt-2 lg:pt-0 border-t border-blue-700/50 lg:border-transparent mt-1 lg:mt-0 px-1 lg:px-0">
            <NuxtLink
                v-for="item in menuItems"
                :key="item.to"
                :to="item.to"
                class="font-moul text-[14px] md:text-[16px] lg:text-lg hover:text-yellow-300 transition-colors whitespace-nowrap cursor-pointer py-2 md:py-4 leading-loose"
                active-class="text-yellow-400 underline decoration-2 underline-offset-8"
                >
                {{ item.name }}
            </NuxtLink>
        </div>
      </div>
    </nav>
    
    <div class="bg-gradient-to-r from-blue-600 to-blue-700 text-white border-t border-blue-500 overflow-hidden relative h-10 flex items-center">
      <div class="absolute w-full overflow-hidden flex items-center">
         <div class="animate-marquee whitespace-nowrap flex items-center font-kantumruy">
            <span class="text-yellow-300 mr-4 text-sm md:text-lg pt-1">ប្រព័ន្ធបំណិនមន្ត្រីវិទ្យា សូមស្វាគមន៍!</span>
            <span class="text-sm md:text-lg pt-1">ភាពជោគជ័យដ៏អស្ចារ្យ ផ្ដើមចេញពីការស្គាល់ឫសគល់នៃជាតិ និងស្រុកទេសរបស់ខ្លួនបានច្បាស់ល្អ។</span>
         </div>
      </div>
    </div>

    <ClientOnly>
      <Teleport to="body">
        <transition
          enter-active-class="transition duration-200 ease-out"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition duration-150 ease-in"
          leave-from-class="opacity-100 scale-100"
          leave-to-class="opacity-0 scale-95"
        >
            <div v-if="isLoginModalOpen" class="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                <div @click.self="closeLoginModal" class="absolute inset-0"></div>
                <div class="bg-white rounded-3xl shadow-2xl w-full max-w-[480px] p-8 md:p-12 relative flex flex-col items-center">
                    
                    <button @click="closeLoginModal" class="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
  
                    <div class="mb-6 mt-4">
                        <img src="/logo.png" alt="Logo" class="w-32 md:w-40 object-contain" />
                    </div>
  
                    <h2 class="font-bold text-xl md:text-3xl text-[#1e3a8a] mb-6 text-center font-kantumruy tracking-tight">
                        ប្រព័ន្ធបំណិនមន្ត្រីវិទ្យា
                    </h2>
  
                    <div class="flex flex-col items-center justify-center w-full mb-6 relative">
                        <div v-if="isLoading" class="absolute inset-0 flex items-center justify-center bg-white/80 z-10 rounded-md">
                           <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                        </div>
                        
                        <div v-if="hasGoogleClientId" class="transform hover:scale-105 transition-transform duration-300">
                            <GoogleLogin :callback="handleGoogleLoginSuccess" />
                        </div>

                        <div v-else class="w-full rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm text-amber-800 font-kantumruy">
                            Google login is unavailable because `GOOGLE_CLIENT_ID` is not set.
                        </div>
                    </div>
  
                    <div class="text-center space-y-2">
                        <p class="text-gray-500 font-serif italic font-medium text-sm md:text-lg">"Know yourself, Know your country."</p>
                        <p class="text-gray-400 font-kantumruy text-sm md:text-lg">ស្គាល់ខ្លួនឯង ស្គាល់ប្រទេសជាតិ</p>
                    </div>
                </div>
            </div>
        </transition>
      </Teleport>
    </ClientOnly>

  </div>
</template>

<style scoped>
.animate-marquee {
  display: inline-block;
  padding-left: 100%;
  animation: marquee 20s linear infinite;
}

@keyframes marquee {
  0% { transform: translate(0, 0); }
  100% { transform: translate(-100%, 0); }
}

.hide-scrollbar::-webkit-scrollbar {
  display: none;
}
.hide-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}

@keyframes fadeInUp {
  from { opacity: 0; transform: translate3d(0, 10px, 0); }
  to { opacity: 1; transform: translate3d(0, 0, 0); }
}
.animate-fade-in-up {
  animation: fadeInUp 0.2s ease-out;
}
</style>
