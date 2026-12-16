// 관리자: 스터디룸 등록·수정·비활성화·활성화
window.AdminRooms = (function adminRooms() {
  const table = document.getElementById('room-table');
  const createForm = document.getElementById('room-create-form');
  const createMsg = document.getElementById('room-create-msg');
  const editDialog = document.getElementById('room-edit-dialog');
  const editForm = document.getElementById('room-edit-form');
  const editMsg = document.getElementById('room-edit-msg');
  const $ = (id) => document.getElementById(id);

  let rooms = [];
  let editing = null;

  function render() {
    table.innerHTML = rooms.length === 0
      ? '<tr><td colspan="5" class="empty">등록된 스터디룸이 없습니다.</td></tr>'
      : rooms.map((room) => `
        <tr>
          <td>${escapeHtml(room.name)}</td>
          <td>${escapeHtml(room.location)}</td>
          <td>${room.capacity}명</td>
          <td>${room.isActive ? '<span class="badge badge-approved">운영 중</span>' : '<span class="badge badge-inactive">비활성</span>'}</td>
          <td class="actions" style="text-align:right">
            <button class="btn-sm" data-action="edit" data-id="${room.id}">수정</button>
            ${room.isActive
              ? `<button class="btn-sm btn-danger" data-action="deactivate" data-id="${room.id}">비활성화</button>`
              : `<button class="btn-sm btn-success" data-action="activate" data-id="${room.id}">활성화</button>`}
          </td>
        </tr>`).join('');
  }

  async function load() {
    try {
      ({ rooms } = await api('/rooms?all=1'));
      render();
    } catch (err) {
      table.innerHTML = `<tr><td colspan="5"><div class="msg msg-error">${escapeHtml(err.message)}</div></td></tr>`;
    }
  }

  table.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const id = Number(button.dataset.id);
    const room = rooms.find((r) => r.id === id);

    if (button.dataset.action === 'edit') {
      editing = room;
      $('edit-name').value = room.name;
      $('edit-location').value = room.location;
      $('edit-capacity').value = room.capacity;
      hideMessage(editMsg);
      editDialog.showModal();
      return;
    }

    if (button.dataset.action === 'deactivate'
      && !window.confirm(`'${room.name}'을(를) 비활성화할까요?\n승인 대기 중인 신청은 모두 자동 거절됩니다.`)) {
      return;
    }

    await withBusy(button, async () => {
      try {
        if (button.dataset.action === 'deactivate') {
          const { rejectedCount } = await api(`/rooms/${id}/deactivate`, { method: 'POST' });
          toast(`비활성화했습니다.${rejectedCount ? ` 대기 신청 ${rejectedCount}건이 거절되었습니다.` : ''}`);
        } else {
          await api(`/rooms/${id}/activate`, { method: 'POST' });
          toast('다시 활성화했습니다.');
        }
      } catch (err) {
        toast(err.message, 'error');
      }
    });
    load();
  });

  createForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const button = createForm.querySelector('button[type=submit]');
    withBusy(button, async () => {
      hideMessage(createMsg);
      try {
        const { room } = await api('/rooms', {
          method: 'POST',
          body: { name: $('new-name').value, location: $('new-location').value, capacity: Number($('new-capacity').value) },
        });
        showMessage(createMsg, `'${room.name}'을(를) 등록했습니다.`, 'success');
        createForm.reset();
        load();
      } catch (err) {
        showMessage(createMsg, err.message);
      }
    });
  });

  editDialog.querySelector('[data-close]').addEventListener('click', () => editDialog.close());
  editForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const button = editForm.querySelector('button[type=submit]');
    withBusy(button, async () => {
      try {
        await api(`/rooms/${editing.id}`, {
          method: 'PATCH',
          body: { name: $('edit-name').value, location: $('edit-location').value, capacity: Number($('edit-capacity').value) },
        });
        editDialog.close();
        toast('수정했습니다.');
        load();
      } catch (err) {
        showMessage(editMsg, err.message);
      }
    });
  });

  return { load };
}());
