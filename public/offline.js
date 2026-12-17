const main = document.querySelector('main');
document.querySelector('#clear').onclick = () => {
  localStorage.removeItem('ct-offline');
  location.reload();
};
document.querySelector('form').onsubmit = async (e) => {
  e.preventDefault();
  const input = document.querySelector('input');
  try {
    const saved = localStorage.getItem('ct-offline');
    if (!saved) {
      main.textContent = 'No wallet saved on this device.';
      return;
    }
    const { salt, iv, data } = JSON.parse(saved);
    const material = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(input.value),
      'PBKDF2',
      false,
      ['deriveKey'],
    );
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: new Uint8Array(salt), iterations: 600000, hash: 'SHA-256' },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(iv) },
      key,
      new Uint8Array(data),
    );
    const wallet = JSON.parse(new TextDecoder().decode(plain));
    main.textContent = 'Saved ' + new Date(wallet.time).toLocaleString();
    for (const row of wallet.items) {
      const card = document.createElement('article');
      card.textContent = row.join(' · ');
      main.append(card);
    }
  } catch {
    main.textContent = 'Unable to unlock the saved wallet.';
  } finally {
    input.value = '';
  }
};
window.addEventListener('pagehide', () => {
  main.textContent = '';
});
