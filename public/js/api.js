// 서버 API 호출 도우미.
// 상대 경로(/api/...)로 호출하므로 localhost 든 JCloud 주소든 화면을 연 서버로 요청이 간다.
class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', '서버에 연결할 수 없습니다. 네트워크를 확인해주세요.');
  }

  // 본문이 JSON 이 아니면(예: 프록시 오류 페이지) null 로 둔다
  let data;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const error = data && data.error;
    throw new ApiError(
      res.status,
      error ? error.code : 'UNKNOWN',
      error ? error.message : `요청을 처리하지 못했습니다. (${res.status})`,
    );
  }
  return data;
}
