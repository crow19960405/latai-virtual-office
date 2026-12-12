const form = document.querySelector('#login-form');
const input = document.querySelector('#password');
const error = document.querySelector('#login-error');
const button = form.querySelector('button');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  error.textContent = '';
  button.disabled = true;
  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: input.value }),
    });
    if (!response.ok) {
      error.textContent = '密碼不正確，請再試一次';
      input.focus();
      return;
    }
    window.location.href = '/';
  } catch {
    error.textContent = '無法連線，請稍後再試';
  } finally {
    button.disabled = false;
  }
});
