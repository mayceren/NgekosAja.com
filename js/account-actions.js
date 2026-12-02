(function (N) {
  'use strict';

  const categories = ['Saran fitur', 'Pengalaman pengguna', 'Bug atau masalah teknis', 'Tampilan aplikasi', 'Lainnya'];
  const options = values => values.map(value => [value, value]);
  const connected = () => window.NA?.mode === 'connected';
  const cancel = '<button type="button" class="btn btn-outline" data-action="close-modal">Batal</button>';
  const close = '<div class="modal-actions"><button type="button" class="btn btn-primary" data-action="close-modal">Tutup</button></div>';

  N.accountActions = () => {
    const action = connected() ? 'data-auth-action' : 'data-action';
    return `
      <button type="button" class="account-feedback-link" ${action}="account-feedback">${N.icon('chat')}Feedback aplikasi ${N.icon('arrow')}</button>
      <button type="button" class="account-danger-link" ${action}="account-delete">${N.icon('trash')}Hapus akun saya ${N.icon('arrow')}</button>`;
  };

  function accountModal(title, markup) {
    N.modal(title, markup);
    const modal = document.querySelector('#modal-root .modal');
    modal.classList.add('account-action-modal');
    return modal;
  }

  function connectedNotice(title, message) {
    const modal = accountModal(title, `<p class="modal-description">${N.e(message)}</p>${close}`);
    modal.querySelectorAll('[data-action="close-modal"]').forEach(button => {
      button.removeAttribute('data-action');
      button.dataset.authAction = 'account-close';
    });
  }

  function deletionBlock(state, id) {
    const user = state.users.find(item => item.id === id);
    if (!user?.selfRegistered || id === 'guest' || user.role === 'admin') {
      return 'Penghapusan tersedia untuk profil yang dibuat sendiri melalui pendaftaran Demo. Akun contoh dan profil lama tanpa penanda pendaftaran dilindungi.';
    }
    const linked = ['properties', 'agreements', 'invoices', 'transactions', 'complaints', 'recurring', 'campaigns', 'activities']
      .some(key => state[key].some(row => [row.ownerId, row.tenantId, row.actorId].includes(id)));
    const chat = state.conversations.some(row =>
      [row.ownerId, row.participantId].includes(id) || row.messages.some(message => message.sender === id));
    const tenant = state.tenants.find(item => item.id === id);
    if (linked || chat || tenant?.roomId || tenant?.propertyId || tenant?.ownerId) {
      return 'Profil masih terhubung dengan properti, sewa, atau riwayat aktivitas. Penghapusan diblokir untuk menjaga data tersebut.';
    }
    return '';
  }

  N.openAccountDeletion = () => {
    if (connected()) {
      connectedNotice('Hapus akun terhubung', 'Penghapusan mandiri belum tersedia. Hubungi administrator platform untuk membahas penutupan akun dan data terkait.');
      return;
    }
    const id = N.actorId();
    const restriction = deletionBlock(N.state(), id);
    if (restriction) {
      accountModal('Hapus akun demo', `<p class="modal-description">${N.e(restriction)}</p>${close}`);
      return;
    }
    accountModal('Hapus akun demo', `
      <p class="modal-description">Profil <strong>${N.e(N.actor().name)}</strong>, preferensi, favorit, pencarian, dan feedback milik profil ini akan dihapus dari browser ini. Sesi demo akan berakhir. Tindakan ini tidak dapat dibatalkan.</p>
      <div id="demo-delete-intro" class="modal-actions">${cancel}<button type="button" class="btn btn-danger" data-action="account-delete-next">Lanjutkan</button></div>
      <form id="demo-delete-form" data-actor="${N.e(id)}" hidden>
        ${N.input('confirmation','Ketik HAPUS untuk mengonfirmasi','','text','required maxlength="20" autocomplete="off" spellcheck="false"')}
        <div class="form-error" role="alert" tabindex="-1"></div>
        <div class="modal-actions">${cancel}<button class="btn btn-danger" type="submit">Hapus akun demo</button></div>
      </form>`);
  };

  N.showDemoDeletionConfirmation = () => {
    const form = document.getElementById('demo-delete-form');
    if (!form) return;
    document.getElementById('demo-delete-intro').hidden = true;
    form.hidden = false;
    form.elements.confirmation.focus();
  };

  N.deleteDemoAccount = (id, confirmation) => {
    if (connected() || N.actorId() !== id) throw new Error('Konfirmasi kedaluwarsa. Buka kembali pengaturan akun yang aktif.');
    if (confirmation?.trim() !== 'HAPUS') throw new Error('Ketik HAPUS untuk mengonfirmasi penghapusan akun demo.');
    N.update(state => {
      const restriction = deletionBlock(state, id);
      if (restriction) throw new Error(restriction);
      for (const key of ['users', 'owners', 'tenants']) state[key] = state[key].filter(row => row.id !== id);
      for (const key of ['favorites', 'recentSearches', 'settings']) delete state[key][id];
      state.notifications = state.notifications.filter(row => row.userId !== id);
      state.analytics = state.analytics.filter(row => row.actorId !== id);
      if (state.feedback) state.feedback = state.feedback.filter(row => row.actorId !== id);
      if (state.activeOwnerId === id) state.activeOwnerId = state.owners[0]?.id || '';
      if (state.activeTenantId === id) state.activeTenantId = state.tenants[0]?.id || '';
      Object.assign(state, {role:'guest', activeUserId:'guest', compare:[], demoReminder:false});
    }, {persistent:true});
  };

  N.openAccountFeedback = () => {
    if (connected()) {
      connectedNotice('Feedback aplikasi', 'Pengiriman feedback ke pengelola platform belum tersedia pada akun terhubung.');
      return;
    }
    accountModal('Feedback aplikasi', `
      <p class="modal-description">Bagikan pengalamanmu menggunakan NgekosAja.com. Feedback demo disimpan di browser ini.</p>
      <form id="demo-feedback-form" data-actor="${N.e(N.actorId())}">
        <div class="form-grid">
          ${N.select('category','Kategori',[['','Pilih kategori'],...options(categories)],'','required')}
          ${N.select('rating','Rating pengalaman',[['','Pilih rating'],...options(['1','2','3','4','5'])],'','required')}
        </div>
        ${N.input('title','Judul','','text','required minlength="3" maxlength="100"')}
        <label class="field">Deskripsi<textarea name="description" rows="4" required minlength="10" maxlength="1000"></textarea></label>
        <div class="form-error" role="alert" tabindex="-1"></div>
        <div class="modal-actions">${cancel}<button class="btn btn-primary" type="submit">Kirim Feedback ${N.icon('arrow')}</button></div>
      </form>
      <div id="demo-feedback-success" hidden>
        <div class="notice" role="status" tabindex="-1">${N.icon('check')}Feedback demo tersimpan di browser ini.</div>${close}
      </div>`);
  };

  N.saveDemoFeedback = (id, {category, rating, title, description}) => {
    if (connected() || N.actorId() !== id) throw new Error('Form tidak lagi sesuai dengan akun aktif. Buka kembali Feedback.');
    const subject = title?.trim(), message = description?.trim();
    if (!categories.includes(category) || !/^[1-5]$/.test(rating || '') ||
        !subject || subject.length < 3 || subject.length > 100 ||
        !message || message.length < 10 || message.length > 1000) {
      throw new Error('Pilih kategori dan rating. Isi judul 3–100 karakter serta deskripsi 10–1.000 karakter.');
    }
    N.update(state => {
      (state.feedback ||= []).unshift({
        id: N.id('feedback'), actorId: id, category, rating: Number(rating),
        title: subject, description: message, createdAt: new Date().toISOString()
      });
    }, {persistent:true});
  };
})(window.NK);
