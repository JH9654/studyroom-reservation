# 03. 예약 상태 전이도

```mermaid
stateDiagram-v2
    [*] --> PENDING: 학생 신청 (R1)
    PENDING --> APPROVED: 관리자 승인 (R2)
    PENDING --> REJECTED: 관리자 거절 (R3) / 다른 예약 승인으로 자동 거절
    PENDING --> CANCELLED: 본인 취소 (R4)
    APPROVED --> CANCELLED: 본인 취소, 시작 전 (R4)
    APPROVED --> COMPLETED: 관리자 이용 완료 (R5)
    REJECTED --> [*]
    CANCELLED --> [*]
    COMPLETED --> [*]
```

## 허용 전이 표

| 현재 상태 \ 행동 | 승인 | 거절 | 취소 | 이용 완료 | 수정 |
|---|---|---|---|---|---|
| PENDING | ✅ 관리자 | ✅ 관리자 | ✅ 본인 | ❌ | ✅ 본인 |
| APPROVED | ❌ | ❌ | ✅ 본인(시작 전) | ✅ 관리자(시작 후) | ❌ |
| REJECTED | ❌ | ❌ | ❌ | ❌ | ❌ |
| CANCELLED | ❌ | ❌ | ❌ | ❌ | ❌ |
| COMPLETED | ❌ | ❌ | ❌ | ❌ | ❌ |

`REJECTED`, `CANCELLED`, `COMPLETED`는 **종료 상태**로, 이후 어떤 변경도 허용하지 않는다.
허용되지 않은 전이를 요청하면 서버는 `409 Conflict`와 실패 이유를 응답한다.

## 코드와의 연결

- 이 표는 `src/domain/reservation-rules.js` 의 `ACTIONS` 에 그대로 옮겨져 있고, 모든 상태 변경 API는 `assertTransition()` 으로 먼저 검사한다.
- 실제 변경은 `UPDATE ... WHERE id = ? AND status = <현재 상태>` 로 **현재 상태가 그대로일 때만** 반영한다. 같은 요청이 두 번 들어오면 두 번째는 바뀐 행이 0건이므로 거절된다.
- `tests/reservation-rules.test.js` 가 5개 행동 × 5개 상태 = 25가지 조합을 모두 검증한다.
