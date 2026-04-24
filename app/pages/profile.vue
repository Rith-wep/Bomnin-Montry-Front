<script setup>
import { ref, onMounted, nextTick, onUnmounted, computed } from 'vue';

useHead({
  script: [
    {
      src: 'https://ajax.googleapis.com/ajax/libs/jquery/3.6.0/jquery.min.js',
      tagPosition: 'head'
    },
    {
      src: 'https://checkout-sandbox.payway.com.kh/plugins/checkout2-0.js',
      tagPosition: 'head'
    }
  ]
});

const config    = useRuntimeConfig();
const baseUrl   = config.public.apiBase; 
const authToken = useCookie('auth_token');

const profileData  = ref(null);
const isLoading    = ref(true);
const fetchError   = ref(null);
const isUpgrading  = ref(false);
const payForm      = ref(null);

const payUrl = ref('https://checkout-sandbox.payway.com.kh/api/payment-gateway/v1/payments/purchase');
const payData = ref({
    hash: '', tran_id: '', amount: '', firstname: '', lastname: '', phone: '', email: '', payment_option: '', merchant_id: '', req_time: ''
});

// ── QR Modal state (NEW) ──────────────────────────────────────
const showQr       = ref(false);
const qrLoading    = ref(false);
const qrImage      = ref('');
const qrTranId     = ref('');
const qrError      = ref('');
const qrCountdown  = ref(300);
let pollTimer      = null;
let countTimer     = null;

const qrTimeLabel = computed(() => {
    const m = Math.floor(qrCountdown.value / 60).toString().padStart(2, '0');
    const s = (qrCountdown.value % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
});

const stopTimers = () => {
    clearInterval(pollTimer);
    clearInterval(countTimer);
};

const closeQr = () => {
    stopTimers();
    showQr.value    = false;
    qrImage.value   = '';
    qrTranId.value  = '';
    qrError.value   = '';
    qrLoading.value = false;
    qrCountdown.value = 300;
};
// ─────────────────────────────────────────────────────────────

const fetchProfile = async () => {
    isLoading.value  = true;
    fetchError.value = null;

    if (!authToken.value) {
        fetchError.value = 'អ្នកមិនទាន់បាន Login ទេ (Missing Auth Token)។';
        isLoading.value  = false;
        return;
    }

    try {
        const response = await $fetch(`${baseUrl}/user/profile-dashboard`, {
            headers: {
                'Accept':        'application/json',
                'Authorization': `Bearer ${authToken.value}`,
                'ngrok-skip-browser-warning': '1',
            }
        });

        const user = response?.user ?? response?.data ?? response ?? {};

        profileData.value = {
            name:          user.name          || user.full_name || user.username || 'Student',
            email:         user.email         || '',
            avatar:        user.avatar        || user.photo     || user.picture  || user.profile_photo_url || null,
            role:          user.role          || 'free',
            premium_until: user.premium_until || user.subscription_expires_at   || null,
            total_score:   user.total_score   || user.score     || user.xp       || 0,
            rank:          user.rank          || null,
            ...user,
        };

    } catch (err) {
        console.error('Failed to fetch profile:', err);
        fetchError.value = err?.data?.message || err?.message || 'មិនអាចទាញយកទិន្នន័យប្រវត្តិរូបបានទេ។';
    } finally {
        isLoading.value = false;
    }
};

const getOptimizedAvatar = (url, name) => {
    const defaultName = name || 'User';
    if (!url) return `https://ui-avatars.com/api/?name=${encodeURIComponent(defaultName)}&background=1e3a8a&color=fff`;
    if (url.includes('googleusercontent.com')) return url.split('=')[0] + '=s128-c';
    return url;
};

// ── handleUpgrade — replaced to show QR modal (NEW) ──────────
const handleUpgrade = async () => {
    isUpgrading.value = true;
    qrError.value     = '';
    showQr.value      = true;
    qrLoading.value   = true;
    qrImage.value     = '';
    qrTranId.value    = '';
    qrCountdown.value = 300;

    const headers = {
        'Accept':                     'application/json',
        'Authorization':              `Bearer ${authToken.value}`,
        'ngrok-skip-browser-warning': '1',
    };

    try {
        const data = await $fetch(`${baseUrl}/payway/get-qr`, {
            method:  'POST',
            headers,
        });

        console.log('[PayWay] response:', data);

        // ABA returns status.code as integer 0 or string '00' for success
        const abaCode = String(data?.status?.code ?? '');
        const isSuccess = abaCode === '0' || abaCode === '00';
        if (!isSuccess) {
            const raw = JSON.stringify(data).slice(0, 300);
            throw new Error(data?.status?.message || `ABA response: ${raw}`);
        }

        if (!data.qrImage) {
            throw new Error('ABA did not return a QR image. Response: ' + JSON.stringify(data).slice(0, 200));
        }

        qrImage.value  = data.qrImage;
        qrTranId.value = data.tran_id;
        qrLoading.value = false;

        // 5-min countdown
        countTimer = setInterval(() => {
            qrCountdown.value--;
            if (qrCountdown.value <= 0) {
                stopTimers();
                qrError.value   = 'QR Code ផុតកំណត់ — សូមចុចម្ដងទៀត';
                qrImage.value   = '';
                qrLoading.value = false;
            }
        }, 1000);

        // Poll every 3s — stop after 3 consecutive errors
        let pollErrors = 0;
        pollTimer = setInterval(async () => {
            try {
                const result = await $fetch(`${baseUrl}/payway/result`, {
                    params:  { tran_id: qrTranId.value },
                    headers,
                });
                pollErrors = 0;
                if (result.status === 'success') {
                    stopTimers();
                    closeQr();
                    await fetchProfile();
                } else if (result.status === 'failed') {
                    stopTimers();
                    qrImage.value = '';
                    qrError.value = 'ការទូទាត់ត្រូវបានបដិសេធ';
                }
            } catch (_) {
                pollErrors++;
                if (pollErrors >= 3) {
                    clearInterval(pollTimer);
                    console.warn('[PayWay] Polling stopped after 3 errors');
                }
            }
        }, 3000);

    } catch (err) {
        console.error('[PayWay] error:', err);
        qrError.value   = err?.data?.message || err?.message || 'មិនអាចភ្ជាប់ ABA Pay';
        qrLoading.value = false;
        qrImage.value   = '';
    } finally {
        isUpgrading.value = false;
    }
};
// ─────────────────────────────────────────────────────────────

onMounted(fetchProfile);
onUnmounted(stopTimers);
</script>

<template>
  <div class="min-h-screen font-kantumruy px-4 py-8 -mt-10 lg:-mt-6">
    <div class="max-w-2xl mx-auto">

      <div v-if="isLoading" class="flex flex-col items-center justify-center py-20">
        <div class="animate-spin rounded-full h-12 w-12 border-b-4 border-blue-600 mb-4"></div>
        <p class="text-gray-500 font-bold">កំពុងទាញយកប្រវត្តិរូបរបស់អ្នក...</p>
      </div>

      <div v-else-if="fetchError" class="text-center py-20 text-red-500 bg-white rounded-3xl shadow-sm p-8 border border-red-100">
        <p class="font-bold text-lg mb-4">{{ fetchError }}</p>
        <button @click="fetchProfile" class="bg-blue-600 text-white px-6 py-2 rounded-full font-bold hover:bg-blue-700 transition">
          សាកល្បងម្ដងទៀត
        </button>
      </div>

      <div v-else-if="profileData">
        <div class="bg-white rounded-[2rem] shadow-sm border border-gray-100 p-8 md:p-12 relative overflow-hidden">
          <div class="absolute top-0 right-0 w-48 h-48 bg-gradient-to-bl from-blue-50 to-transparent rounded-bl-full -z-0"></div>
          <div class="absolute bottom-0 left-0 w-32 h-32 bg-gradient-to-tr from-yellow-50 to-transparent rounded-tr-full -z-0"></div>

          <div class="flex flex-col items-center text-center relative z-10">

            <div class="relative mb-6">
              <img :src="getOptimizedAvatar(profileData.avatar, profileData.name)" referrerpolicy="no-referrer" class="w-32 h-32 md:w-40 md:h-40 rounded-full border-4 border-white shadow-xl object-cover" />
            </div>

            <h1 class="text-3xl md:text-4xl font-black text-gray-800 mt-2 mb-1">{{ profileData.name }}</h1>
            <p class="text-gray-400 text-sm mb-6">{{ profileData.email }}</p>

            <div class="flex gap-6 mb-8">
              <div class="text-center">
                <p class="text-blue-700 font-black text-2xl">{{ profileData.total_score || 0 }}</p>
                <p class="text-blue-400 text-xs font-bold uppercase tracking-wide">ពិន្ទុ</p>
              </div>
              <div class="w-px bg-gray-100"></div>
              <div class="text-center">
                <p class="text-yellow-600 font-black text-2xl">#{{ profileData.rank || '–' }}</p>
                <p class="text-yellow-400 text-xs font-bold uppercase tracking-wide">ចំណាត់ថ្នាក់</p>
              </div>
            </div>

            <div v-if="profileData.role !== 'premium'" class="w-full max-w-sm">
              <!-- <div class="bg-gray-50 rounded-2xl p-4 mb-5 text-left border border-gray-100">
                <p class="text-xs font-black text-gray-500 uppercase tracking-wide mb-3">Premium រួមមាន</p>
                <div class="space-y-2">
                  <div v-for="f in premiumFeatures" :key="f" class="flex items-center gap-2 text-sm text-gray-600">
                    <span class="w-4 h-4 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-[10px] font-black">✓</span>
                    {{ f }}
                  </div>
                </div>
              </div> -->

              <!-- Payment Options -->
              <!-- <div class="w-full bg-[#222222] p-5 rounded-2xl mt-4">
                <h3 class="text-white font-bold text-lg mb-4 text-left">Payment method</h3>
                
                <div class="border border-gray-600 rounded-lg p-3 flex items-center gap-4 mb-6 bg-[#1a1a1a]">
                  <img src="https://dev.angkordc.com/_next/image?url=%2F_next%2Fstatic%2Fmedia%2Fabakhqr.6904738a.png&w=3840&q=75" alt="ABA KHQR" class="w-[50px] h-[50px] rounded-xl object-contain shrink-0" />
                  <div class="text-left">
                    <h4 class="text-white font-bold text-[16px] mb-0.5">ABA KHQR</h4>
                    <p class="text-gray-400 text-[14px]">Scan to pay with any banking app</p>
                  </div>
                </div>

                <button 
                  @click="handleUpgrade" 
                  :disabled="isUpgrading"
                  class="w-full bg-[#a6a6ef] text-black font-bold text-[16px] py-3.5 rounded-md hover:bg-[#3f3fff] transition-colors active:scale-[0.98] flex justify-center items-center"
                >
                  <span v-if="!isUpgrading">Top Up</span>
                  <div v-else class="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin"></div>
                </button>
              </div> -->

            </div>

            <div v-else class="w-full max-w-sm">
              <div class="bg-gradient-to-br from-yellow-50 to-amber-50 border border-yellow-200 rounded-2xl p-6 text-center">
                <p class="text-yellow-700 font-black text-lg">Premium User</p>
                <p class="text-yellow-500 text-sm mt-1" v-if="profileData.premium_until">
                  រហូតដល់ {{ profileData.premium_until }}
                </p>
                <div class="mt-4 space-y-1.5">
                  <div v-for="f in premiumFeatures" :key="f" class="flex items-center gap-2 text-sm text-yellow-700">
                    <span class="text-green-500">✓</span> {{ f }}
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>

      <div v-else class="text-center py-20 text-gray-400">
        <p>មិនមានទិន្នន័យត្រូវបង្ហាញទេ។</p>
      </div>

      <form ref="payForm" method="POST" target="aba_webservice" :action="payUrl" id="aba_merchant_request" style="display: none;">
          <input type="hidden" name="hash" :value="payData.hash" id="hash" />
          <input type="hidden" name="tran_id" :value="payData.tran_id" id="tran_id" />
          <input type="hidden" name="amount" :value="payData.amount" id="amount" />
          <input type="hidden" name="firstname" :value="payData.firstname" />
          <input type="hidden" name="lastname" :value="payData.lastname" />
          <input type="hidden" name="phone" :value="payData.phone" />
          <input type="hidden" name="email" :value="payData.email" />
          <input type="hidden" name="payment_option" :value="payData.payment_option" />
          <input type="hidden" name="merchant_id" :value="payData.merchant_id" />
          <input type="hidden" name="req_time" :value="payData.req_time" />
      </form>

    </div>
  </div>

  <!-- ── QR Payment Modal (NEW) ───────────────────────────── -->
  <Teleport to="body">
    <Transition name="qr-fade">
      <div v-if="showQr"
        class="fixed inset-0 z-[9999] flex items-center justify-center p-4 font-kantumruy"
        style="background:rgba(0,0,0,0.75);backdrop-filter:blur(8px)">

        <div class="bg-white rounded-[2rem] shadow-2xl w-full max-w-sm overflow-hidden" @click.stop>

          <!-- Header -->
          <div class="bg-gradient-to-r from-blue-900 to-blue-700 px-6 py-4 flex items-center justify-between">
            <div>
              <p class="text-blue-300 text-[11px] font-bold uppercase tracking-widest">Subscription</p>
              <p class="text-white font-black text-base">Premium <span class="text-yellow-300">$2.00</span><span class="text-blue-300 text-sm font-normal">/ខែ</span></p>
            </div>
            <button @click="closeQr" class="text-blue-300 hover:text-white w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          <div class="p-6">

            <!-- Loading -->
            <div v-if="qrLoading" class="flex flex-col items-center py-10 gap-3">
              <div class="w-12 h-12 border-4 border-blue-100 border-t-blue-600 rounded-full animate-spin"></div>
              <p class="text-gray-500 font-bold text-sm">កំពុងបង្កើត QR Code...</p>
            </div>

            <!-- QR Image -->
            <div v-else-if="qrImage" class="flex flex-col items-center gap-4">

              <!-- Countdown -->
              <div class="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-full px-3 py-1.5">
                <svg class="w-3.5 h-3.5 text-amber-500" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                </svg>
                <span class="text-amber-600 font-black font-mono text-sm">{{ qrTimeLabel }}</span>
                <span class="text-amber-500 text-xs">ផុតកំណត់</span>
              </div>

              <!-- QR -->
              <div class="border-2 border-gray-100 rounded-2xl p-3">
                <img :src="qrImage" alt="ABA QR Code" class="w-56 h-56 object-contain" />
              </div>

              <!-- Steps -->
              <div class="w-full bg-blue-50 rounded-2xl p-4 space-y-2">
                <p class="text-blue-800 font-black text-sm mb-2">របៀបទូទាត់</p>
                <div v-for="(s, i) in ['បើក ABA Mobile App','ចុច Scan QR','Scan QR Code ខាងលើ','បញ្ជាក់ $2.00']" :key="i" class="flex items-center gap-2">
                  <span class="w-5 h-5 bg-blue-600 text-white rounded-full text-[11px] font-black flex items-center justify-center flex-shrink-0">{{ i+1 }}</span>
                  <span class="text-blue-700 text-sm">{{ s }}</span>
                </div>
              </div>

              <div class="flex items-center gap-2 text-gray-400 text-xs">
                <span class="w-2 h-2 rounded-full bg-green-400 animate-pulse inline-block"></span>
                រង់ចាំការបញ្ជាក់...
              </div>
            </div>

            <!-- Error -->
            <div v-else-if="qrError" class="flex flex-col items-center py-6 gap-3 text-center">
              <div class="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center text-3xl">⚠️</div>
              <p class="text-gray-800 font-black">មានបញ្ហាកើតឡើង</p>
              <p class="text-red-500 text-sm break-all">{{ qrError }}</p>
              <button @click="handleUpgrade" class="bg-blue-600 text-white font-bold px-8 py-2.5 rounded-full hover:bg-blue-700 transition text-sm">
                សាកល្បងម្ដងទៀត
              </button>
            </div>

          </div>

          <div class="px-6 pb-4 text-center">
            <p class="text-gray-300 text-[11px]">🔒 Secured by ABA PayWay</p>
          </div>
        </div>

        <!-- Click outside to close -->
        <div class="absolute inset-0 -z-10" @click="closeQr"></div>
      </div>
    </Transition>
  </Teleport>
  <!-- ─────────────────────────────────────────────────────── -->
</template>

<style scoped>
.qr-fade-enter-active, .qr-fade-leave-active { transition: opacity 0.2s ease; }
.qr-fade-enter-from, .qr-fade-leave-to { opacity: 0; }
</style>

<script>
const premiumFeatures = [
    'AI ChatBot គ្មានកំណត់',
    'ការវិភាគស្ថិតិប្រចាំសប្ដាហ៍',
    'វិញ្ញាបនប័ត្រជំនាញ',
    'ទាញយកមាតិការ PDF',
    'គ្មានការ Limit',
];
</script>
