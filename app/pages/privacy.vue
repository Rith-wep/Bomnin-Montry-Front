<template>
  <div class="max-w-4xl mx-auto py-16 px-4 sm:px-6 lg:px-8 text-gray-800 font-kantumruy leading-relaxed">
    <div class="text-center mb-12 border-b border-gray-200 pb-8">
      <h1 class="text-4xl font-black text-blue-950 mb-4">គោលការណ៍ឯកជនភាព</h1>
      <p class="text-gray-600">ឆ្នាំ ២០២៦</p>
    </div>

    <div class="space-y-8 text-base">
      <p class="text-lg">
        សូមស្វាគមន៍មកកាន់ <span class="font-bold text-blue-900">ប្រព័ន្ធបំណិនមន្ត្រីវិទ្យា (ScientiaOfficialis)</span>។ យើងខ្ញុំមានការប្តេជ្ញាចិត្តយ៉ាងមុតមាំក្នុងការការពារឯកជនភាពរបស់អ្នក។ គោលការណ៍នេះពិពណ៌នាអំពីរបៀបដែលយើងប្រមូល ប្រើប្រាស់ និងការពារព័ត៌មានរបស់អ្នក ស្របតាមស្តង់ដារសុវត្ថិភាពឌីជីថល។
      </p>

      <section>
        <h2 class="text-2xl font-bold text-blue-950 mb-3 border-l-4 border-blue-600 pl-3">១. ព័ត៌មានដែលយើងប្រមូល</h2>
        <p>នៅពេលអ្នកចូលប្រើប្រាស់ប្រព័ន្ធរបស់យើងតាមរយៈ **Google Authentication (OAuth 2.0)** យើងប្រមូលព័ត៌មានមូលដ្ឋានចាំបាច់មួយចំនួនពីគណនី Google របស់អ្នក រួមមាន៖</p>
        <ul class="list-disc pl-8 mt-2 space-y-1">
          <li><span class="font-semibold">ឈ្មោះពេញ (Display Name)</span></li>
          <li><span class="font-semibold">អាសយដ្ឋានអ៊ីមែល (Email Address)</span></li>
          <li><span class="font-semibold">រូបភាពប្រវត្តិរូប (Profile Picture URL)</span></li>
        </ul>
        <p class="mt-2 text-sm text-gray-600 bg-gray-100 p-3 rounded-md italic">សំគាល់៖ យើងខ្ញុំ <span class="font-bold text-red-700">មិន</span> ប្រមូល ឬរក្សាទុកលេខសម្ងាត់គណនី Google របស់អ្នកឡើយ។</p>
      </section>

      <section>
        <h2 class="text-2xl font-bold text-blue-950 mb-3 border-l-4 border-blue-600 pl-3">២. របៀបដែលយើងប្រើប្រាស់ព័ត៌មាន</h2>
        <p>ដូចដែលបានបង្ហាញក្នុងគំរូសុវត្ថិភាពរបស់យើង យើងប្រើប្រាស់ទិន្នន័យរបស់អ្នក <span class="font-semibold">តែមួយមុខគត់</span> សម្រាប់គោលបំណងខាងក្រោម៖</p>
        <ul class="list-disc pl-8 mt-2 space-y-1">
          <li><span class="font-semibold">ការកំណត់អត្តសញ្ញាណ៖</span> ដើម្បីបង្កើតគណនី និងអនុញ្ញាតឱ្យអ្នកចូលប្រើប្រាស់ប្រព័ន្ធដោយមានសុវត្ថិភាព។</li>
          <li><span class="font-semibold">ការគ្រប់គ្រងទិន្នន័យសិក្សា៖</span> ដើម្បីរក្សាទុក និងសមកាលកម្ម (Sync) លទ្ធផលតេស្ត កម្រិតនៃ "បំណិនទាំង ១២ មុំ" និងប្រវត្តិនៃការសិក្សារបស់អ្នកនៅក្នុង Database Secure របស់យើង។</li>
          <li><span class="font-semibold">ការទំនាក់ទំនង៖</span> ដើម្បីផ្ញើព័ត៌មានសំខាន់ៗទាក់ទងនឹងគណនី ឬការធ្វើបច្ចុប្បន្នភាពប្រព័ន្ធ។</li>
        </ul>
      </section>

      <section>
        <h2 class="text-2xl font-bold text-blue-950 mb-3 border-l-4 border-blue-600 pl-3">៣. ការការពារ និងការរក្សាទុកទិន្នន័យ</h2>
        <p>យើងអនុវត្តវិធានការសុវត្ថិភាពបច្ចេកទេសយ៉ាងតឹងរ៉ឹង ដើម្បីការពារទិន្នន័យរបស់អ្នក៖</p>
        <ul class="list-disc pl-8 mt-2 space-y-1">
          <li>ទិន្នន័យទាំងអស់ត្រូវបានរក្សាទុកក្នុង Database ដែលមានការការពារកម្រិតខ្ពស់នៅលើ AWS (Amazon Web Services)។</li>
          <li>យើង <span class="font-bold text-red-700">មិនលក់ មិនដោះដូរ ឬមិនបញ្ជូន</span> ព័ត៌មានឯកជនរបស់អ្នកទៅឱ្យភាគីទីបីដោយគ្មានការអនុញ្ញាតឡើយ។</li>
        </ul>
      </section>

      <section>
        <h2 class="text-2xl font-bold text-blue-950 mb-3 border-l-4 border-blue-600 pl-3">៤. ទំនាក់ទំនង</h2>
        <p>ប្រសិនបើអ្នកមានសំណួរអំពីគោលការណ៍ឯកជនភាពនេះ សូមទាក់ទងមកយើងខ្ញុំតាមរយៈ៖</p>
        <p class="mt-2 font-mono text-blue-800 bg-blue-50 p-3 rounded-md">scientia.officialis.9@gmail.com</p>
      </section>
    </div>

    <div class="mt-16 border-t border-gray-200 pt-8 text-center text-sm text-gray-500">
      © 2026 PCC. All rights reserved.
    </div>
  </div>
</template>

<style scoped>
/* Ensure Kantumruy font is loaded for standard Khmer look */
.font-kantumruy {
  font-family: 'Kantumruy Pro', sans-serif;
}
</style>