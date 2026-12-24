/**
 * «برا السالفة» — جودة الرسومات لشاشة البث (إعداد gfx: auto · low · mid · high).
 *
 * «تلقائي» يختار المستوى من قوة جهاز المذيع (كرت الشاشة، عدد الأنوية، الذاكرة، جوال أو لا)،
 * والمشهد (oc-scene.js) يقدر ينزّل مستوى واحد بس لو الإطارات طاحت وهو على «تلقائي».
 *
 * window.OCGfx = { detect() → 'low'|'mid'|'high', resolve(setting) → المستوى الفعلي, NAMES, profile(level) }
 */
(function () {
    'use strict';
    var NAMES = { low: 'ضعيف', mid: 'متوازن', high: 'قوي' };
    var cached = null;

    function gpuName() {
        try {
            var c = document.createElement('canvas'), gl = c.getContext('webgl') || c.getContext('experimental-webgl');
            if (!gl) return '';
            var ext = gl.getExtension('WEBGL_debug_renderer_info');
            var n = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
            var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
            return n;
        } catch (e) { return ''; }
    }

    /** مستوى الجهاز: نقاط من كرت الشاشة والمعالج والذاكرة */
    function detect() {
        if (cached) return cached;
        var gpu = gpuName().toLowerCase(), cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 8;
        var mobile = /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && /mac/i.test(navigator.platform || ''));
        if (!gpu && !window.WebGLRenderingContext) return (cached = 'low');
        // رسم بالمعالج بدل كرت الشاشة = ضعيف أكيد
        if (/swiftshader|llvmpipe|software|basic render|microsoft basic/.test(gpu)) return (cached = 'low');
        var score = 0;
        if (/nvidia|geforce|rtx|gtx|quadro|radeon rx|radeon pro|apple m\d|apple gpu/.test(gpu)) score += 2;
        else if (/iris xe|arc|radeon/.test(gpu)) score += 1;
        else if (/intel|uhd|hd graphics|mali|adreno [1-5]\d\d|powervr/.test(gpu)) score -= 1;
        score += cores >= 8 ? 1 : cores <= 4 ? -1 : 0;
        score += mem >= 8 ? 1 : mem <= 4 ? -1 : 0;
        if (mobile) score -= 2;
        return (cached = score >= 2 ? 'high' : score >= 0 ? 'mid' : 'low');
    }

    function resolve(setting) { return setting === 'low' || setting === 'mid' || setting === 'high' ? setting : detect(); }

    /** ماذا يعني كل مستوى للمشهد */
    function profile(level) {
        if (level === 'low') return { dpr: 1, shadows: false, bloom: false, lite: true, liteAbove: 0 };
        if (level === 'mid') return { dpr: 1.25, shadows: true, bloom: true, lite: false, liteAbove: 16 };
        return { dpr: 2, shadows: true, bloom: true, lite: false, liteAbove: 30 };
    }

    window.OCGfx = { detect: detect, resolve: resolve, profile: profile, NAMES: NAMES };
})();
