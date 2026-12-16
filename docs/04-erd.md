# 04. ERD

```mermaid
erDiagram
    users ||--o{ reservations : "신청"
    rooms ||--o{ reservations : "대상"
    reservations ||--o{ reservation_logs : "상태 이력"
    users ||--o{ reservation_logs : "변경한 사람"

    users {
        INTEGER id PK
        TEXT email UK
        TEXT password_hash
        TEXT name
        TEXT role "STUDENT | ADMIN"
        TEXT created_at
    }
    rooms {
        INTEGER id PK
        TEXT name UK
        TEXT location
        INTEGER capacity
        INTEGER is_active "1 | 0"
        TEXT created_at
        TEXT updated_at
    }
    reservations {
        INTEGER id PK
        INTEGER user_id FK
        INTEGER room_id FK
        TEXT start_at
        TEXT end_at
        TEXT purpose
        INTEGER headcount
        TEXT status "PENDING | APPROVED | REJECTED | CANCELLED | COMPLETED"
        TEXT reject_reason
        TEXT created_at
        TEXT updated_at
    }
    reservation_logs {
        INTEGER id PK
        INTEGER reservation_id FK
        TEXT from_status
        TEXT to_status
        INTEGER actor_id FK
        TEXT memo
        TEXT created_at
    }
```

## 설계 메모

- **시각 저장**: `start_at`, `end_at`은 `YYYY-MM-DDTHH:mm` 형식 문자열(한국 시간)로 저장한다. 같은 형식이면 문자열 비교로 시간 순서를 비교할 수 있다.
- **스터디룸 삭제 대신 비활성화**: 예약 기록이 방을 참조하므로 방을 지우면 기록이 깨진다. `is_active = 0`으로 바꿔 신규 예약만 막는다.
- **중복 신청 방지**: 서버 규칙(R1-7)으로 검사하고, DB에도 같은 사용자·방·시작 시각의 진행 중 예약이 두 개 생기지 않도록 부분 유니크 인덱스를 둔다.
- **상태 이력**: 상태가 바뀔 때마다 `reservation_logs`에 기록해 누가 언제 바꿨는지 추적한다.
