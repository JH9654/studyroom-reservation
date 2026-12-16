// 한국 시간(KST, UTC+9) 'YYYY-MM-DDTHH:mm' 문자열을 다루는 함수 모음.
// 서버가 UTC로 동작하는 환경(JCloud 등)에서도 같은 결과가 나오도록
// 시스템 시간대에 의존하지 않고 직접 9시간을 더해 계산한다.
const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** Date → 'YYYY-MM-DDTHH:mm' (KST) */
function toKstString(date) {
  return new Date(date.getTime() + KST_OFFSET_MS).toISOString().slice(0, 16);
}

/** 현재 시각 (KST) */
function nowKst() {
  return toKstString(new Date());
}

/** 'YYYY-MM-DDTHH:mm' 에 분을 더한 결과 */
function addMinutes(kstString, minutes) {
  const ms = Date.parse(`${kstString}:00Z`) + minutes * 60 * 1000;
  return new Date(ms).toISOString().slice(0, 16);
}

/** 'YYYY-MM-DD' 형식이면서 실제로 존재하는 날짜인지 (2026-02-30 은 거짓) */
function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

/** 'YYYY-MM-DDTHH:mm' 형식이면서 실제로 존재하는 시각인지 */
function isValidDateTime(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return false;
  const ms = Date.parse(`${value}:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 16) === value;
}

/** 두 시각 사이의 분 (to - from) */
function diffMinutes(from, to) {
  return (Date.parse(`${to}:00Z`) - Date.parse(`${from}:00Z`)) / 60000;
}

module.exports = { toKstString, nowKst, addMinutes, isValidDate, isValidDateTime, diffMinutes };
