<script setup>
import { ref, onMounted, computed, watchEffect, inject } from 'vue';
import { useRouter } from 'vue-router'; 

const router = useRouter(); 

// --- USER STATE ---
const user = useCookie('user_data', { maxAge: 60 * 60 * 24 * 30, path: '/' }); 
const authToken = useCookie('auth_token', { maxAge: 60 * 60 * 24 * 30, path: '/' });

const isEditingBio = ref(false);
const newBio = ref('');
const isSavingBio = ref(false);

// 🔥 តារាងកិត្តិយស និងដើមឈើ
const leaderboardUsers = ref([]);
const isLeaderboardLoading = ref(true);

const config = useRuntimeConfig();
const baseUrl = config.public.apiBase;

const defaultVideoUrl = 'https://pub-527694ac75464b31baaf7bf68a76d622.r2.dev/video/1.mp4';
const treeProgress = ref({
    total_score: 0,
    current_level: 1,
    level_name: 'គ្រាប់ពូជ',
    max_level: 11,
    next_level_score: 501,
    progress_percentage: 0,
    video_url: defaultVideoUrl
});


const socialLinks = ref([]);
const isAddingSocial = ref(false);
const newSocialType = ref('facebook');
const newSocialUrl = ref('');

watchEffect(() => {
    if (user.value) {
        newBio.value = user.value.bio || '';
        socialLinks.value = user.value.socials || []; 
    }
});

const fetchUser = async () => {
    if (authToken.value) {
        try {
            const data = await $api('/user');
            if (data) {
                user.value = data; 
                fetchTreeProgress(); 
            }
        } catch (error) {
            console.error("Session sync issue:", error);
        }
    }
};

const fetchTreeProgress = async () => {
    if (!authToken.value) return;
    try {
        const data = await $api('/tree-progress');
        if (data) {
            treeProgress.value = data;
            
            // ១. ពេល API ដើរ តែមិនមានលីងវីដេអូជាប់មក
            if (!treeProgress.value.video_url) {
                treeProgress.value.video_url = defaultVideoUrl;
            }
        }
    } catch (error) {
        console.error("Failed to fetch tree progress:", error);
        
        // ២. ពេល Server Backend គាំង ឱ្យវាទាញវីដេអូពី Local ទៅបង្ហាញតែម្តង
        treeProgress.value.video_url = defaultVideoUrl;
    }
};

const fetchLeaderboard = async () => {
    isLeaderboardLoading.value = true;
    try {
        const response = await $api('/leaderboard/monthly');
        if (response) {
            leaderboardUsers.value = response;
        }
    } catch (err) {
        console.error("Failed to fetch leaderboard:", err);
    } finally {
        isLeaderboardLoading.value = false;
    }
};

const saveSocialsToDB = async (updatedSocials) => {
    if (!authToken.value) return;
    try {
        await $api('/user/socials', {
            method: 'PUT',
            body: { socials: updatedSocials }
        });
        if(user.value) user.value.socials = updatedSocials; 
    } catch (err) {
        console.error("Failed to save socials:", err);
    }
};

const buildSocialUrl = (type, raw) => {
    let input = raw.trim();
    if (!input) return '';

    if (type === 'telegram') {
        if (/^https?:\/\//i.test(input)) return input;
        let handle = input.replace(/^@+/, '').trim();
        if (/^\+?\d[\d\s-]*$/.test(handle)) {
            const digits = handle.replace(/[^\d]/g, '');
            return `https://t.me/+${digits}`;
        }
        return `https://t.me/${handle}`;
    }

    if (type === 'tiktok') {
        if (/^https?:\/\//i.test(input)) return input;
        const handle = input.replace(/^@+/, '').trim();
        return `https://www.tiktok.com/@${handle}`;
    }

    if (/^https?:\/\//i.test(input)) return input;
    if (type === 'facebook') return `https://facebook.com/${input.replace(/^@+/, '')}`;
    if (type === 'instagram') return `https://instagram.com/${input.replace(/^@+/, '')}`;
    return input;
};

const addSocialLink = async () => {
  const url = buildSocialUrl(newSocialType.value, newSocialUrl.value);
  if (!url) return;

  socialLinks.value.push({ type: newSocialType.value, url });
  await saveSocialsToDB(socialLinks.value);

  newSocialUrl.value = '';
  isAddingSocial.value = false;
};

const removeSocialLink = async (index) => {
    socialLinks.value.splice(index, 1);
    await saveSocialsToDB(socialLinks.value); 
};

const getOptimizedAvatar = (url, name) => {
    const defaultName = name || 'Guest';
    if (!url) return `https://ui-avatars.com/api/?name=${encodeURIComponent(defaultName)}&background=1e3a8a&color=fff&size=128`;
    
    if (url.includes('googleusercontent.com')) {
        return url.split('=')[0] + '=s120-c';
    }
    return url;
};

const handleImageError = (event) => {
    event.target.onerror = null; 
    const name = encodeURIComponent(user.value?.name || 'User');
    event.target.src = `https://ui-avatars.com/api/?name=${name}&background=1e3a8a&color=fff&rounded=true&bold=true&size=128`;
};

const openBioModal = () => {
    if (!user.value) {
        alert("សូមចូលគណនីជាមុនសិន ដើម្បីកែប្រែប្រវត្តិរូប។");
        return;
    }
    newBio.value = user.value.bio || '';
    isEditingBio.value = true;
};

const saveBio = async () => {
    if (!user.value) return;

    isSavingBio.value = true;
    const originalBio = user.value.bio; 
    user.value.bio = newBio.value;
    
    try {
        if (authToken.value) {
             await $api('/user/bio', {
                method: 'PUT', 
                body: { bio: newBio.value }
            });
        }
        isEditingBio.value = false;
    } catch (err) {
        console.error("Save to server failed:", err);
        alert("មានបញ្ហាក្នុងការរក្សាទុក។");
        user.value.bio = originalBio; 
        isEditingBio.value = false; 
    } finally {
        isSavingBio.value = false;
    }
};

onMounted(() => {
    fetchUser();
    fetchLeaderboard();
});

// FETCH CATEGORIES
const { data: apiResponse, pending, error } = await useFetch(`${baseUrl}/categories`, {
    headers: {
        'Accept': 'application/json',
        'Authorization': authToken.value ? `Bearer ${authToken.value}` : ''
    }
});

const courses = computed(() => {
  const staticLayout = [
    { key: 'Khmerology', header: 'ខេមរវិទ្យា និង មនុស្សសាស្ត្រ', theme: 'red', slugs: ['geography', 'anthropology', 'history', 'arts'] },
    { key: 'Administration', header: 'វិទ្យាសាស្ត្រនយោបាយ និង រដ្ឋបាល', theme: 'blue', slugs: ['rule-of-law', 'religion', 'politics', 'economy'] },
    { key: 'Skills', header: 'វិទ្យាសាស្ត្រអនុវត្ត និង ជំនាញវិជ្ជាជីវៈ', theme: 'green', slugs: ['agriculture', 'science', 'language', 'logic'] }
  ];

  const apiGroups = apiResponse.value?.data || apiResponse.value || {};
  let flatApiCategories = [];
  
  if (Array.isArray(apiGroups)) {
      flatApiCategories = apiGroups;
  } else if (typeof apiGroups === 'object') {
      flatApiCategories = Object.values(apiGroups).flat();
  }

  return staticLayout.map(section => ({
    ...section,
    items: section.slugs.map(slug => {
      // ស្វែងរកទិន្នន័យ (ដូចជា progress) ពី API បើមាន បើអត់ទេវានឹងកំណត់ត្រឹម 0 
      const apiCat = flatApiCategories.find(c => c && c.slug === slug);
      return {
        id: apiCat?.id || slug,
        slug: slug,
        title: getKhmerTitle(slug, apiCat?.name || ''), 
        quote: getQuoteForCategory(slug), 
        icon: getIconForCategory(section.icon, slug), 
        subItems: getSubItemsForCategory(slug),
        progress: apiCat?.progress || 0 
      };
    })
  }));
});

// HELPER FUNCTIONS
const getKhmerTitle = (slug, defaultName) => {
  const titles = { 'geography': 'ភូមិសាស្ត្រ & ធនធាន', 'anthropology': 'នរវិទ្យា & ប្រជាសាស្ត្រ', 'history': 'ប្រវត្តិសាស្ត្រ & អរិយធម៌', 'arts': 'សិល្បៈ & បេតិកភណ្ឌ', 'rule-of-law': 'នីតិរដ្ឋ & ការគ្រប់គ្រង', 'religion': 'ជំនឿ & សាសនា', 'politics': 'នយោបាយ & យុទ្ធសាស្ត្រ', 'economy': 'សេដ្ឋកិច្ច & សង្គមកិច្ច', 'agriculture': 'កសិកម្ម & ឧស្សាហកម្ម', 'science': 'វិទ្យាសាស្ត្រ & នវានុវត្តន៍', 'language': 'ភាសា & ទំនាក់ទំនង', 'logic': 'តក្កវិជ្ជា & QCM' };
  return titles[slug] || (defaultName || slug);
};
const getSubItemsForCategory = (slug) => {
  const mappings = { 'geography': ['ផែនទី, ព្រំដែន, ទន្លេ, រ៉ែ និងសក្តានុពលភូមិសាស្ត្រ ...'], 'anthropology': ['ជនជាតិ, ជំរឿន, យុវជន, ទេសន្តរប្រវេសន៍, កម្លាំងពលកម្ម ...'], 'history': ['សម័យកាល, ព្រឹត្តិការណ៍, មេរៀន, សន្ធិសញ្ញា, សង្គ្រាម និងសន្តិភាព, ... '], 'arts': ['ប្រាសាទ, របាំ, អក្សរសាស្ត្រ, UNESCO, បេតិកភណ្ឌ, បុណ្យជាតិ... ',], 'rule-of-law': ['រដ្ឋធម្មនុញ្ញ, លិខិតរដ្ឋបាល, សហលក្ខន្តិកៈ, វិមជ្ឈការ & វិសហមជ្ឈការ, ការផ្តល់សេវា ...',], 'religion': ['ពុទ្ធសាសនា, ទសពិធរាជធម៌, ក្រមសីលធម៌, សុខដុមនីយកម្មសាសនា ... '], 'politics': ['យុទ្ធសាស្រ្ដជាតិ, នយោបាយឈ្នះ-ឈ្នះ, ការទូត, អាស៊ាន ... '], 'economy': ['ហិរញ្ញវត្ថុសាធារណៈ, សេដ្ឋកិច្ច, ពន្ធដារ, វិនិយោគ, ពាណិជ្ជកម្មអន្តរជាតិ ...'], 'agriculture': ['ដំណាំយុទ្ធសាស្ត្រ, SME, ផលិតកម្ម, តំបន់សេដ្ឋកិច្ចពិសេស ...'], 'science': ['ឌីជីថល, AI, STEM, រដ្ឋាភិបាលឌីជីថល, សន្តិសុខសាយប័រ ...'], 'language': ['វេយ្យាករណ៍, ពាក្យ និង អំណាន, ការនិយាយ, របៀបសរសេរ ...'], 'logic': ['IQ, គណិតរដ្ឋបាល, ការគិត, ការដោះស្រាយបញ្ហា, ការគិតស៊ីជម្រៅ ... '] };
  return mappings[slug] || ['មេរៀនសង្ខេប', 'លំហាត់អនុវត្ត'];
};
const getQuoteForCategory = (slug) => {
  const quotes = { 'geography': '"ស្គាល់ទឹកដី ទើបការពារទឹកដីបាន"', 'anthropology': '"ស្គាល់មនុស្ស គឺស្គាល់កម្លាំងជាតិ"', 'history': '"ស្គាល់អតីតកាល ដើម្បីតម្រង់ទិសអនាគត"', 'arts': '"វប្បធម៌រលត់ ជាតិរលាយ"', 'rule-of-law': '"ច្បាប់ជាក្បួន តម្រាជាផ្លូវ"', 'religion': '"ចំណេះត្រូវគូនឹងគុណធម៌"', 'politics': '"ស្គាល់ស្ថានភាព ដើម្បីដឹកនាំជោគវាសនា"', 'economy': '"ពង្រឹងសេដ្ឋកិច្ច ដើម្បីឯករាជ្យភាព"', 'agriculture': '"ផលិតភាពជាមូលដ្ឋាននៃភាពរុងរឿង"', 'science': '"ទំនើបកម្ម ដើម្បីវឌ្ឍនភាព"', 'language': '"ភាសាជាស្ពាន ទំនាក់ទំនងជាកម្លាំង"', 'logic': '"គិតត្រឹមត្រូវ សម្រេចចិត្តច្បាស់លាស់"' };
  return quotes[slug] || '"ចំណេះដឹងគឺជាអំណាច"';
};
const getIconForCategory = (defaultIcon, slug) => {
    const icons = { 'history': 'history', 'arts': 'globe', 'religion': 'wheel', 'politics': 'strategy', 'economy': 'economy', 'science': 'robot', 'language': 'book', 'logic': 'gear' };
    return icons[slug] || defaultIcon;
};

const toKhmerNumeral = (num) => {
    if (num == null) return '០';
    const khmerDigits = ['០','១','២','៣','៤','៥','៦','៧','៨','៩'];
    return num.toString().split('').map(digit => khmerDigits[digit] || digit).join('');
};

// 🔥 ការកែប្រែថ្មី៖ បើ Server គាំង មិនអនុញ្ញាតឱ្យចូលមើលឡើយ ហើយលោត Error
const handleCourseClick = (item) => {
  if (error.value) {
    alert('មានបញ្ហាក្នុងការភ្ជាប់ទៅកាន់ Server សូមព្យាយាមម្តងទៀតនៅពេលក្រោយ។');
    return;
  }
  router.push(`/quiz/${item.slug}`);
};

const { isPlaying, currentTrackIndex, playlist, toggleMusic, nextTrack, prevTrack } = inject('music');
</script>

<template>
  <div class="w-full max-w-7xl mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 font-kantumruy bg-white -mt-8 md:mt-8 lg:-mt-4">
    
    <div class="lg:col-span-8 space-y-8 self-start">
      
      <div v-if="pending" class="text-center py-20">
         <div class="animate-spin text-4xl mb-2">⏳</div>
         <p class="text-gray-500 font-bold">កំពុងទាញយកទិន្នន័យ...</p>
      </div>

      <div v-else v-for="(section, sIndex) in courses" :key="sIndex" class="mb-10">
        
        <div class="rounded-[2rem] border-[3px] overflow-hidden bg-white shadow-sm"
             :class="{
                'border-[#00d1e0]': section.theme === 'red',
                'border-[#3b82f6]': section.theme === 'blue',
                'border-[#10b981]': section.theme === 'green'
             }">
             
             <div class="p-3 text-center text-white font-moul text-md md:text-lg shadow-sm"
                  :class="{
                    'bg-[#8b0000]': section.theme === 'red',
                    'bg-[#000080]': section.theme === 'blue',
                    'bg-[#064e3b]': section.theme === 'green'
                  }">
                {{ section.header }}
             </div>

             <div class="px-12 py-5 grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5 bg-white">
                <div 
                    v-for="(item, iIndex) in section.items" 
                    :key="iIndex" 
                    @click="handleCourseClick(item)" 
                    class="bg-white rounded-[1.5rem] relative flex flex-col h-full hover:shadow-2xl transition-all duration-300 cursor-pointer transform hover:-translate-y-1 border-[3px] overflow-hidden"
                    :class="{
                        'border-[#00d1e0] shadow-[0_0_15px_rgba(0,209,224,0.4)]': ((sIndex * 4) + iIndex + 1) === 1,
                        'border-[#4ade80] shadow-[0_0_15px_rgba(74,222,128,0.4)]': ((sIndex * 4) + iIndex + 1) === 2,
                        'border-[#fbbf24] shadow-[0_0_15px_rgba(251,191,36,0.4)]': ((sIndex * 4) + iIndex + 1) === 3,
                        'border-[#38bdf8] shadow-[0_0_15px_rgba(56,189,248,0.4)]': ((sIndex * 4) + iIndex + 1) === 4,
                        'border-[#60a5fa] shadow-[0_0_15px_rgba(96,165,250,0.4)]': ((sIndex * 4) + iIndex + 1) === 5,
                        'border-[#f472b6] shadow-[0_0_15px_rgba(244,114,182,0.4)]': ((sIndex * 4) + iIndex + 1) === 6,
                        'border-[#34d399] shadow-[0_0_15px_rgba(52,211,153,0.4)]': ((sIndex * 4) + iIndex + 1) === 7,
                        'border-[#facc15] shadow-[0_0_15px_rgba(250,204,21,0.4)]': ((sIndex * 4) + iIndex + 1) === 8,
                        'border-[#fcd34d] shadow-[0_0_15px_rgba(252,211,77,0.4)]': ((sIndex * 4) + iIndex + 1) === 9,
                        'border-[#2dd4bf] shadow-[0_0_15px_rgba(45,212,191,0.4)]': ((sIndex * 4) + iIndex + 1) === 10,
                        'border-[#3b82f6] shadow-[0_0_15px_rgba(59,130,246,0.4)]': ((sIndex * 4) + iIndex + 1) === 11,
                        'border-[#a3e635] shadow-[0_0_15px_rgba(163,230,53,0.4)]': ((sIndex * 4) + iIndex + 1) === 12
                    }"
                >
                    <div class="w-full text-center py-1 text-white font-kantumruy text-lg md:text-xl tracking-wide border-b border-black/5"
                         :class="{
                            'bg-[#d9665e]': section.theme === 'red',
                            'bg-[#749fd6]': section.theme === 'blue',
                            'bg-[#a7cf6b]': section.theme === 'green'
                         }"
                    >
                        {{ item.title }}
                    </div>

                    <div class="p-5 flex flex-col flex-1 bg-white">
                        <div class="flex items-center gap-2 mb-2">
                            <img :src="'/icons/block/block1.png'" alt="Quote" class="w-8 h-8 md:w-10 md:h-10 object-contain drop-shadow-sm shrink-0">
                            <p class="text-xs md:text-lg font-bold leading-relaxed flex-1"
                               :class="{
                                'text-[#8b0000]': section.theme === 'red',
                                'text-[#000080]': section.theme === 'blue',
                                'text-[#064e3b]': section.theme === 'green'
                               }"
                            >
                                {{ item.quote }}
                            </p>
                        </div>

                        <div class="flex items-start justify-between flex-1">
                            <div class="flex items-start gap-2 flex-1">
                                 <img :src="'/icons/block/block2.png'" alt="Pin" class="w-6 h-6 md:w-8 md:h-8 object-contain drop-shadow-sm shrink-0">
                                 <div class="text-[10px] text-xs md:text-md text-gray-700 font-medium">
                                     <span class="line-clamp-3">
                                        {{ item.subItems.join(', ') }}
                                     </span>
                                 </div>
                            </div>

                            <div class="w-16 h-16 md:w-[7rem] md:h-[7rem] shrink-0 relative">
                               <img 
                                    :src="`/icons/categories/${(sIndex * 4) + iIndex + 1}.png`" 
                                    alt="Category Icon" 
                                    class="w-full h-full object-contain drop-shadow-[0_8px_8px_rgba(0,0,0,0.2)] group-hover:scale-110 transition-transform duration-300"
                               >
                            </div>
                        </div>

                        <div class="mt-auto">
                            <div class="flex justify-end text-[15px] md:text-[20px] font-bold px-1 text-gray-500">
                               <span>{{ toKhmerNumeral(item.progress) }}%</span>
                            </div>
                            <div class="w-full bg-gray-200 rounded-full h-4 md:h-5 overflow-hidden shadow-inner border border-gray-100">
                                <div 
                                    class="h-full rounded-full transition-all duration-700 ease-out relative bg-gradient-to-r from-[#00d1e0] to-[#3b82f6]"
                                    :style="{ width: item.progress + '%' }"
                                ></div>
                            </div>
                        </div>

                    </div>
                </div>

             </div>
        </div>

      </div>
    </div>

    <div class="lg:col-span-4 space-y-10">
      <div class="bg-white rounded-[2rem] border-[3px] border-[#7dd3fc] shadow-[0_0_20px_rgba(125,211,252,0.5)] overflow-hidden relative group">
        <div class="h-28 bg-gradient-to-r from-red-900 to-black relative">
            <img src="https://images.unsplash.com/photo-1515462277126-2dd0c162007a?q=80&w=600&auto=format&fit=crop" class="w-full h-full object-cover opacity-50 mix-blend-overlay" alt="Banner">
        </div>

        <div class="flex flex-col items-center -mt-14 px-5 py-7">
          
          <div class="w-25 h-25 rounded-full border-4 border-white shadow-lg overflow-hidden bg-white z-10 relative group/avatar">
             <img 
                :src="getOptimizedAvatar(user?.avatar, user?.name)" 
                @error="handleImageError"
                alt="Profile" 
                class="w-full h-full object-cover bg-white"
                referrerpolicy="no-referrer"
             >
          </div>
          
          <h2 class="font-kantumruy text-2xl mt-2 mb-2 text-gray-800 font-bold text-center">
              {{ user?.name || 'ភ្ញៀវ (Guest)' }}
          </h2>

          <div 
            class="relative w-full text-center group/bio cursor-pointer hover:bg-gray-50 rounded-lg py-1 transition-colors" 
            @click="openBioModal"
            title="ចុចដើម្បីកែប្រែប្រវត្តិរូប"
          >
              <p class="text-gray-500 text-sm tracking-wide px-4 italic hover:text-blue-600 transition-colors">
                  {{ user?.bio || '( ចុចត្រង់នេះដើម្បីសរសេរ Bio )' }}
              </p>
              
              <button 
                v-if="user"
                class="absolute -right-2 top-0 text-gray-400 hover:text-blue-600 opacity-0 group-hover/bio:opacity-100 transition-opacity p-1"
              >
                <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </button>
          </div>

          <div class="flex items-center space-x-2 mt-4 font-bold text-lg text-gray-700" v-if="user">
            <span>Total Score:</span>
            <span>{{ user?.total_score || 0 }} </span>
            <span class="text-red-500 text-2xl drop-shadow-[0_0_10px_rgba(239,68,68,0.8)] animate-pulse">🔥</span>
          </div>

          <div class="mt-3 w-full flex flex-col items-center">
             <div class="flex gap-3 mb-2" v-if="socialLinks.length > 0">
                <a v-for="(link, index) in socialLinks" :key="index" :href="link.url" target="_blank" class="w-8 h-8 rounded-full flex items-center justify-center transition-transform hover:scale-110 text-white shadow-sm relative group"
                   :class="{
                     'bg-blue-600': link.type === 'facebook',
                     'bg-blue-400': link.type === 'telegram',
                     'bg-gradient-to-tr from-yellow-400 via-red-500 to-purple-500': link.type === 'instagram',
                     'bg-black': link.type === 'tiktok'
                   }">
                    <svg v-if="link.type === 'facebook'" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                    <svg v-if="link.type === 'telegram'" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 11.944 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/></svg>
                    <svg v-if="link.type === 'instagram'" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 2A3.75 3.75 0 0 0 4 7.75v8.5A3.75 3.75 0 0 0 7.75 20h8.5A3.75 3.75 0 0 0 20 16.25v-8.5A3.75 3.75 0 0 0 16.25 4h-8.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm5.25-3.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5z"/></svg>
                    <svg v-if="link.type === 'tiktok'" xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 1 0-1 13.6 6.84 6.84 0 0 0 6.82-6.85V9.65a7.35 7.35 0 0 0 3.41 1.28V6.69z"/></svg>

                    <button @click.prevent="removeSocialLink(index)" class="absolute -top-1 -right-1 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                         <svg xmlns="http://www.w3.org/2000/svg" class="h-2 w-2" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd" /></svg>
                    </button>
                </a>
             </div>

             <button v-if="!isAddingSocial && user" @click="isAddingSocial = true" class="text-[10px] text-blue-500 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1 rounded-full flex items-center gap-1 transition-colors">
                 <svg xmlns="http://www.w3.org/2000/svg" class="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                    <path fill-rule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clip-rule="evenodd" />
                 </svg>
                 បន្ថែមគណនី
             </button>

             <div v-if="isAddingSocial" class="bg-gray-50 p-3 rounded-xl border border-gray-100 w-full max-w-[200px] animate-fade-in-up">
                 <div class="flex justify-between items-center mb-2">
                     <span class="text-xs text-gray-500">បន្ថែមគណនី</span>
                     <button @click="isAddingSocial = false" class="text-gray-400 hover:text-red-500">
                         <svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clip-rule="evenodd" /></svg>
                     </button>
                 </div>
                 
                 <select v-model="newSocialType" class="w-full mb-2 text-xs p-1.5 rounded border border-gray-200 outline-none focus:border-blue-300 bg-white text-black">
                     <option value="facebook">Facebook</option>
                     <option value="telegram">Telegram</option>
                     <option value="instagram">Instagram</option>
                     <option value="tiktok">TikTok</option>
                 </select>
                 
                 <input v-model="newSocialUrl" type="text" placeholder="តំណភ្ជាប់ ឬ ឈ្មោះគណនី..." class="w-full mb-2 text-xs p-1.5 rounded border border-gray-200 outline-none focus:border-blue-300">
                 
                 <button @click="addSocialLink" class="w-full bg-blue-500 text-white text-xs py-1.5 rounded shadow-sm hover:bg-blue-600 font-bold transition-colors">រក្សាទុក</button>
             </div>
          </div>

          
          <div class="w-full px-12 mt-2 mb-1">
            <div class="bg-gradient-to-b from-blue-50 to-white rounded-3xl p-5 shadow-[0_8px_30px_rgb(0,0,0,0.06)] border border-blue-100 flex flex-col items-center relative overflow-hidden group">
                <div class="relative z-10 text-center w-full mb-2">
                    <h3 class="font-kantumruy text-base md:text-lg text-gray-900 mb-1 leading-tight">{{ playlist[currentTrackIndex].title }}</h3>
                    <p class="text-xs text-gray-400 tracking-widest uppercase">{{ playlist[currentTrackIndex].subtitle }}</p>
                </div>

                <div class="h-6 mb-4 flex items-center justify-center text-gray-300 text-xs tracking-[0.2em]">
                    <span v-if="!isPlaying">ផ្អាក</span>
                    <span v-else class="text-blue-400 animate-pulse">កំពុងលេង</span>
                </div>

                <div class="relative z-10 flex items-center justify-center gap-8 mb-4 w-full px-4">
                    <button @click="prevTrack" class="group text-gray-300 hover:text-gray-500 transition-colors focus:outline-none">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 md:h-10 md:w-10 fill-current" viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/></svg>
                    </button>
                    <div class="relative flex items-center justify-center">
                        <div class="absolute inset-0 bg-blue-100 rounded-full scale-125 opacity-50"></div>
                        <button @click="toggleMusic" class="relative w-20 h-20 rounded-full bg-[#3b82f6] text-white flex items-center justify-center shadow-xl hover:scale-105 transition-all duration-300 z-10 border-4 border-white ring-1 ring-blue-100">
                            <svg v-if="!isPlaying" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="w-10 h-10 pl-1"><path fill-rule="evenodd" d="M4.5 5.653c0-1.426 1.529-2.33 2.779-1.643l11.54 6.348c1.295.712 1.295 2.573 0 3.285L7.28 19.991c-1.25.687-2.779-.217-2.779-1.643V5.653z" clip-rule="evenodd" /></svg>
                            <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="w-10 h-10"><path fill-rule="evenodd" d="M6.75 5.25a.75.75 0 01.75-.75H9a.75.75 0 01.75.75v13.5a.75.75 0 01-.75.75H7.5a.75.75 0 01-.75-.75V5.25zm7.5 0A.75.75 0 0115 4.5h1.5a.75.75 0 01.75.75v13.5a.75.75 0 01-.75.75H15a.75.75 0 01-.75-.75V5.25z" clip-rule="evenodd" /></svg>
                        </button>
                    </div>
                    <button @click="nextTrack" class="group text-gray-300 hover:text-gray-500 transition-colors focus:outline-none">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-8 w-8 md:h-10 md:w-10 fill-current" viewBox="0 0 24 24"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>
                    </button>
                </div>
            </div>
          </div>
        </div>
      </div>

        <div class="bg-white rounded-[2rem] border-[3px] border-[#7dd3fc] shadow-[0_0_20px_rgba(125,211,252,0.5)] p-6 flex flex-col"> 
            <div class="flex items-center justify-center gap-4 mb-6">
                <div class="text-5xl drop-shadow-lg">🏆</div>
                <div class="text-left">
                    <h3 class="font-moul text-xl text-gray-800 mb-1 tracking-wide">តារាងកិត្តិយស</h3>
                    <p class="text-xs text-gray-500 font-semibold">ចំណាត់ថ្នាក់កំពូលទាំង១៥ ប្រចាំខែ</p>
                </div>
            </div>

            <div class="bg-gray-50 rounded-2xl p-4 w-full flex-1 border border-gray-100 shadow-inner">
                
                <div v-if="isLeaderboardLoading" class="text-center py-10">
                    <span class="animate-spin inline-block w-8 h-8 border-[3px] border-blue-600 border-t-transparent rounded-full"></span>
                </div>
                
                <div v-else-if="leaderboardUsers.length === 0" class="text-center py-10 text-gray-500 text-sm">
                    មិនទាន់មានទិន្នន័យចំណាត់ថ្នាក់ទេ
                </div>

                <div v-else>
                    <div class="flex justify-between items-center text-gray-500 text-[11px] md:text-xs font-bold mb-3 px-10">
                        <span>ឈ្មោះសមាជិក</span>
                        <span>ពិន្ទុ</span>
                    </div>

                    <ul class="flex flex-col space-y-2 text-sm w-full max-h-[500px] overflow-y-auto custom-scrollbar">
                        <li v-for="u in leaderboardUsers" :key="u.rank" 
                            class="flex items-center justify-between px-3 py-2.5 rounded-xl transition-all"
                            :class="{
                                'bg-gradient-to-r from-yellow-100/80 to-white border border-yellow-300 text-gray-800 shadow-sm': u.rank === 1,
                                'bg-gradient-to-r from-slate-200/80 to-white border border-slate-300 text-gray-800 shadow-sm': u.rank === 2,
                                'bg-gradient-to-r from-orange-100/80 to-white border border-orange-300 text-gray-800 shadow-sm': u.rank === 3,
                                'text-gray-700 hover:bg-gray-100 border border-transparent': u.rank > 3
                            }">
                            
                            <div class="flex items-center gap-3 min-w-0">
                                <div class="flex items-center justify-center w-8 shrink-0">
                                    <span v-if="u.rank === 1" class="text-[22px] drop-shadow-md">🥇</span>
                                    <span v-else-if="u.rank === 2" class="text-[22px] drop-shadow-md">🥈</span>
                                    <span v-else-if="u.rank === 3" class="text-[22px] drop-shadow-md">🥉</span>
                                    <span v-else class="text-gray-500 font-bold text-[15px]">{{ u.rank }}</span>
                                </div>
                                
                                <span class="truncate font-semibold tracking-wide" :class="{'text-gray-900': u.rank <= 3}">
                                    {{ u.name }}
                                </span>
                            </div>
                            
                            <span class="flex-shrink-0 font-bold tracking-wider" 
                                :class="{
                                    'text-yellow-400': u.rank === 1,
                                    'text-slate-400': u.rank === 2,
                                    'text-orange-900': u.rank === 3,
                                    'text-gray-500': u.rank > 3
                                }">
                                {{ u.score }}
                            </span>
                        </li>
                    </ul>
                </div>
            </div>
        </div> 
        

        <div class="w-full aspect-[2.5/4] rounded-[1.5rem] overflow-hidden bg-black relative border-[3px] border-[#7dd3fc] shadow-[0_0_20px_rgba(125,211,252,0.5)]">
    
            <div class="absolute top-5 left-1/2 transform -translate-x-1/2 bg-[#1e3a8a] text-white px-5 py-2 rounded-full font-bold text-[11px] shadow-lg z-20 tracking-widest border border-white/20 whitespace-nowrap">
                កម្រិតទី {{ treeProgress.current_level }} ៖ {{ treeProgress.level_name }}
            </div>
            
            <video 
                :key="treeProgress.video_url" 
                :src="treeProgress.video_url"
                autoplay 
                loop 
                muted 
                playsinline 
                class="absolute inset-0 w-full h-full object-cover z-10"
            >
                <!-- <source :src="treeProgress.video_url" type="video/mp4" /> -->
            </video>
            
            <div class="absolute bottom-4 left-1/2 transform -translate-x-1/2 w-3/4 z-20 bg-black/40 backdrop-blur-sm p-3 rounded-2xl border border-white/10">
                <div class="flex justify-between text-[11px] font-bold text-white mb-1.5 drop-shadow-md">
                    <span>ឆ្ពោះទៅកម្រិតបន្ទាប់</span>
                    <span>{{ treeProgress.progress_percentage }}%</span>
                </div>
                <div class="w-full h-1.5 bg-gray-600/50 rounded-full overflow-hidden">
                    <div class="h-full bg-green-400 rounded-full transition-all duration-700 shadow-[0_0_8px_rgba(74,222,128,0.8)]" :style="{ width: `${treeProgress.progress_percentage}%` }"></div>
                </div>
            </div>
        </div>
    </div>

    <transition enter-active-class="transition duration-200 ease-out" enter-from-class="opacity-0 scale-95" enter-to-class="opacity-100 scale-100" leave-active-class="transition duration-150 ease-in" leave-from-class="opacity-100 scale-100" leave-to-class="opacity-0 scale-95">
        <div v-if="isEditingBio" class="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div @click.self="isEditingBio = false" class="absolute inset-0"></div>
            <div class="bg-white rounded-[2rem] shadow-2xl w-full max-w-md p-6 md:p-8 relative">
                <h3 class="font-moul text-lg text-blue-900 mb-4 text-center">កែប្រែប្រវត្តិរូបសង្ខេប</h3>
                
                <textarea 
                    v-model="newBio" 
                    rows="4" 
                    autofocus
                    class="w-full p-4 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none font-kantumruy text-gray-700 resize-none shadow-sm"
                    placeholder="សរសេរអំពីខ្លួនអ្នកនៅទីនេះ..."
                    maxlength="250"
                ></textarea>
                <div class="text-right text-xs text-gray-400 mt-1">{{ newBio.length }}/250</div>

                <div class="flex gap-3 mt-6">
                    <button @click="isEditingBio = false" class="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-50 transition shadow-sm">បោះបង់</button>
                    <button 
                        @click="saveBio" 
                        :disabled="isSavingBio"
                        class="flex-1 py-3 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 transition shadow-md flex justify-center items-center gap-2"
                    >
                        <span v-if="isSavingBio" class="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></span>
                        {{ isSavingBio ? 'កំពុងរក្សាទុក...' : 'រក្សាទុក' }}
                    </button>
                </div>
            </div>
        </div>
    </transition>

  </div>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: #f1f1f1;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: #cbd5e1;
  border-radius: 4px;
}
.custom-scrollbar::-webkit-scrollbar-thumb:hover {
  background: #94a3b8;
}

.animate-fade-in-up {
  animation: fadeInUp 0.4s ease-out;
}

@keyframes fadeInUp {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>