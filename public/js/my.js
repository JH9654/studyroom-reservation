// 학생: 내 예약 목록, 수정, 취소, 상태 이력
(async function myPage() {
  await initPage({ role: 'STUDENT' });

  const list = document.getElementById('reservation-list');
  const tabs = document.getElementById('status-tabs');
  const dialog = document.getElementById('edit-dialog');
  const editForm = document.getElementById('edit-form');
  const editMsg = document.getElementById('edit-msg');

  let status = '';
  let reservations = [];
  let editing = null;

  function actionsFor(r) {
    const notStarted = r.startAt > nowKst();
    const buttons = [];
    // 버튼은 가능한 경우에만 보여주지만, 최종 판단은 서버가 다시 한다.
    if (r.status === 'PENDING') buttons.push(`<button class="btn-sm" data-action="edit" data-id="${r.id}">수정</button>`);
    if ((r.status === 'PENDING' || r.status === 'APPROVED') && notStarted) {
      buttons.push(`<button class="btn-sm btn-danger" data-action="cancel" data-id="${r.id}">취소</button>`);
    }
    buttons.push(`<button class="btn-sm" data-action="history" data-id="${r.id}">이력</button>`);
    return buttons.join('');
  }

  function render() {
    if (reservations.length === 0) {
      list.innerHTML = `<div class="card empty">예약이 없습니다. <a href="/rooms.html">예약하러 가기</a></div>`;
      return;
    }
    list.innerHTML = reservations.map((r) => `
      <div class="list-item">
        <div>
          <div class="row">
            ${statusBadge(r.status)}
            <span class="title">${escapeHtml(r.roomName)}</span>
            <span>${fmtRange(r.startAt, r.endAt)}</span>
          </div>
          <div class="muted">${escapeHtml(r.purpose)} · ${r.headcount}명</div>
          ${r.rejectReason ? `<div class="warn-text">거절 사유: ${escapeHtml(r.rejectReason)}</div>` : ''}
        </div>
        <div class="actions">${actionsFor(r)}</div>
      </div>`).join('');
  }

  async function load() {
    try {
      const query = status ? `?status=${status}` : '';
      ({ reservations } = await api(`/reservations/me${query}`));
      render();
    } catch (err) {
      list.innerHTML = `<div class="msg msg-error">${escapeHtml(err.message)}</div>`;
    }
  }

  tabs.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-status]');
    if (!tab) return;
    status = tab.dataset.status;
    tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === tab));
    load();
  });

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const id = Number(button.dataset.id);
    const r = reservations.find((x) => x.id === id);

    if (button.dataset.action === 'history') openHistory(id);

    if (button.dataset.action === 'cancel') {
      if (!window.confirm(`${r.roomName} ${fmtRange(r.startAt, r.endAt)} 예약을 취소할까요?`)) return;
      withBusy(button, async () => {
        try {
          await api(`/reservations/${id}/cancel`, { method: 'POST' });
          toast('예약을 취소했습니다.');
        } catch (err) {
          toast(err.message, 'error');
        }
        await load();
      });
    }

    if (button.dataset.action === 'edit') {
      editing = r;
      document.getElementById('edit-info').textContent = `${r.roomName} · ${fmtRange(r.startAt, r.endAt)}`;
      document.getElementById('edit-purpose').value = r.purpose;
      document.getElementById('edit-headcount').value = r.headcount;
      hideMessage(editMsg);
      dialog.showModal();
    }
  });

  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());

  editForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const button = editForm.querySelector('button[type=submit]');
    withBusy(button, async () => {
      try {
        await api(`/reservations/${editing.id}`, {
          method: 'PATCH',
          body: {
            purpose: document.getElementById('edit-purpose').value,
            headcount: Number(document.getElementById('edit-headcount').value),
          },
        });
        dialog.close();
        toast('예약을 수정했습니다.');
        await load();
      } catch (err) {
        showMessage(editMsg, err.message);
      }
    });
  });

  load();
}());
