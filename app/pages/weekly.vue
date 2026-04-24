<script setup>
import { ref, computed, nextTick, onMounted } from 'vue';

// --- 1. STATE ---
const users = ref([]);
const allUsers = ref([]);
const isLoadingAll = ref(false);
const isLoading = ref(true);
const fetchError = ref(null);

const config = useRuntimeConfig();
const baseUrl = config.public.apiBase;

const searchText = ref('');
const isModalOpen = ref(false);
const selectedUser = ref(null);

const currentUser = useCookie('user_data');

// --- 2. FETCH DATA FROM LARAVEL ---
const fetchLeaderboard = async () => {
    isLoading.value = true;
    fetchError.value = null;
    try {
        const response = await $fetch(`${baseUrl}/leaderboard/weekly`, {
            headers: {
                'Accept': 'application/json'
            }
        });
        
        if (response) {
            users.value = response.map((user, index) => ({
                ...user,
                rank: index + 1
            }));
        }
    } catch (err) {
        console.error("Failed to fetch leaderboard:", err);
        fetchError.value = "មិនទាន់មានទិន្នន័យទេ!";
        users.value = []; 
    } finally {
        isLoading.value = false;
    }
};

const fetchAllLeaderboard = async () => {
    if (allUsers.value.length > 0 || isLoadingAll.value) return;
    isLoadingAll.value = true;
    try {
        const response = await $fetch(`${baseUrl}/leaderboard/weekly`, {
            query: { all: 1 },
            headers: { 'Accept': 'application/json' }
        });
        if (response) {
            allUsers.value = response.map((user, index) => ({
                ...user,
                rank: index + 1
            }));
        }
    } catch (err) {
        console.error("Failed to fetch full leaderboard:", err);
    } finally {
        isLoadingAll.value = false;
    }
};

onMounted(() => {
    fetchLeaderboard();
});

// --- 3. COMPUTED ---
const modalSource = computed(() => allUsers.value.length > 0 ? allUsers.value : users.value);

const filteredUsers = computed(() => {
    if (!searchText.value) return modalSource.value;
    const term = searchText.value.toLowerCase();
    return modalSource.value.filter(user =>
        user.name.toLowerCase().includes(term) ||
        user.rank.toString().includes(term)
    );
});

const topThree = computed(() => {
    if (users.value.length === 0) return [];
    const first = users.value.find(u => u.rank === 1);
    const second = users.value.find(u => u.rank === 2);
    const third = users.value.find(u => u.rank === 3);
    return [second, first, third].filter(Boolean);
});

const restUsers = computed(() => {
    return users.value.filter(u => u.rank > 3).slice(0, 15);
});

// --- 4. METHODS ---
const openModal = () => {
    isModalOpen.value = true;
    document.body.style.overflow = 'hidden';
    fetchAllLeaderboard();
};

const closeModal = () => {
    isModalOpen.value = false;
    searchText.value = '';
    document.body.style.overflow = 'auto';
};

const openUserProfile = (user) => {
    selectedUser.value = user;
};

const closeUserProfile = () => {
    selectedUser.value = null;
};

const getOptimizedAvatar = (url, name) => {
    const defaultName = name || 'User';
    if (!url) return `https://ui-avatars.com/api/?name=${encodeURIComponent(defaultName)}&background=1e3a8a&color=fff&rounded=true&bold=true`;
    if (url.includes('googleusercontent.com')) return url.split('=')[0] + '=s128-c';
    return url;
};

// 🔥 មុខងារលោតទៅរកឈ្មោះខ្លួនឯងនៅក្នុងតារាង (Jump to Me)
const jumpToMe = async () => {
    if (!currentUser.value || !currentUser.value.name) {
        alert("សូមភ្ជាប់គណនី (Login) ជាមុនសិន!");
        return;
    }

    const myEntry = modalSource.value.find(u => u.name === currentUser.value.name);

    if (!myEntry) {
        alert("ឈ្មោះរបស់អ្នកមិនស្ថិតនៅក្នុងបញ្ជីចំណាត់ថ្នាក់ប្រចាំសប្ដាហ៍មុនទេ!");
        return;
    }

    searchText.value = ''; 
    await nextTick(); // រង់ចាំឱ្យ Vue Render តារាងពេញលេញសិន
    
    // ស្វែងរកទីតាំង Row របស់ខ្លួនឯង ហើយ Scroll ទៅរក
    const myRow = document.getElementById(`user-row-${myEntry.rank}`);
    if (myRow) {
        myRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
        
        // លោតពណ៌ Highlight មួយភ្លែតដើម្បីឱ្យងាយស្រួលមើលឃើញ
        myRow.classList.add('ring-4', 'ring-blue-400', 'bg-blue-50', 'transition-all', 'duration-500');
        setTimeout(() => {
            myRow.classList.remove('ring-4', 'ring-blue-400', 'bg-blue-50');
        }, 2000);
    }
};

</script>
<template>
  <div class="min-h-screen font-kantumruy px-4 -mt-16 md:mt-5 lg:-mt-12">
    <div class="max-w-6xl mx-auto">
        
        <div v-if="isLoading" class="flex flex-col items-center justify-center py-20">
            <div class="animate-spin rounded-full h-12 w-12 border-b-4 border-blue-600 mb-4"></div>
            <p class="text-gray-500 font-bold">កំពុងទាញយកទិន្នន័យចំណាត់ថ្នាក់សប្ដាហ៍មុន...</p>
        </div>

        <div v-else-if="fetchError" class="text-center py-20 text-red-500 bg-white rounded-3xl shadow-sm p-8">
            <h1 class="text-2xl font-bold mb-2">មានបញ្ហា</h1>
            <p>{{ fetchError }}</p>
            <button @click="fetchLeaderboard" class="mt-4 bg-blue-600 text-white px-6 py-2 rounded-full hover:bg-blue-700 transition">សាកល្បងម្ដងទៀត</button>
        </div>

        <div v-else-if="users.length > 0">
            <div v-if="topThree.length > 0" class="flex flex-row justify-center items-end gap-10 md:gap-x-20 mb-8 md:mb-10 mt-12 md:mt-16">
                <div v-for="(user, idx) in topThree" :key="user.rank" @click="openUserProfile(user)" class="relative flex flex-col items-center group duration-300 hover:-translate-y-1 transition-all cursor-pointer" :class="{'order-2 -mt-6 md:-mt-12 z-20 scale-105 md:scale-110': user.rank === 1, 'order-1 z-10': user.rank === 2, 'order-3 z-10': user.rank === 3}">
                    <div class="rounded-2xl md:rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.1)] p-3 md:p-6 w-[105px] sm:w-36 md:w-48 flex flex-col items-center border-b-4 relative overflow-hidden bg-white hover:bg-gray-50 transition-colors" :class="{'border-yellow-400': user.rank === 1, 'border-gray-300': user.rank === 2, 'border-orange-300': user.rank === 3}">
                        <div class="absolute top-2 right-2 md:top-4 md:right-4 text-xl md:text-4xl font-black opacity-40 font-sans" :class="{'text-yellow-400': user.rank === 1, 'text-gray-500': user.rank === 2, 'text-orange-500': user.rank === 3}">#{{ user.rank }}</div>
                        <div class="w-14 h-14 md:w-24 md:h-24 rounded-full p-1 mb-2 md:mb-4 relative" :class="{'bg-gradient-to-tr from-yellow-300 to-yellow-500 shadow-yellow-200 shadow-xl': user.rank === 1, 'bg-gradient-to-tr from-gray-200 to-gray-400 shadow-gray-200 shadow-lg': user.rank === 2, 'bg-gradient-to-tr from-orange-200 to-orange-400 shadow-orange-200 shadow-lg': user.rank === 3}">
                            <img :src="getOptimizedAvatar(user.avatar, user.name)" class="w-full h-full rounded-full object-cover object-center border-2 md:border-4 border-white" alt="Avatar" referrerpolicy="no-referrer">
                        </div>
                        <h3 class="font-kantumruy text-[12px] md:text-lg text-gray-800 font-bold text-center mb-1 w-full truncate">{{ user.name }}</h3>
                        <p class="text-[9px] md:text-xs text-gray-500 italic mb-3 md:mb-4 text-center h-6 md:h-8 flex items-center justify-center leading-tight px-1 line-clamp-2">"{{ user.bio }}"</p>
                        <div class="bg-blue-50 text-blue-800 font-bold px-3 py-1 md:px-6 md:py-2 rounded-full text-[11px] md:text-xl shadow-inner font-kantumruy">{{ user.score }}</div>
                    </div>
                </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 md:gap-4 mb-8">
                <div v-for="user in restUsers" :key="user.rank" @click="openUserProfile(user)" class="bg-white rounded-2xl shadow-sm border border-gray-100 hover:shadow-lg hover:-translate-y-1 transition-all duration-200 p-3 md:p-4 flex flex-col items-center gap-2 md:gap-3 relative overflow-hidden group cursor-pointer hover:bg-blue-50/50">
                    <div class="absolute top-2 left-2 md:left-3 font-bold text-gray-300 text-xs md:text-sm">#{{ user.rank }}</div>
                    <div class="relative mt-2">
                        <img :src="getOptimizedAvatar(user.avatar, user.name)" class="w-12 h-12 md:w-16 md:h-16 rounded-full object-cover object-center border-2 border-white shadow-sm group-hover:scale-105 transition-transform duration-300" referrerpolicy="no-referrer">
                    </div>
                    <div class="text-center w-full mb-1">
                        <h4 class="font-kantumruy text-xs md:text-sm font-bold text-gray-800 px-1 truncate">{{ user.name }}</h4>
                    </div>
                    <div class="font-kantumruy text-blue-700 font-bold text-[11px] md:text-sm bg-blue-50 px-4 py-1 rounded-full">{{ user.score }}</div>
                </div>
            </div>
            
            <div class="text-center mt-6">
                <button @click="openModal" class="bg-gradient-to-r from-blue-600 to-blue-800 text-white font-kantumruy px-8 py-3 rounded-full shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-300 text-sm md:text-base">
                    មើលតារាងពេញ
                </button>
            </div>
        </div>
        
        <div v-else class="text-center py-20 text-gray-500">
             <h1 class="text-2xl font-bold mb-2">មិនទាន់មានទិន្នន័យចំណាត់ថ្នាក់ទេ</h1>
             <p>សូមចូលរួមឆ្លើយសំណួរដើម្បីក្លាយជាអ្នកនាំមុខគេប្រចាំសប្ដាហ៍!</p>
        </div>

    </div>

    <transition enter-active-class="transition duration-300 ease-out" enter-from-class="transform translate-y-full opacity-0" enter-to-class="transform translate-y-0 opacity-100" leave-active-class="transition duration-200 ease-in" leave-from-class="transform translate-y-0 opacity-100" leave-to-class="transform translate-y-full opacity-0">
        <div v-if="isModalOpen" class="fixed inset-0 z-[100] bg-gray-50 flex flex-col font-kantumruy overflow-hidden">
            
            <div class="bg-white px-4 py-4 md:py-6 shadow-sm border-b border-gray-200 z-10">
                <div class="max-w-4xl mx-auto flex flex-col gap-4">
                    
                    <div class="flex justify-between items-center bg-white border border-gray-300 rounded-full px-6 py-3 shadow-sm relative">
                        <h2 class="font-kantumruy text-lg md:text-xl text-gray-800 font-bold">តារាងពិន្ទុពេញ</h2>
                        <button @click="closeModal" class="text-gray-400 hover:text-red-500 transition-colors">
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
                        </button>
                    </div>

                    <div class="flex items-center gap-3">
                        <div class="relative flex-1">
                            <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-gray-400 absolute left-4 top-1/2 transform -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
                            <input 
                                type="text" 
                                v-model="searchText"
                                placeholder="ស្វែងរកឈ្មោះសមាជិក..."
                                class="w-full bg-white border border-gray-300 rounded-full px-4 py-3 pl-12 pr-12 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 shadow-sm text-gray-700 transition-all"
                            >
                        </div>
                        
                        <button @click="jumpToMe" title="find me" class="bg-white border border-gray-300 rounded-full p-2.5 hover:bg-blue-50 hover:border-blue-300 transition-colors shadow-sm flex-shrink-0 relative">
                            <img src="/icons/search/search.png" alt="find me" class="h-6 w-6 text-blue-600 group-hover:scale-[6] transition-transform">
                        </button>
                    </div>

                </div>
            </div>

            <div class="flex-1 overflow-y-auto p-2 md:p-4 custom-scrollbar bg-gray-50 scroll-smooth">
                <div class="max-w-4xl mx-auto bg-white rounded-3xl shadow-sm border border-gray-200 p-2 md:p-6 pb-20">
                    
                    <div class="flex justify-between items-center px-4 md:px-6 py-4 border-b border-gray-100 text-gray-800 font-bold text-xs md:text-sm">
                        <div class="w-12 md:w-20 text-center">លេខ</div>
                        <div class="flex-1 text-left px-2 md:px-4">ឈ្មោះសមាជិក</div>
                        <div class="w-20 md:w-24 text-right">ពិន្ទុ</div>
                    </div>

                    <div class="flex flex-col gap-2 mt-4">
                        <div 
                            v-for="user in filteredUsers" 
                            :key="user.rank"
                            :id="`user-row-${user.rank}`" 
                            @click="openUserProfile(user)"
                            class="flex items-center justify-between p-2 md:p-3 border border-gray-200 rounded-2xl hover:bg-gray-50 hover:border-blue-300 cursor-pointer transition-all duration-200 bg-white shadow-sm"
                        >
                            <div class="w-12 md:w-20 flex justify-center text-2xl md:text-3xl">
                                <span v-if="user.rank === 1">🥇</span>
                                <span v-else-if="user.rank === 2">🥈</span>
                                <span v-else-if="user.rank === 3">🥉</span>
                                <div v-else class="w-7 h-7 md:w-8 md:h-8 rounded-full bg-yellow-50 text-yellow-600 border border-yellow-200 flex items-center justify-center text-[11px] md:text-sm font-bold">
                                    {{ user.rank }}
                                </div>
                            </div>

                            <div class="flex-1 flex items-center gap-3 px-2 md:px-4 min-w-0">
                                <img :src="getOptimizedAvatar(user.avatar, user.name)" class="w-10 h-10 md:w-12 md:h-12 rounded-full object-cover border border-gray-200 flex-shrink-0" alt="Avatar" referrerpolicy="no-referrer">
                                <div class="min-w-0">
                                    <h4 class="font-bold text-gray-800 text-[13px] md:text-base truncate">{{ user.name }}</h4>
                                    <p class="text-[10px] md:text-xs text-gray-500 truncate">{{ user.bio }}</p>
                                </div>
                            </div>

                            <div class="w-20 md:w-24 text-right text-gray-600 font-bold text-[13px] md:text-base pr-2">
                                {{ user.score }}
                            </div>
                        </div>

                        <div v-if="filteredUsers.length === 0" class="text-center text-gray-500 py-10">
                            រកមិនឃើញទិន្នន័យទេ
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </transition>

    <transition enter-active-class="transition duration-200 ease-out" enter-from-class="opacity-0 scale-95" enter-to-class="opacity-100 scale-100" leave-active-class="transition duration-150 ease-in" leave-from-class="opacity-100 scale-100" leave-to-class="opacity-0 scale-95">
        <div v-if="selectedUser" class="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div @click="closeUserProfile" class="absolute inset-0"></div>
            
            <div class="bg-white rounded-[2rem] shadow-2xl w-full max-w-sm overflow-hidden relative z-10">
                
                <button @click="closeUserProfile" class="absolute top-4 right-4 bg-white/50 backdrop-blur-md rounded-full p-2 text-gray-800 hover:bg-white transition-colors z-20">
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd" /></svg>
                </button>

                <div class="h-32 bg-gradient-to-r from-blue-700 to-blue-900 relative">
                    <div class="absolute -bottom-4 right-6 bg-yellow-400 text-white font-bold px-4 py-1 rounded-full shadow-lg border-2 border-white z-10 text-sm">
                        Rank #{{ selectedUser.rank }}
                    </div>
                </div>

                <div class="px-6 pb-6 pt-0 relative flex flex-col items-center text-center">
                    
                    <div class="w-24 h-24 rounded-full border-4 border-white shadow-lg overflow-hidden -mt-12 bg-white mb-3">
                        <img :src="getOptimizedAvatar(selectedUser.avatar, selectedUser.name)" class="w-full h-full object-cover" referrerpolicy="no-referrer">
                    </div>

                    <h2 class="font-kantumruy font-bold text-xl text-gray-800 mb-2">{{ selectedUser.name }}</h2>
                    <p class="text-gray-500 text-[13px] md:text-sm italic mb-4 px-2 line-clamp-3">"{{ selectedUser.bio }}"</p>

                    <div class="w-full bg-blue-50 border border-blue-100 rounded-xl py-3 px-4 mb-4 flex justify-between items-center">
                        <span class="text-gray-600 text-[13px] md:text-sm font-bold">ពិន្ទុសប្ដាហ៍មុន</span>
                        <span class="font-kantumruy font-bold text-blue-800 text-lg md:text-xl">{{ selectedUser.score }}</span>
                    </div>

                    <div class="flex gap-3 justify-center" v-if="selectedUser.socials && selectedUser.socials.length > 0">
                        <a v-for="(link, idx) in selectedUser.socials" :key="idx" :href="link.url" target="_blank" 
                           class="w-10 h-10 rounded-full flex items-center justify-center text-white shadow-md hover:scale-110 transition-transform"
                           :class="{
                             'bg-blue-600': link.type === 'facebook',
                             'bg-blue-400': link.type === 'telegram',
                             'bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500': link.type === 'instagram',
                             'bg-black': link.type === 'tiktok'
                           }">
                            <svg v-if="link.type === 'facebook'" class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                            <svg v-if="link.type === 'telegram'" class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 11.944 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
                            <svg v-if="link.type === 'instagram'" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 2A3.75 3.75 0 0 0 4 7.75v8.5A3.75 3.75 0 0 0 7.75 20h8.5A3.75 3.75 0 0 0 20 16.25v-8.5A3.75 3.75 0 0 0 16.25 4h-8.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm5.25-3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5z"/></svg>
                            <svg v-if="link.type === 'tiktok'" class="h-5 w-5" fill="currentColor" viewBox="0 0 24 24"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 1 0-1 13.6 6.84 6.84 0 0 0 6.82-6.85V9.65a7.35 7.35 0 0 0 3.41 1.28V6.69z"/></svg>
                        </a>
                    </div>
                    <div v-else class="text-[13px] text-gray-400 italic mt-2">
                        មិនមានគណនីបណ្តាញសង្គមទេ
                    </div>
                </div>
            </div>
        </div>
    </transition>

  </div>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar { width: 6px; }
.custom-scrollbar::-webkit-scrollbar-track { background: #f8fafc; border-radius: 8px; }
.custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 8px; }
.custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
</style>