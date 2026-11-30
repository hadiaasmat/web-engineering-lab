const form = document.getElementById('reg-form');
const nameInput = document.getElementById('name');
const emailInput = document.getElementById('email');
const eventSelect = document.getElementById('event');
const nameError = document.getElementById('name-error');
const emailError = document.getElementById('email-error');
const status = document.getElementById('status');

form.addEventListener('submit', function (e) {
  e.preventDefault();

  nameError.textContent = '';
  emailError.textContent = '';
  status.textContent = '';
  nameInput.removeAttribute('aria-invalid');
  emailInput.removeAttribute('aria-invalid');

  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  let valid = true;

  if (name === '') {
    nameError.textContent = 'Please enter your name.';
    nameInput.setAttribute('aria-invalid', 'true');
    valid = false;
  }

  if (email === '') {
    emailError.textContent = 'Please enter your email.';
    emailInput.setAttribute('aria-invalid', 'true');
    valid = false;
  } else if (!email.includes('@')) {
    emailError.textContent = 'Email must contain @.';
    emailInput.setAttribute('aria-invalid', 'true');
    valid = false;
  }

  if (!valid) return;

  status.textContent = `Registered ${name} for ${eventSelect.value}.`;
  form.reset();
});