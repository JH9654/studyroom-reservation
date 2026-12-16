// 로그인·회원가입 화면
(function loginPage() {
  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  const msg = document.getElementById('auth-msg');

  // 이미 로그인되어 있으면 역할에 맞는 첫 화면으로 이동
  api('/auth/me')
    .then(({ user }) => { window.location.href = homeOf(user); })
    .catch(() => {});

  // 탭 전환
  document.querySelectorAll('[data-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('[data-tab]').forEach((t) => t.classList.toggle('active', t === tab));
      loginForm.hidden = tab.dataset.tab !== 'login';
      signupForm.hidden = tab.dataset.tab !== 'signup';
      hideMessage(msg);
    });
  });

  const formValues = (form) => Object.fromEntries(new FormData(form).entries());

  loginForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const button = loginForm.querySelector('button[type=submit]');
    withBusy(button, async () => {
      hideMessage(msg);
      try {
        const { user } = await api('/auth/login', { method: 'POST', body: formValues(loginForm) });
        window.location.href = homeOf(user);
      } catch (err) {
        showMessage(msg, err.message);
      }
    });
  });

  signupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const button = signupForm.querySelector('button[type=submit]');
    withBusy(button, async () => {
      hideMessage(msg);
      try {
        const { user } = await api('/auth/signup', { method: 'POST', body: formValues(signupForm) });
        window.location.href = homeOf(user);
      } catch (err) {
        showMessage(msg, err.message);
      }
    });
  });
}());
