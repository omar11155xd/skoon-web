/**
 * ألعاب أيمن — روابط الشراء الفوري في متجر سلة (aymn.store).
 *
 * المكان الوحيد لروابط سلة:
 *  - باقات الاشتراك: كل شراء يسلّم العميل كود SUB-XXXX-XXXX على جواله/إيميله،
 *    ويفعّله من قسم «الاشتراك» بصفحة حسابه (ما تغيّر شي هناك).
 *    SALLA_CHECKOUT_ENABLED = false يرجّع أزرار الباقات لمنطقها القديم بـ
 *    js/agp-pricing.js (رسالة «قريبا» قبل 1 ديسمبر، وبعدها قسم الاشتراك بالحساب).
 *  - «اطلب تصميمك الخاص» (frame): خدمة تصميم إطار، بدون كود — التصميم والمنح
 *    يدوي من لوحة الأدمن. أي رابط فيه data-salla="frame" (زر «صمّم إطارك» بالهيدر)
 *    ياخذ رابطه من هنا.
 */
(function () {
  'use strict';
  var S = window.AGPSalla = {
    SALLA_CHECKOUT_ENABLED: true,
    plans: {
      month: { productId: 707750297, price: '24.99', url: 'https://aymn.store/ar/payment/p707750297' },
      two: { productId: 1354795972, price: '34.99', url: 'https://aymn.store/ar/payment/p1354795972' }
    },
    products: {
      // صفحة المنتج (يشوف التفاصيل والصورة ويطلب من هناك) — مو دفع مباشر
      frame: { productId: 2132420767, price: '14.95', url: 'https://aymn.store/ar/%D8%A7%D8%B7%D9%84%D8%A8-%D8%AA%D8%B5%D9%85%D9%8A%D9%85%D9%83-%D8%A7%D9%84%D8%AE%D8%A7%D8%B5/p2132420767' }
    }
  };

  /* الروابط اللي عليها data-salla="<مفتاح>" تاخذ رابط الدفع وتفتح بتبويب جديد */
  function apply() {
    Array.prototype.forEach.call(document.querySelectorAll('a[data-salla]'), function (a) {
      var p = S.products[a.getAttribute('data-salla')];
      if (!p || !p.url) return;
      a.href = p.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
})();
