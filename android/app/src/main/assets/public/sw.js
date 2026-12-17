/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "1872c500de691dce40960bb85481de07"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "20d4f3d52f9779a8866237594707ab74"
  }, {
    "url": "pwa-512x512.png",
    "revision": "a57283f86a4b7d2f98593a290e39a8b1"
  }, {
    "url": "pwa-192x192.png",
    "revision": "20d11094efda3ea7d0be40461dc2420a"
  }, {
    "url": "index.html",
    "revision": "f81412e3309d499e7c84c2029a16e423"
  }, {
    "url": "icon.svg",
    "revision": "1dbbfd981c69f1cdb6e1070aefa06c2f"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "c5f857f98910d7c5570b884d6431ee01"
  }, {
    "url": "src/assets/images/lecumberri_wood_tabletop_1797088346638.jpg",
    "revision": "93da0e149b1bff73aa8e0d7fb0e0ac65"
  }, {
    "url": "src/assets/images/lecumberri_courtyard_hero_1797088348229.jpg",
    "revision": "201e166c205d63849d94ba0b58946ea5"
  }, {
    "url": "assets/lecumberri-board-green-fixed.png",
    "revision": null
  }, {
    "url": "assets/lecumberri-board-clean.jpg",
    "revision": null
  }, {
    "url": "assets/index-CfiSfrw4.js",
    "revision": null
  }, {
    "url": "assets/index-BaLHbZNx.css",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "c5f857f98910d7c5570b884d6431ee01"
  }, {
    "url": "icon.svg",
    "revision": "1dbbfd981c69f1cdb6e1070aefa06c2f"
  }, {
    "url": "pwa-192x192.png",
    "revision": "20d11094efda3ea7d0be40461dc2420a"
  }, {
    "url": "pwa-512x512.png",
    "revision": "a57283f86a4b7d2f98593a290e39a8b1"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "20d4f3d52f9779a8866237594707ab74"
  }, {
    "url": "manifest.webmanifest",
    "revision": "a3185f89c06da091cf61ced5c02c8317"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
