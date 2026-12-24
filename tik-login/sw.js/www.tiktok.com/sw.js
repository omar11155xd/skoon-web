// ────────────────────────────────────────────────────────────
// PNS runtime worker + CDN domain are region-specific. md3c renders this file
// per vregion at deploy time (tt-deploy.json -> md3c.config.json), substituting
// templateContext.pnsUrl / templateContext.cdnDomain. The IIFE throws loudly if
// a variable is missing so a misconfigured region fails the deploy render
// rather than shipping a broken SW.
// ────────────────────────────────────────────────────────────
importScripts(
  "https://sf16-website-login.neutral.ttwstatic.com/obj/tiktok_web_login_static/pns/runtime-worker/1.0.0.64/pns-runtime-sw.js",
);

importScripts('https://storage.googleapis.com/workbox-cdn/releases/7.4.0/workbox-sw.js');

let cdnDomain =
  "sf16-website-login.neutral.ttwstatic.com/obj/tiktok_web_login_static";

// SW_BUILD_VERSION is not region-specific; it is replaced at build time from
// the SCM BUILD_VERSION env var (falls back to 'dev' for local builds).
let SW_BUILD_VERSION = '1.0.0.107';
if (SW_BUILD_VERSION.startsWith('__')) {
  SW_BUILD_VERSION = 'dev';
}

workbox.setConfig({ debug: false });

// ────────────────────────────────────────────────────────────
// install: 立即取代 waiting 状态
// ────────────────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

// ────────────────────────────────────────────────────────────
// activate: 立即接管现有 client + 清掉历史 caches & IDB
// ────────────────────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      try {
        await self.clients.claim();
      } catch (e) {
        // 与 PNS 自带的 clients.claim() 是幂等的，理论上不会失败
      }

      // ⚠️ 关键: navigationPreload.enabled 是 ServiceWorkerRegistration 上的
      // 持久化状态, 由旧 desktop SW (1.0.0/1.0.1) 调用 enable() 后会跨 SW 版本保留。
      // 即使 v06 不再调用 enable(), 浏览器仍会发出带
      // `Service-Worker-Navigation-Preload: true` 的并行请求。
      // 必须在新 SW 中显式 disable() 才能真正关闭。
      try {
        if (self.registration && self.registration.navigationPreload) {
          await self.registration.navigationPreload.disable();
        }
      } catch (e) {
        // 老浏览器可能不支持 navigationPreload, ignore
      }

      // ────────────────────────────────────────────────────────
      // SW 升级 / 首次激活时主动把当前版本广播给所有受控页面，
      // 用于 TikTok Desktop 在 Slardar 中按 sw_version 切片埋点。
      // ────────────────────────────────────────────────────────
      try {
        const matched = await self.clients.matchAll({ includeUncontrolled: false, type: 'window' });
        for (const client of matched) {
          client.postMessage({ type: 'sw:version', payload: { version: SW_BUILD_VERSION } });
        }
      } catch (e) {
        // 任何异常都不能影响 SW 启动
      }
    })(),
  );
});

// self.skipWaiting();
// workbox.core.clientsClaim();

workbox.core.setCacheNameDetails({
  prefix: 'tiktok-app',
  suffix: 'v1',
  precache: 'precache',
  runtime: 'runtime',
});

// Commented out as they are no longer valid rules

// workbox.precaching.precacheAndRoute([
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/images/tiktok-logo/launch/splash_640x1136.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/images/tiktok-logo/launch/splash_750x1294.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/images/tiktok-logo/launch/splash_1242x2148.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/images/tiktok-logo/launch/splash_1125x2436.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/images/tiktok-logo/launch/splash_1536x2048.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/images/tiktok-logo/launch/splash_1668x2224.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/images/tiktok-logo/launch/splash_2048x2732.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/pwa/icon_128x128.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/pwa/icon_192x192.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/pwa/icon_256x256.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/pwa/icon_384x384.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/pwa/icon_512x512.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/images/tiktok-logo/amp/1x1.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/images/tiktok-logo/amp/3x4.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/images/tiktok-logo/amp/4x3.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/images/tiktok-logo/amp/m-hashtag-default.png', revision: null },
//   { url: 'https://lf16-tiktok-common.ibytedtos.com/obj/tiktok-web-common-sg/mtact/static/images/tiktok-logo/amp/amp_tiktok_cover.png', revision: null },
// ]);

// workbox.routing.registerRoute(
//   /^https:\/\/sf-tb-sg.ibytedtos.com\//,
//   new workbox.strategies.NetworkFirst(),
//   'GET'
// );

// workbox.routing.registerRoute(
//   /^https:\/\/((lf16-tiktok-common\.ibytedtos\.com)|(s0-a\.ipstatp\.com))\/tiktok\/falcon\//,
//   new workbox.strategies.CacheFirst({
//     cacheName: 'cdn-file',
//     plugins: [
//       new workbox.cacheableResponse.CacheableResponsePlugin({ statuses: [0, 200] }),
//       new workbox.expiration.ExpirationPlugin({ maxAgeSeconds: 7 * 24 * 60 * 60 }),
//     ]
//   })
// );

// workbox.routing.registerRoute(
//   /^https:\/\/((lf16-tiktok-common\.ibytedtos\.com)|(s0-a\.ipstatp\.com))\/musical\/resource\/mtact\/static\/fonts\//,
//   new workbox.strategies.CacheFirst({
//     cacheName: 'cdn-font-file',
//     plugins: [
//       new workbox.cacheableResponse.CacheableResponsePlugin({ statuses: [0, 200] }),
//       new workbox.expiration.ExpirationPlugin({ maxAgeSeconds: 7 * 24 * 60 * 60 }),
//     ]
//   })
// );

try {
  importScripts(`https://${cdnDomain}/tiktok/webapp/main/react-v18/webapp-desktop/sw/1.0.1/online/sw.js`);
} catch (e) {
  console.error('[Root SW] Failed to load desktop business SW', e);
}

let cdnSwVersion = '1.0.0.37';
if (cdnDomain.includes('lf16-tiktok-web.tiktokcdn-us.com')) {
  cdnSwVersion = '2.0.0.6';
}
try {
  importScripts(`https://${cdnDomain}/arch/cdn_switch_worker/${cdnSwVersion}/cdn-sw.js`);
} catch (e) {
  console.error('[Root SW] Failed to load CDN failover SW', e);
}

// ────────────────────────────────────────────────────────────
// → 浏览器对 navigation 请求会跳过本 SW 的 fetch 派发
// → fetchStart→requestStart 仅剩 PNS handler 的开销（< 5ms 量级）
// ────────────────────────────────────────────────────────────

// ────────────────────────────────────────────────────────────
// 主线程查询 SW 版本（用于 Slardar 切片埋点）
//
// 客户端用法:
//   const ch = new MessageChannel();
//   ch.port1.onmessage = (e) => console.log(e.data);
//   navigator.serviceWorker.controller.postMessage(
//     { type: 'sw:get_version' },
//     [ch.port2],
//   );
// ────────────────────────────────────────────────────────────
self.addEventListener('message', (event) => {
  try {
    const data = event.data || {};
    if (data.type !== 'sw:get_version') return;
    const reply = { type: 'sw:version', payload: { version: SW_BUILD_VERSION } };
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage(reply);
    } else if (event.source && typeof event.source.postMessage === 'function') {
      event.source.postMessage(reply);
    }
  } catch (e) {
    // 版本回包失败不应影响 SW 其它消息处理
  }
});
