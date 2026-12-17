// ESLint 설정: 서버(Node, CommonJS), 테스트(Jest), 화면(브라우저 스크립트)을 나눠 검사한다.
const js = require('@eslint/js');
const globals = require('globals');

// api.js, common.js 가 전역으로 선언해 다른 화면 스크립트에서 쓰는 이름
const SHARED_BROWSER_GLOBALS = [
  'ApiError', 'api', 'STATUS_LABEL', 'escapeHtml', 'nowKst', 'todayKst', 'addMinutes',
  'fmtDate', 'fmtRange', 'fmtUtcStamp', 'statusBadge', 'showMessage', 'hideMessage',
  'toast', 'withBusy', 'homeOf', 'renderNav', 'initPage', 'openHistory',
];

const commonRules = {
  'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
  eqeqeq: ['error', 'always'],
  'no-var': 'error',
  'prefer-const': 'error',
  curly: ['error', 'multi-line'],
  'no-console': 'off',
};

module.exports = [
  { ignores: ['node_modules/', 'coverage/', 'data/', 'docs/'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js', 'scripts/**/*.js', 'tests/**/*.js', '*.config.js'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } },
    rules: commonRules,
  },
  {
    files: ['tests/**/*.js'],
    languageOptions: { globals: { ...globals.jest } },
  },
  {
    files: ['public/js/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...Object.fromEntries(SHARED_BROWSER_GLOBALS.map((name) => [name, 'readonly'])),
      },
    },
    rules: {
      ...commonRules,
      // 파일 최상위 선언은 다른 스크립트에서 쓰이므로 사용 여부를 검사하지 않는다
      'no-unused-vars': ['error', { vars: 'local', argsIgnorePattern: '^_' }],
      // 공용 파일은 위 전역 이름을 직접 선언하므로 재선언 검사를 끈다
      'no-redeclare': 'off',
    },
  },
];
