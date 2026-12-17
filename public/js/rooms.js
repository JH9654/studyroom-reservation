// 학생: 스터디룸 선택 → 날짜별 시간표 확인 → 예약 신청
(async function roomsPage() {
  await initPage({ role: 'STUDENT' });

  const OPEN = '08:00'; // 시간표에 보여줄 운영 시간
  const CLOSE = '22:00';

  const el = {
    list: document.getElementById('room-list'),
    panel: document.getElementById('room-panel'),
    title: document.getElementById('room-title'),
    meta: document.getElementById('room-meta'),
    date: document.getElementById('date'),
    timeline: document.getElementById('timeline'),
    form: document.getElementById('reserve-form'),
    start: document.getElementById('start-time'),
    duration: document.getElementById('duration'),
    headcount: document.getElementById('headcount'),
    endPreview: document.getElementById('end-preview'),
    purpose: document.getElementById('purpose'),
    msg: document.getElementById('reserve-msg'),
  };

  let rooms = [];
  let selected = null;

  // 서버 규칙 R1-8 과 같은 범위: 오늘 ~ 30일 뒤 (서버가 다시 검사한다)
  const MAX_DAYS_AHEAD = 30;
  el.date.min = todayKst();
  el.date.max = addMinutes(`${todayKst()}T00:00`, MAX_DAYS_AHEAD * 24 * 60).slice(0, 10);
  el.date.value = todayKst();

  // 시작 시각 선택지 (30분 단위)
  for (let t = `2000-01-01T${OPEN}`; t < `2000-01-01T${CLOSE}`; t = addMinutes(t, 30)) {
    el.start.insertAdjacentHTML('beforeend', `<option value="${t.slice(11)}">${t.slice(11)}</option>`);
  }

  const startAt = () => `${el.date.value}T${el.start.value}`;
  const endAt = () => addMinutes(startAt(), Number(el.duration.value));

  function updateEndPreview() {
    const end = endAt();
    el.endPreview.value = end.slice(0, 10) === el.date.value ? end.slice(11) : `다음 날 ${end.slice(11)}`;
    el.timeline.querySelectorAll('.slot').forEach((slot) => {
      const inRange = slot.dataset.time >= el.start.value && `${el.date.value}T${slot.dataset.time}` < end;
      slot.classList.toggle('selected', inRange);
      slot.setAttribute('aria-pressed', String(inRange)); // 선택된 칸을 화면 낭독기에도 알린다
    });
  }

  function renderRoomList() {
    if (rooms.length === 0) {
      el.list.innerHTML = '<div class="card empty">예약 가능한 스터디룸이 없습니다.</div>';
      return;
    }
    el.list.innerHTML = rooms.map((room) => `
      <button type="button" class="list-item room-card ${selected && selected.id === room.id ? 'selected' : ''}"
        data-id="${room.id}" aria-pressed="${Boolean(selected && selected.id === room.id)}">
        <span>
          <span class="title">${escapeHtml(room.name)}</span>
          <span class="muted">${escapeHtml(room.location)} · 최대 ${room.capacity}명</span>
        </span>
      </button>`).join('');
  }

  async function renderTimeline() {
    const date = el.date.value;
    el.timeline.innerHTML = '<div class="muted">불러오는 중...</div>';
    let schedule;
    try {
      ({ schedule } = await api(`/rooms/${selected.id}/schedule?date=${date}`));
    } catch (err) {
      el.timeline.innerHTML = `<div class="msg msg-error">${escapeHtml(err.message)}</div>`;
      return;
    }

    const now = nowKst();
    const slots = [];
    for (let t = `${date}T${OPEN}`; t < `${date}T${CLOSE}`; t = addMinutes(t, 30)) {
      const end = addMinutes(t, 30);
      const hits = schedule.filter((s) => s.startAt < end && t < s.endAt);
      let state = 'free';
      let label = '비어 있음';
      if (hits.some((s) => s.mine)) [state, label] = ['mine', '내 예약'];
      else if (hits.some((s) => s.status === 'APPROVED')) [state, label] = ['taken', '예약 확정'];
      else if (hits.length > 0) [state, label] = ['pending', '신청 대기'];
      const past = t <= now;
      slots.push(`
        <button type="button" class="slot ${state} ${past ? 'past' : ''}" data-time="${t.slice(11)}"
          aria-label="${t.slice(11)} ${past ? '지난 시간' : label}"
          ${past || state === 'taken' || state === 'mine' ? 'disabled' : ''}>
          ${t.slice(11)}<span class="slot-state">${past ? '지난 시간' : label}</span>
        </button>`);
    }
    el.timeline.innerHTML = slots.join('');

    // 선택된 시작 시각이 이미 지났거나 예약된 칸이면, 첫 번째 빈 칸으로 옮긴다.
    const current = el.timeline.querySelector(`.slot[data-time="${el.start.value}"]`);
    if (!current || current.disabled) {
      const firstFree = el.timeline.querySelector('.slot:not([disabled])');
      if (firstFree) el.start.value = firstFree.dataset.time;
    }
    updateEndPreview();
  }

  function selectRoom(id) {
    selected = rooms.find((r) => r.id === id);
    el.panel.hidden = false;
    el.title.textContent = selected.name;
    el.meta.textContent = `${selected.location} · 최대 ${selected.capacity}명`;
    el.headcount.max = selected.capacity;
    hideMessage(el.msg);
    renderRoomList();
    renderTimeline();
    saveToUrl();
  }

  // 고른 방·날짜를 주소에 남겨, 새로고침하거나 주소를 공유해도 같은 화면이 열리게 한다
  function saveToUrl() {
    const params = new URLSearchParams({ room: selected.id, date: el.date.value });
    window.history.replaceState(null, '', `?${params}`);
  }

  el.list.addEventListener('click', (event) => {
    const card = event.target.closest('.room-card');
    if (!card) return;
    selectRoom(Number(card.dataset.id));
    // 목록을 다시 그리면 포커스가 사라지므로, 키보드 사용자를 위해 고른 카드로 돌려놓는다
    el.list.querySelector(`.room-card[data-id="${card.dataset.id}"]`).focus();
  });

  el.timeline.addEventListener('click', (event) => {
    const slot = event.target.closest('.slot');
    if (!slot || slot.disabled) return;
    el.start.value = slot.dataset.time;
    updateEndPreview();
  });

  el.date.addEventListener('change', () => {
    updateDateButtons();
    renderTimeline();
    if (selected) saveToUrl();
  });

  // 전날·다음 날 버튼: 신청 가능 범위(min~max) 밖으로는 이동하지 않는다
  function updateDateButtons() {
    document.getElementById('date-prev').disabled = el.date.value <= el.date.min;
    document.getElementById('date-next').disabled = el.date.value >= el.date.max;
  }
  function moveDate(days) {
    el.date.value = addMinutes(`${el.date.value}T00:00`, days * 24 * 60).slice(0, 10);
    el.date.dispatchEvent(new Event('change'));
  }
  document.getElementById('date-prev').addEventListener('click', () => moveDate(-1));
  document.getElementById('date-next').addEventListener('click', () => moveDate(1));
  updateDateButtons();
  el.start.addEventListener('change', updateEndPreview);
  el.duration.addEventListener('change', updateEndPreview);

  el.form.addEventListener('submit', (event) => {
    event.preventDefault();
    const button = el.form.querySelector('button[type=submit]');
    withBusy(button, async () => {
      hideMessage(el.msg);
      try {
        const { reservation } = await api('/reservations', {
          method: 'POST',
          body: {
            roomId: selected.id,
            startAt: startAt(),
            endAt: endAt(),
            purpose: el.purpose.value,
            headcount: Number(el.headcount.value),
          },
        });
        showMessage(
          el.msg,
          `${fmtRange(reservation.startAt, reservation.endAt)} 신청이 접수되었습니다. 관리자 승인 후 확정됩니다.`,
          'success',
        );
        el.purpose.value = '';
        renderTimeline();
      } catch (err) {
        showMessage(el.msg, err.message);
      }
    });
  });

  try {
    ({ rooms } = await api('/rooms'));
    const params = new URLSearchParams(window.location.search);
    const wantedDate = params.get('date');
    if (wantedDate && wantedDate >= el.date.min && wantedDate <= el.date.max) {
      el.date.value = wantedDate;
      updateDateButtons();
    }
    const wanted = rooms.find((r) => r.id === Number(params.get('room')));
    renderRoomList();
    if (rooms.length > 0) selectRoom((wanted || rooms[0]).id);
  } catch (err) {
    el.list.innerHTML = `<div class="msg msg-error">${escapeHtml(err.message)}</div>`;
  }
}());
