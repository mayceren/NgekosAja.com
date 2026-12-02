(function (N) {
  'use strict';

  const storageKey = 'ngekosaja.onboarding.v1';
  const dialog = document.getElementById('onboarding');
  const steps = [
    {
      label: 'Cari & bandingkan kos',
      title: 'Temukan tempat pulang.',
      description: 'Cari dan bandingkan kos berdasarkan lokasi, anggaran, dan fasilitas yang sesuai dengan kebutuhanmu.',
      visual: '<img class="onboarding-photo" src="assets/images/room-2.jpg" alt="Kamar dengan tempat tidur, pencahayaan hangat, dan interior bernuansa natural.">'
    },
    {
      label: 'Pembayaran sewa',
      title: 'Sewa beres, hati tenang.',
      description: 'Pantau tagihan, pengingat jatuh tempo, dan riwayat pembayaran sewa dalam satu tempat.',
      note: 'Pembayaran tersedia dalam simulasi tanpa perpindahan uang.',
      visual: `<div class="onboarding-preview onboarding-invoice">
        <div class="onboarding-preview-head">
          <span class="onboarding-icon">${N.icon('receipt')}</span>
          <div><strong>Tagihan sewa</strong><small>Contoh tagihan</small></div>
          <span class="onboarding-tag">Simulasi</span>
        </div>
        <p class="onboarding-amount">${N.money(1500000)}</p>
        <div class="onboarding-preview-row">${N.icon('calendar')}<span>Jatuh tempo</span><strong>5 Desember</strong></div>
        <div class="onboarding-preview-row">${N.icon('bell')}<span>Pengingat sewa</span><strong>H-3</strong></div>
      </div>`
    },
    {
      label: 'Pengelolaan kos',
      title: 'Urusan kos lebih ringan.',
      description: 'Kelola properti, penghuni, komunikasi, dan laporan keluhan melalui satu platform terintegrasi.',
      visual: `<img class="onboarding-photo" src="assets/images/room-12.jpg" alt="">
      <div class="onboarding-preview onboarding-workspace">
        <div class="onboarding-preview-head">
          <span class="onboarding-icon">${N.icon('building')}</span>
          <div><strong>Ringkasan properti</strong><small>Contoh tampilan pemilik</small></div>
        </div>
        <div class="onboarding-preview-row">${N.icon('bed')}<span>Kamar terisi</span><strong>8 dari 10</strong></div>
        <div class="onboarding-preview-row">${N.icon('tool')}<span>Keluhan terbuka</span><strong>2 laporan</strong></div>
      </div>`
    }
  ];
  let index = 0;
  let opener;
  let dismissed = false;

  function renderStep() {
    const step = steps[index];
    const last = index === steps.length - 1;
    dialog.innerHTML = `
      <div class="onboarding-frame">
        <header class="onboarding-header">
          <span class="brand onboarding-brand"><img src="assets/icons/logo.svg" width="37" height="37" alt=""><span>Ngekos<span class="brand-light">Aja</span><small>.com</small></span></span>
          <button class="text-btn onboarding-skip" type="button" data-onboarding="skip" aria-label="Lewati onboarding">Lewati</button>
        </header>
        <div class="onboarding-slide">
          <div class="onboarding-copy">
            <p class="eyebrow">${step.label}</p>
            <h1 id="onboarding-title" tabindex="-1"><span class="sr-only">Layar ${index + 1} dari ${steps.length}. </span>${step.title}</h1>
            <p class="onboarding-description" id="onboarding-description">${step.description}</p>
            ${step.note ? `<p class="onboarding-note">${N.icon('shield')}${step.note}</p>` : ''}
          </div>
          <div class="onboarding-visual" data-visual="${index + 1}">${step.visual}</div>
        </div>
        <footer class="onboarding-footer">
          <div class="onboarding-progress" role="group" aria-label="Layar ${index + 1} dari ${steps.length}">
            <span class="onboarding-markers" aria-hidden="true">${steps.map((_, i) => `<span${i === index ? ' class="current"' : ''}></span>`).join('')}</span>
            <span aria-hidden="true">${index + 1} / ${steps.length}</span>
          </div>
          <div class="onboarding-actions">
            <button class="btn btn-outline" type="button" data-onboarding="back"${index === 0 ? ' disabled' : ''}>Kembali</button>
            <button class="btn btn-primary" type="button" data-onboarding="next">${last ? 'Mulai' : 'Selanjutnya'}${N.icon('arrow')}</button>
          </div>
        </footer>
      </div>`;
  }

  function focusStep() {
    dialog.scrollTop = 0;
    dialog.querySelector('#onboarding-title').focus({preventScroll: true});
  }

  function open(trigger) {
    if (dialog.open) return;
    opener = trigger;
    index = 0;
    renderStep();
    dialog.showModal();
    focusStep();
  }

  function dismiss(status) {
    dismissed = true;
    try {
      localStorage.setItem(storageKey, status);
    } catch {
      // Storage can be blocked. Keep the dialog dismissed for this document.
    }
    dialog.close();
    const target = opener?.isConnected ? opener : document.getElementById('main');
    if (target?.tagName === 'MAIN' && !target.hasAttribute('tabindex')) target.tabIndex = -1;
    target?.focus({preventScroll: true});
  }

  function move(offset) {
    const next = index + offset;
    if (next < 0 || next >= steps.length) return;
    index = next;
    renderStep();
    focusStep();
  }

  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-open-onboarding]');
    if (trigger) open(trigger);
  });
  dialog.addEventListener('click', event => {
    const action = event.target.closest('[data-onboarding]')?.dataset.onboarding;
    if (action === 'skip') dismiss('skipped');
    if (action === 'back') move(-1);
    if (action === 'next') {
      if (index === steps.length - 1) dismiss('completed');
      else move(1);
    }
  });
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss('skipped');
  });
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
    if (event.key !== 'Tab') return;
    const buttons = [...dialog.querySelectorAll('button:not(:disabled)')];
    const first = buttons[0];
    const last = buttons.at(-1);
    const active = document.activeElement;
    if (!buttons.includes(active) || (event.shiftKey ? active === first : active === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  });
  window.addEventListener('hashchange', () => {
    if (dialog.open) dialog.close();
  });

  N.prepareOnboarding = () => {
    const auth = window.NA;
    const initialHome = !N.route()[0] && !auth?.initialCallback.present;
    const initialUrl = location.href;
    return () => {
      if (!initialHome || location.href !== initialUrl || auth?.user || auth?.identityError || dismissed) return;
      try {
        if (['skipped', 'completed'].includes(localStorage.getItem(storageKey))) return;
      } catch {
        // The welcome screen remains usable without storage.
      }
      open();
    };
  };
})(window.NK);
