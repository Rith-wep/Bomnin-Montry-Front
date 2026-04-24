<script setup>
import { ref, onMounted, onUnmounted } from 'vue';

const { isOpen } = useSubscribeModal();

// --- Smart Navbar Logic ---
const showNavbar = ref(true);
const lastScrollPosition = ref(0); 

const handleScroll = () => {
  const currentScrollPosition = window.pageYOffset || document.documentElement.scrollTop;

  if (currentScrollPosition < 50) {
    showNavbar.value = true;
  } else {
    showNavbar.value = currentScrollPosition < lastScrollPosition.value;
  }

  lastScrollPosition.value = currentScrollPosition;
};

onMounted(() => {
  window.addEventListener('scroll', handleScroll);
});

onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll);
});
</script>

<template>
  <div class="min-h-screen flex-1 flex flex-col bg-white w-full select-none">

    <header 
      class="fixed top-0 left-0 z-[100] w-full shadow-md transition-transform duration-300 ease-in-out"
      :class="showNavbar ? 'translate-y-0' : '-translate-y-full'"
    >
      <Navbar />
    </header>

    <main class="flex-grow flex flex-col relative w-full pt-[180px] md:pt-[120px] mt-16 mb-8">
        <slot />
    </main>

    <SubscribeModal v-model:isOpen="isOpen" />

    <footer class="w-full bg-[#0f172a]">
      <Footer />
    </footer>

  </div>
</template>