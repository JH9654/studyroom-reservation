// 관리자: 승인 대기 처리, 전체 예약 조회·이용 완료 처리, 탭 전환
(async function adminPage() {
  await initPage({ role: 'ADMIN' });

  const el = {
    tabs: document.getElementById('admin-tabs'),
    pendingList: document.getElementById('pending-list'),
    pendingCount: document.getElementById('pending-count'),
    allList: document.getElementById('all-list'),
    filterStatus: document.getElementById('filter-status'),
    filterRoom: document.getElementById('filter-room'),
    rejectDialog: document.getElementById('reject-dialog'),
    rejectForm: document.getElementById('reject-form'),
    rejectReason: document.getElementById('reject-reason'),
    rejectMsg: document.getElementById('reject-msg'),
  };
  let rejecting = null;

  /* ---------- 탭 ---------- */
  function showTab(name) {
    el.tabs.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== name; });
    if (name === 'pending') loadPending();
    if (name === 'all') loadAll();
    if (name === 'rooms') window.AdminRooms.load();
  }
  el.tabs.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-tab]');
    if (tab) showTab(tab.dataset.tab);
  });

  function reservationRow(r, actions) {
    return `
      <div class="list-item">
        <div>
          <div class="row">
            ${statusBadge(r.status)}
            <span class="title">${escapeHtml(r.roomName)}</span>
            <span>${fmtRange(r.startAt, r.endAt)}</span>
          </div>
          <div class="muted">${escapeHtml(r.userName)} · ${escapeHtml(r.purpose)} · ${r.headcount}명</div>
          ${r.conflict ? '<div class="warn-text">같은 시간에 다른 신청이 있습니다. 하나를 승인하면 나머지는 자동 거절됩니다.</div>' : ''}
          ${r.rejectReason ? `<div class="warn-text">거절 사유: ${escapeHtml(r.rejectReason)}</div>` : ''}
        </div>
        <div class="actions">${actions}</div>
      </div>`;
  }

  /* ---------- 승인 대기 ---------- */
  async function loadPending() {
    try {
      const { reservations } = await api('/reservations?status=PENDING');
      // 같은 방에서 시간이 겹치는 대기 신청끼리 표시
      reservations.forEach((r) => {
        r.conflict = reservations.some((o) => o.id !== r.id && o.roomId === r.roomId
          && o.startAt < r.endAt && r.startAt < o.endAt);
      });
      el.pendingCount.textContent = reservations.length ? `(${reservations.length})` : '';
      el.pendingList.innerHTML = reservations.length === 0
        ? '<div class="card empty">승인을 기다리는 신청이 없습니다.</div>'
        : reservations.map((r) => reservationRow(r, `
            <button class="btn-sm btn-success" data-action="approve" data-id="${r.id}">승인</button>
            <button class="btn-sm btn-danger" data-action="reject" data-id="${r.id}">거절</button>
            <button class="btn-sm" data-action="history" data-id="${r.id}">이력</button>`)).join('');
      el.pendingList.dataset.items = JSON.stringify(reservations);
    } catch (err) {
      el.pendingList.innerHTML = `<div class="msg msg-error">${escapeHtml(err.message)}</div>`;
    }
  }

  /* ---------- 전체 예약 ---------- */
  async function loadAll() {
    const params = new URLSearchParams();
    if (el.filterStatus.value) params.set('status', el.filterStatus.value);
    if (el.filterRoom.value) params.set('roomId', el.filterRoom.value);
    try {
      const { reservations } = await api(`/reservations?${params}`);
      const now = nowKst();
      el.allList.innerHTML = reservations.length === 0
        ? '<div class="card empty">조건에 맞는 예약이 없습니다.</div>'
        : reservations.map((r) => reservationRow(r, `
            ${r.status === 'APPROVED' && r.startAt <= now
              ? `<button class="btn-sm btn-success" data-action="complete" data-id="${r.id}">이용 완료</button>` : ''}
            <button class="btn-sm" data-action="history" data-id="${r.id}">이력</button>`)).join('');
    } catch (err) {
      el.allList.innerHTML = `<div class="msg msg-error">${escapeHtml(err.message)}</div>`;
    }
  }
  el.filterStatus.addEventListener('change', loadAll);
  el.filterRoom.addEventListener('change', loadAll);

  async function loadRoomFilter() {
    try {
      const { rooms } = await api('/rooms?all=1');
      el.filterRoom.insertAdjacentHTML('beforeend', rooms
        .map((room) => `<option value="${room.id}">${escapeHtml(room.name)}</option>`).join(''));
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  /* ---------- 승인·거절·완료 버튼 ---------- */
  async function handleAction(event) {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const id = Number(button.dataset.id);
    const { action } = button.dataset;

    if (action === 'history') {
      openHistory(id);
      return;
    }
    if (action === 'reject') {
      const items = JSON.parse(el.pendingList.dataset.items || '[]');
      const r = items.find((x) => x.id === id);
      rejecting = id;
      document.getElementById('reject-info').textContent = `${r.userName} · ${r.roomName} · ${fmtRange(r.startAt, r.endAt)}`;
      el.rejectReason.value = '';
      hideMessage(el.rejectMsg);
      el.rejectDialog.showModal();
      return;
    }

    await withBusy(button, async () => {
      try {
        if (action === 'approve') {
          const { autoRejectedIds } = await api(`/reservations/${id}/approve`, { method: 'POST' });
          toast(autoRejectedIds.length
            ? `승인했습니다. 겹치는 신청 ${autoRejectedIds.length}건은 자동 거절되었습니다.`
            : '승인했습니다.');
        }
        if (action === 'complete') {
          await api(`/reservations/${id}/complete`, { method: 'POST' });
          toast('이용 완료로 처리했습니다.');
        }
      } catch (err) {
        toast(err.message, 'error');
      }
    });
    if (action === 'approve') loadPending();
    if (action === 'complete') loadAll();
  }
  el.pendingList.addEventListener('click', handleAction);
  el.allList.addEventListener('click', handleAction);

  el.rejectDialog.querySelector('[data-close]').addEventListener('click', () => el.rejectDialog.close());
  el.rejectForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const button = el.rejectForm.querySelector('button[type=submit]');
    withBusy(button, async () => {
      try {
        await api(`/reservations/${rejecting}/reject`, { method: 'POST', body: { reason: el.rejectReason.value } });
        el.rejectDialog.close();
        toast('신청을 거절했습니다.');
        loadPending();
      } catch (err) {
        showMessage(el.rejectMsg, err.message);
      }
    });
  });

  loadRoomFilter();
  showTab('pending');
}());
