// pm2 실행 설정: 서버가 꺼지거나 JCloud 인스턴스가 재부팅되어도 자동으로 다시 실행한다.
// 사용법: pm2 start ecosystem.config.js
module.exports = {
  apps: [
    {
      name: 'studyroom',
      script: 'src/server.js',
      cwd: __dirname,
      // SQLite 파일 하나를 쓰고 트랜잭션을 한 프로세스에서 처리하므로 반드시 1개만 실행한다.
      instances: 1,
      exec_mode: 'fork',
      env: {
        NODE_ENV: 'production',
      },
      max_memory_restart: '300M', // 메모리가 비정상적으로 커지면 재시작
      time: true, // 로그에 시각 표시
    },
  ],
};
