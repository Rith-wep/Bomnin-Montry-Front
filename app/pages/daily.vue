<script setup>
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import QuizExplanationModal from '@/components/QuizExplanationModal.vue';

const router = useRouter();
const authToken = useCookie('auth_token');
const user = useCookie('user_data'); 

const config = useRuntimeConfig();
const baseUrl = config.public.apiBase;

const isSubscribed = computed(() => user.value?.role === 'premium' || user.value?.role === 'admin');

const isLoginModalOpen = useState('loginModal');
const openLoginModal = () => isLoginModalOpen.value = true;
const { open: openSubscribe } = useSubscribeModal();

// ហៅទិន្នន័យពេល Load ទំព័រដំបូង
const { data: apiResponse, pending, error } = await useFetch(`${baseUrl}/daily-quiz`, {
    headers: {
        'Accept': 'application/json',
        'Authorization': authToken.value ? `Bearer ${authToken.value}` : ''
    }
});

const rawQuestions = ref([]);
const pendingQuestions = ref([]);
const isFinished = ref(false);
const isLimitReached = ref(false); 
const selectedAnswer = ref(null);
const isAnswerChecked = ref(false); 
const showExplanationModal = ref(false);

// 🔥 ប្រើប្រាស់អថេរ ៣ នេះដើម្បីគ្រប់គ្រង Progress ប្រចាំថ្ងៃ
// - sessionAttempted: ចំនួនសំណួរដែលបានឆ្លើយ (ត្រូវ + ខុស) — ប្រើសម្រាប់លេខសំណួរ
// - sessionScore: ចំនួនឆ្លើយត្រូវ — ប្រើសម្រាប់ Score
const sessionAttempted = ref(0);
const sessionScore = ref(0);
const dailyLimit = ref(100); // នឹងប្រែប្រួលទៅតាម API (50 ឬ 100)

const shuffleArray = (array) => {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// 🔥 រៀបចំ Data ពេលទាញយកពី API មកដល់
watch(apiResponse, (newData) => {
  if (newData) {
      // កំណត់ទិន្នន័យ Progress តាម Backend បោះមក (today_answered = COUNT ត្រូវ+ខុស)
      sessionAttempted.value = newData.today_answered || 0;
      sessionScore.value = newData.current_score || 0;
      dailyLimit.value = newData.daily_limit || (isSubscribed.value ? 100 : 50);

      if (newData.limit_reached || newData.requires_subscription) {
          isLimitReached.value = true;
          if (newData.requires_subscription) {
              setTimeout(() => openSubscribe(), 500); 
          }
      } else if (newData.questions && newData.questions.length > 0) {
          rawQuestions.value = newData.questions;
          pendingQuestions.value = shuffleArray(newData.questions);
      } else {
          isFinished.value = true;
      }
  }
}, { immediate: true });

const currentQ = computed(() => pendingQuestions.value[0]);

// 🔥 គណនាភាគរយផ្អែកលើ កូតាជាក់ស្ដែង (50 ឬ 100)
const progressPercent = computed(() => (sessionAttempted.value / dailyLimit.value) * 100);

const isEnglishSubject = ref(false); 

const getOptionLabel = (key) => {
    const khmerMap = { 'A': 'ក.', 'B': 'ខ.', 'C': 'គ.', 'D': 'ឃ.' };
    return khmerMap[key] || key + '.';
};

const toKhmerNumeral = (num) => {
    const khmerDigits = ['០','១','២','៣','៤','៥','៦','៧','៨','៩'];
    return num.toString().split('').map(digit => khmerDigits[digit] || digit).join('');
};

const normalizedCorrectAnswer = computed(() => {
    const rawAnswer = currentQ.value?.correct_answer;
    if (!rawAnswer) return null;
    const cleanAnswer = rawAnswer.toUpperCase().replace('.', '').trim();
    const reverseKhmerMap = { 'ក': 'A', 'ខ': 'B', 'គ': 'C', 'ឃ': 'D' };
    return reverseKhmerMap[cleanAnswer] || cleanAnswer;
});

const isCorrectAnswer = computed(() => selectedAnswer.value === normalizedCorrectAnswer.value);

const selectOption = async (key) => {
    if (isAnswerChecked.value) return;
    selectedAnswer.value = key;
    isAnswerChecked.value = true;

    if (authToken.value && currentQ.value) {
        try {
            // 🔥 ប្រើ $fetch ដើម ដើម្បីធានាថាការ Save ដើរ 100%
            await $fetch(`${baseUrl}/save-progress`, {
                method: 'POST',
                headers: {
                    'Accept': 'application/json',
                    'Authorization': `Bearer ${authToken.value}`
                },
                body: {
                    question_id: currentQ.value.id,
                    is_correct: isCorrectAnswer.value === true,
                    source: 'daily'
                }
            });
        } catch (err) {
            console.error("កំហុសក្នុងការ Save:", err);
        }
    }
};

const handleMainAction = () => {
    if (!isAnswerChecked.value) return;
    showExplanationModal.value = true;
};

const handleModalNext = async () => {
    showExplanationModal.value = false;

    setTimeout(async () => {
        // 🔥 លេខសំណួរកើនឡើងរាល់ការឆ្លើយ (ត្រូវឬខុស) — ដូច slug quiz
        sessionAttempted.value++;
        if (isCorrectAnswer.value) {
            sessionScore.value++;
        }

        pendingQuestions.value.shift();

        if (pendingQuestions.value.length === 0) {
            await fetchMoreQuestions();
        } else {
            resetQuestionState();
        }
    }, 300);
};

// 🔥 ជួសជុលមុខងារទាញសំណួរបន្ថែម ដោយប្រើ $fetch ដើម
const fetchMoreQuestions = async () => {
    try {
        const response = await $fetch(`${baseUrl}/daily-quiz`, {
            headers: {
                'Accept': 'application/json',
                'Authorization': `Bearer ${authToken.value}`
            }
        });

        // បោះទិន្នន័យទៅកាន់ watch() ដើម្បីធ្វើការ Update Progress និង Limit ដោយស្វ័យប្រវត្តិ
        apiResponse.value = response;

    } catch (err) {
        console.error(err);
    }
};

const resetQuestionState = () => {
    selectedAnswer.value = null;
    isAnswerChecked.value = false;
};

const handleModalStop = () => {
    showExplanationModal.value = false;
    if(confirm("តើអ្នកពិតជាចង់បញ្ឈប់ការអនុវត្តនេះមែនទេ?")) {
        router.back();
    }
};

const getOptionBoxClass = (key) => {
    const isCorrect = key === normalizedCorrectAnswer.value;
    const isSelected = selectedAnswer.value === key;

    if (!isAnswerChecked.value) {
        return isSelected
            ? 'border-slate-400 bg-slate-50 dark:border-violet-300/70 dark:bg-violet-400/10'
            : 'border-gray-200 bg-white hover:border-violet-300 dark:border-white/10 dark:bg-slate-950/45 dark:hover:border-violet-300/35 dark:hover:bg-slate-900/85';
    } else {
        if (isCorrect) return 'border-[#22c55e] border-2 bg-[#f0fdf4] z-10 shadow-sm dark:bg-emerald-500/15 dark:border-emerald-400';
        if (isSelected && !isCorrect) return 'border-[#ef4444] border-2 bg-[#fef2f2] z-10 dark:bg-red-500/15 dark:border-red-400';
        return 'border-gray-200 bg-white opacity-50 pointer-events-none dark:border-white/10 dark:bg-slate-950/45';
    }
};

const getRadioCircleClass = (key) => {
    const isCorrect = key === normalizedCorrectAnswer.value;
    const isSelected = selectedAnswer.value === key;

    if (!isAnswerChecked.value) {
         return isSelected ? 'border-[#7c3aed] dark:border-violet-300' : 'border-gray-300 dark:border-slate-600';
    } else {
        if (isCorrect) return 'border-[#22c55e] dark:border-emerald-400';
        if (isSelected && !isCorrect) return 'border-[#ef4444] dark:border-red-400';
        return 'border-gray-200 dark:border-slate-700';
    }
};

const getOptionTextClass = (key) => {
    const isCorrect = key === normalizedCorrectAnswer.value;
    const isSelected = selectedAnswer.value === key;

    if (!isAnswerChecked.value) {
        return isSelected ? 'text-[#7c3aed] font-medium dark:text-violet-200' : 'text-gray-800 dark:text-slate-100';
    } else {
        if (isCorrect) return 'text-[#166534] font-bold dark:text-emerald-300';
        if (isSelected && !isCorrect) return 'text-[#991b1b] font-bold dark:text-red-300';
        return 'text-gray-500 dark:text-slate-400';
    }
};
</script>

<template>
  <div class="bg-transparent font-kantumruy flex flex-1 flex-col px-4">
    <div class="flex flex-1 flex-col w-full max-w-3xl mx-auto space-y-5">
      
      <div v-if="pending" class="flex flex-1 flex-col items-center justify-center bg-white rounded-3xl shadow-sm border border-gray-100 dark:border-white/10 dark:bg-slate-900/85">
        <div class="animate-spin rounded-full h-12 w-12 border-b-4 border-violet-600"></div>
      </div>

      <div v-else-if="error" class="flex flex-1 flex-col items-center justify-center text-center bg-white rounded-3xl shadow-sm p-8 border border-gray-100 dark:border-white/10 dark:bg-slate-900/85">
         <template v-if="error.statusCode === 401">
             <h1 class="text-2xl font-bold mb-3 text-red-500">តម្រូវឱ្យចូលគណនី</h1>
             <p class="text-gray-600 mb-6 dark:text-slate-300">អ្នកត្រូវតែភ្ជាប់គណនី (Login) ជាមុនសិនទើបអាចអនុវត្តបាន។</p>
             <button @click="openLoginModal" class="bg-violet-600 text-white px-8 py-3 rounded-full shadow-md hover:bg-violet-700 transition-colors">ចូលគណនីឥឡូវនេះ</button>
         </template>
         <template v-else>
             <h1 class="text-2xl text-red-500 font-bold mb-2 dark:text-red-300">មិនមានទិន្នន័យទេ</h1>
             <button @click="router.push('/')" class="bg-violet-600 text-white px-6 py-2.5 rounded-full mt-5 shadow-md hover:bg-violet-700">ត្រឡប់ទៅទំព័រដើម</button>
         </template>
      </div>

      <div v-else-if="isLimitReached || isFinished || (!pending && !error && rawQuestions.length === 0)" class="flex flex-1 flex-col items-center justify-center text-center bg-white rounded-3xl shadow-sm p-8 border border-gray-100 animate-fade-in dark:border-white/10 dark:bg-slate-900/85">
         <div class="w-20 h-20 bg-violet-100 rounded-full flex items-center justify-center mx-auto mb-4 dark:bg-violet-400/15">
            <svg xmlns="http://www.w3.org/2000/svg" class="h-10 w-10 text-violet-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
         </div>
         
         <template v-if="isSubscribed">
             <h1 class="text-2xl font-bold mb-2 text-gray-800 dark:text-slate-100">កូតាប្រចាំថ្ងៃត្រូវបានបញ្ចប់!</h1>
             <p class="text-gray-600 mb-6 dark:text-slate-300">អ្នកបានអនុវត្តពេញកូតាសម្រាប់ថ្ងៃនេះរួចរាល់ហើយ។ សូមរង់ចាំបន្តការអនុវត្តនៅថ្ងៃស្អែក។</p>
             <button @click="router.push('/')" class="bg-violet-600 text-white px-8 py-3 rounded-full font-bold shadow-md hover:bg-violet-700 transition-colors">ត្រឡប់ទៅទំព័រដើម</button>
         </template>
         
         <template v-else>
             <h1 class="text-2xl font-bold mb-2 text-gray-800 dark:text-slate-100">អស់កូតាឥតគិតថ្លៃហើយ!</h1>
             <p class="text-gray-600 mb-6 dark:text-slate-300">អ្នកបានអនុវត្តអស់កូតាប្រចាំថ្ងៃហើយ។ សូមទិញគម្រោង (Subscribe) ដើម្បីដោះសោរសិទ្ធិអនុវត្តរហូតដល់ ១០០ សំណួរជារៀងរាល់ថ្ងៃ។</p>
             <div class="flex flex-col sm:flex-row gap-3 justify-center">
                 <button @click="router.push('/')" class="bg-gray-200 text-gray-800 px-6 py-2.5 rounded-full shadow-sm hover:bg-gray-300 dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15">ត្រឡប់ទៅទំព័រដើម</button>
                 <button @click="openSubscribe" class="bg-violet-600 text-white px-6 py-2.5 rounded-full shadow-md hover:bg-violet-700">ទិញគម្រោងឥឡូវនេះ</button>
             </div>
         </template>

      </div>

      <div v-else-if="!isFinished && !isLimitReached && currentQ" class="space-y-4 py-6 md:py-8 animate-fade-in">

        <div class="bg-white rounded-2xl border border-gray-300 shadow-sm p-3 px-6 flex flex-col justify-center dark:border-white/10 dark:bg-slate-900/85">
            <div class="flex justify-between items-center mb-3">
                <span class="text-gray-800 font-bold text-sm md:text-[15px] tracking-wide dark:text-slate-100">
                    អនុវត្តប្រចាំថ្ងៃ ({{ toKhmerNumeral(Math.min(sessionAttempted + 1, dailyLimit)) }}/{{ toKhmerNumeral(dailyLimit) }})
                </span>
                <span class="text-black italic text-sm md:text-[15px] dark:text-slate-200">Score: <span class="text-red-600">{{ sessionScore }}</span></span>
            </div>
            <div class="w-full h-2.5 bg-gray-200 rounded-full overflow-hidden dark:bg-slate-800">
                <div class="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500 rounded-full transition-all duration-500" :style="{ width: `${progressPercent}%` }"></div>
            </div>
        </div>

        <div class="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden flex flex-col relative pb-4 dark:border-white/10 dark:bg-slate-900/85">
            <div class="absolute left-0 top-0 bottom-0 w-2.5 bg-violet-500 z-10"></div>
            
            <div class="bg-violet-50 p-3 pl-8 md:pl-10 flex items-start gap-4 border-b border-violet-100 z-0 dark:border-violet-300/20 dark:bg-violet-950/70">
                <div class="w-9 h-9 md:w-10 md:h-10 shrink-0 bg-violet-600 text-white rounded-full flex items-center justify-center font-bold text-lg border-[3px] border-white shadow-sm mt-0.5 dark:border-violet-200/20">
                    {{ toKhmerNumeral(Math.min(sessionAttempted + 1, dailyLimit)) }}
                </div>
                <h2 class="text-gray-900 font-bold text-base md:text-[17px] leading-relaxed mt-1 md:mt-1.5 dark:text-violet-50">
                    {{ currentQ.question_text }}
                </h2>
            </div>

            <div class="p-5 md:p-6 pl-8 md:pl-10 flex flex-col gap-3.5 bg-white z-0 relative dark:bg-slate-900/85">
                <div class="absolute left-0 top-0 bottom-0 w-2.5 bg-violet-500 z-10"></div>
                <div 
                    v-for="(text, key) in currentQ.options" 
                    :key="key"
                    @click="selectOption(key)"
                    class="relative rounded-xl p-3.5 pl-[52px] transition-all duration-300 cursor-pointer border"
                    :class="getOptionBoxClass(key)"
                >
                    <div class="absolute left-[16px] top-1/2 -translate-y-1/2 w-[22px] h-[22px] rounded-full border-[1.5px] flex items-center justify-center bg-white shadow-sm dark:bg-slate-950"
                        :class="getRadioCircleClass(key)">
                        <div v-if="!isAnswerChecked && selectedAnswer === key" class="w-[10px] h-[10px] bg-violet-600 rounded-full"></div>
                        <div v-else-if="isAnswerChecked && key === normalizedCorrectAnswer" class="w-[10px] h-[10px] bg-[#22c55e] rounded-full"></div>
                        <div v-else-if="isAnswerChecked && selectedAnswer === key && key !== normalizedCorrectAnswer" class="w-[10px] h-[10px] bg-[#ef4444] rounded-full"></div>
                    </div>
                    <p class="text-[15px] md:text-base leading-relaxed tracking-wide" :class="getOptionTextClass(key)">
                       <span class="mr-1.5">{{ getOptionLabel(key) }}</span> {{ text }}
                    </p>
                </div>
            </div>

            <div class="px-5 md:px-6 pl-8 md:pl-10 flex justify-center z-0 relative">
                <div class="absolute left-0 top-0 bottom-0 w-2.5 bg-violet-500 z-10"></div>
                
                <button 
                    @click="handleMainAction"
                    :disabled="!isAnswerChecked"
                    class="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl font-bold text-white text-[15px] tracking-wide transition-all duration-200 shadow-sm"
                    :class="(!isAnswerChecked) ? 'bg-gray-400 cursor-not-allowed shadow-none dark:bg-slate-700 dark:text-slate-300' : 'bg-violet-600 hover:bg-violet-700 active:scale-[0.98]'"
                >
                    ពិនិត្យចម្លើយ (មើលការពន្យល់)
                    <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                </button>
            </div>
        </div>
      </div> 

      <QuizExplanationModal 
          v-if="currentQ"
          :isOpen="showExplanationModal"
          :questionText="currentQ.question_text"
          :isCorrect="isCorrectAnswer"
          :correctOptionKey="normalizedCorrectAnswer"
          :correctOptionText="currentQ.options[normalizedCorrectAnswer]"
          :explanation="currentQ.short_note"
          :source="currentQ.source_reference"
          :optionLabelFn="getOptionLabel"
          :isEnglish="isEnglishSubject"
          @next="handleModalNext"
          @stop="handleModalStop"
      />

    </div>
  </div>
</template>

<style scoped>
.animate-fade-in { animation: fadeIn 0.3s ease-out; }
@keyframes fadeIn {
  from { opacity: 0; transform: translateY(-8px); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
