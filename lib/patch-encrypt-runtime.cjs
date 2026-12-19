'use strict';

// Retain HBE's installed key derivation, cipher and content format. Adapt its
// lifecycle to the theme without editing node_modules or shipping diagnostics.
module.exports = function patchEncryptRuntime(original) {
  let runtime = original.replace(/\r\n/g, '\n');
  function replaceOnce(before, after) {
    if (runtime.split(before).length !== 2) {
      throw new Error('HBE runtime changed; review the theme compatibility patch.');
    }
    runtime = runtime.replace(before, () => after);
  }
  replaceOnce("(() => {\n  'use strict';", "window.AgrumeEncryptMount = function () {\n  'use strict';");
  replaceOnce("  const mainElement = document.getElementById('hexo-blog-encrypt');", `  const mainElement = document.getElementById('hexo-blog-encrypt');
  if (!mainElement || !mainElement.getElementsByTagName('script')['hbeData']) { window.AgrumeEncrypt = null; return; }
  if (mainElement.dataset.encryptionInitialized) return;
  mainElement.dataset.encryptionInitialized = 'true';`);
  replaceOnce('  const storage = window.localStorage;', `  const storage = {
    getItem(key) { try { return window.localStorage.getItem(key); } catch (_) { return null; } },
    setItem(key, value) { try { window.localStorage.setItem(key, value); } catch (_) {} },
    removeItem(key) { try { window.localStorage.removeItem(key); } catch (_) {} }
  };
  let pending = false;
  let currentState = {status: 'locked', reason: null};
  function notify(status, reason = null) {
    currentState = {status, reason};
    if (!mainElement.isConnected) return;
    window.dispatchEvent(new CustomEvent('agrumestly:decryptstate', {detail: {...currentState}}));
  }`);
  replaceOnce("      const hideButton = document.createElement('button');", `      // Do not insert, execute, enhance or announce unverified content.
      if (!await verifyContent(hmacKey, decoded)) {
        notify('error', 'integrity');
        return false;
      }

      if (!mainElement.isConnected) return false;
      const hideButton = document.createElement('button');`);
  replaceOnce('        window.localStorage.removeItem(storageName);', '        storage.removeItem(storageName);');
  replaceOnce('        window.location.reload();', '        if (window.AgrumeNavigation) window.AgrumeNavigation.refresh();\n        else window.location.reload();');
  replaceOnce(`      document.getElementById('hexo-blog-encrypt').style.display = 'inline';
      document.getElementById('hexo-blog-encrypt').innerHTML = '';
      document.getElementById('hexo-blog-encrypt').appendChild(await convertHTMLToElement(decoded));
      document.getElementById('hexo-blog-encrypt').appendChild(hideButton);`, `      const revealed = await convertHTMLToElement(decoded);
      if (!mainElement.isConnected) return false;
      mainElement.style.display = 'inline';
      mainElement.innerHTML = '';
      mainElement.appendChild(revealed);
      mainElement.appendChild(hideButton);`);
  replaceOnce('      return await verifyContent(hmacKey, decoded);', '      return true;');
  replaceOnce('      alert(wrongPassMessage);', "      notify('error', 'password');");
  runtime = runtime.replace(/^[\t ]*console\.log\([^\r\n]*\);[\t ]*$/gm, '');
  replaceOnce('      alert(wrongHashMessage);', '      // The caller reports integrity failure without exposing the content.');

  const start = runtime.indexOf('  function hbeLoader() {');
  const end = runtime.indexOf('  hbeLoader();', start);
  if (start < 0 || end < 0) throw new Error('HBE loader changed; review the theme compatibility patch.');
  runtime = runtime.slice(0,start) + `  async function runUnlock(provider, saveCache) {
    if (pending || currentState.status === 'success') return false;
    pending = true;
    notify('pending');
    try {
      const {decryptKey, iv, hmacKey} = await provider();
      if (!mainElement.isConnected) return false;
      const success = await decrypt(decryptKey, iv, hmacKey);
      if (!success) {
        storage.removeItem(storageName);
        return false;
      }
      if (saveCache) {
        // Caching is optional; it must never turn a successful unlock into an error.
        try {
          const [dk, hmk] = await Promise.all([
            cryptoObj.subtle.exportKey('jwk', decryptKey),
            cryptoObj.subtle.exportKey('jwk', hmacKey)
          ]);
          storage.setItem(storageName, JSON.stringify({dk, iv: arrayBufferToHex(iv), hmk}));
        } catch (_) {}
      }
      notify('success');
      return true;
    } catch (_) {
      storage.removeItem(storageName);
      notify('error', saveCache ? 'unavailable' : 'cache');
      return false;
    } finally {
      pending = false;
    }
  }

  window.AgrumeEncrypt = {
    getState: () => ({...currentState}),
    unlock: password => runUnlock(async () => {
      const material = await getKeyMaterial(password);
      const [hmacKey, decryptKey, iv] = await Promise.all([
        getHmacKey(material), getDecryptKey(material), getIv(material)
      ]);
      return {hmacKey, decryptKey, iv};
    }, true)
  };

  // Keep Enter support for the plugin's original markup, without the old IME
  // branch or an exception when the password field has already been removed.
  mainElement.addEventListener('keydown', event => {
    if (event.isComposing || event.keyCode === 229 ||
        (event.key !== 'Enter' && event.keyCode !== 13)) return;
    const input = document.getElementById('hbePass');
    if (!input || !input.value) return;
    event.preventDefault();
    window.AgrumeEncrypt.unlock(input.value);
  });

  let cached = null;
  try { cached = JSON.parse(storage.getItem(storageName)); }
  catch (_) { storage.removeItem(storageName); }
  if (cached) {
    runUnlock(async () => {
      const [decryptKey, hmacKey] = await Promise.all([
        cryptoObj.subtle.importKey('jwk', cached.dk, {name:'AES-CBC', length:256}, true, ['decrypt']),
        cryptoObj.subtle.importKey('jwk', cached.hmk, {name:'HMAC', hash:'SHA-256', length:256}, true, ['verify'])
      ]);
      return {decryptKey, hmacKey, iv:hexToArray(cached.iv).buffer};
    }, false);
  }` + runtime.slice(end + '  hbeLoader();'.length);
  if (/\bconsole\.(?:log|debug|info)\s*\(/.test(runtime)) {
    throw new Error('Review HBE diagnostics before generating the site.');
  }
  if (!runtime.trimEnd().endsWith('})();')) throw new Error('HBE wrapper changed.');
  runtime = runtime.trimEnd().slice(0, -5) + `};
window.addEventListener('agrumestly:pagechange', window.AgrumeEncryptMount);
window.AgrumeEncryptMount();\n`;
  return runtime;
};
