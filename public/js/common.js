// 모든 화면에서 쓰는 공통 기능: 로그인 확인, 상단 메뉴, 날짜 표시, 메시지, 이력 보기

const STATUS_LABEL = {
  PENDING: '승인 대기',
  APPROVED: '승인됨',
  REJECTED: '거절됨',
  CANCELLED: '취소됨',
  COMPLETED: '이용 완료',
};

/** 사용자 입력을 화면에 넣을 때 HTML 로 해석되지 않도록 (XSS 방지) */
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/* ---------- 날짜·시간 (항상 한국 시간 기준) ---------- */
const WEEKDAYS = '일월화수목금토';

function nowKst() {
  const text = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date());
  return text.replace(' ', 'T');
}

function todayKst() {
  return nowKst().slice(0, 10);
}

function addMinutes(kstString, minutes) {
  const ms = Date.parse(`${kstString}:00Z`) + minutes * 60000;
  return new Date(ms).toISOString().slice(0, 16);
}

/** '2026-12-17' → '12/17(목)' */
function fmtDate(date) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}(${WEEKDAYS[day]})`;
}

/** 예약 시간 표시: '12/17(목) 10:00 ~ 12:00' */
function fmtRange(startAt, endAt) {
  const sameDay = startAt.slice(0, 10) === endAt.slice(0, 10);
  const end = sameDay ? endAt.slice(11) : `${fmtDate(endAt.slice(0, 10))} ${endAt.slice(11)}`;
  return `${fmtDate(startAt.slice(0, 10))} ${startAt.slice(11)} ~ ${end}`;
}

/** DB의 UTC 'YYYY-MM-DD HH:MM:SS' → 한국 시간 'MM/DD HH:mm' */
function fmtUtcStamp(stamp) {
  const kst = addMinutes(stamp.replace(' ', 'T').slice(0, 16), 9 * 60);
  return `${kst.slice(5, 10).replace('-', '/')} ${kst.slice(11)}`;
}

function statusBadge(status) {
  return `<span class="badge badge-${status.toLowerCase()}">${STATUS_LABEL[status] || status}</span>`;
}

/* ---------- 메시지 ---------- */
function showMessage(el, text, type = 'error') {
  el.className = `msg msg-${type}`;
  el.textContent = text;
  el.hidden = false;
}

function hideMessage(el) {
  el.hidden = true;
  el.textContent = '';
}

let toastTimer;
function toast(text, type = 'info') {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    document.body.appendChild(el);
  }
  el.className = `toast ${type === 'error' ? 'error' : ''}`;
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3000);
}

/** 요청 중에는 버튼을 막아 같은 요청이 두 번 가지 않게 한다. (서버도 중복을 막는다) */
async function withBusy(button, work) {
  if (button.disabled) return undefined;
  button.disabled = true;
  try {
    return await work();
  } finally {
    button.disabled = false;
  }
}

/* ---------- 로그인 확인과 상단 메뉴 ---------- */
function homeOf(user) {
  return user.role === 'ADMIN' ? '/admin.html' : '/rooms.html';
}

function renderNav(user) {
  const links = user.role === 'ADMIN'
    ? [['/admin.html', '관리자']]
    : [['/rooms.html', '예약하기'], ['/my.html', '내 예약']];
  const here = window.location.pathname;
  const header = document.getElementById('site-header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="nav-inner">
      <a class="brand" href="${homeOf(user)}">스터디룸 예약</a>
      <nav class="nav-links">
        ${links.map(([href, text]) => `<a href="${href}" class="${here === href ? 'active' : ''}">${text}</a>`).join('')}
      </nav>
      <div class="nav-user">
        <span>${escapeHtml(user.name)} <span class="muted">(${user.role === 'ADMIN' ? '관리자' : '학생'})</span></span>
        <button type="button" class="btn-sm" id="logout-btn">로그아웃</button>
      </div>
    </div>`;
  document.getElementById('logout-btn').addEventListener('click', async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      window.location.href = '/';
    }
  });
}

/**
 * 로그인이 필요한 화면의 시작 처리.
 * 로그인하지 않았으면 로그인 화면으로, 역할이 다르면 그 역할의 첫 화면으로 보낸다.
 * (화면 이동은 편의를 위한 것이고, 실제 권한 검사는 서버가 한다.)
 */
async function initPage({ role } = {}) {
  let user;
  try {
    ({ user } = await api('/auth/me'));
  } catch (err) {
    // 로그인이 안 된 경우(401)에만 로그인 화면으로 보낸다.
    // 네트워크·서버 오류까지 로그아웃처럼 처리하면 사용자가 이유를 알 수 없다.
    if (err.status !== 401) {
      toast(err.message, 'error');
      throw err;
    }
    window.location.href = '/';
    return new Promise(() => {}); // 이동하는 동안 이후 코드를 실행하지 않음
  }
  if (role && user.role !== role) {
    window.location.href = homeOf(user);
    return new Promise(() => {});
  }
  renderNav(user);
  return user;
}

/* ---------- 예약 상태 이력 보기 ---------- */
async function openHistory(reservationId) {
  let dialog = document.getElementById('history-dialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'history-dialog';
    document.body.appendChild(dialog);
  }
  try {
    const { reservation, logs } = await api(`/reservations/${reservationId}`);
    dialog.innerHTML = `
      <h2>예약 상태 이력</h2>
      <p class="muted">${escapeHtml(reservation.roomName)} · ${fmtRange(reservation.startAt, reservation.endAt)}</p>
      <ul class="history">
        ${logs.map((log) => `
          <li>
            <div>${log.from_status ? `${statusBadge(log.from_status)} → ` : ''}${statusBadge(log.to_status)}</div>
            <div class="muted">${fmtUtcStamp(log.created_at)} · ${escapeHtml(log.actor_name)}
              (${log.actor_role === 'ADMIN' ? '관리자' : '학생'})</div>
            ${log.memo ? `<div class="muted">사유: ${escapeHtml(log.memo)}</div>` : ''}
          </li>`).join('')}
      </ul>
      <div class="dialog-actions"><button type="button" class="btn-primary" data-close>닫기</button></div>`;
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.showModal();
  } catch (err) {
    toast(err.message, 'error');
  }
}
