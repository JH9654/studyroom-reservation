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

module.exports = { toKstString, nowKst, addMinutes };
