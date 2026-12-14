const $ = (s) => document.querySelector(s);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const password = $('#password');
if (password) {
  $('#show-password').addEventListener('click', () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    $('#show-password').setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    $('#show-password').setAttribute('aria-pressed', String(show));
  });
  $('#password-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = $('#unlock-button');
    const status = $('#form-message');
    button.disabled = true;
    button.textContent = 'Đang mở…';
    status.textContent = '';
    try {
      const response = await fetch('/api/unlock', {method:'POST', headers:{'Accept':'application/json'}, body:new FormData(event.currentTarget), credentials:'same-origin'});
      password.value = '';
      if (response.ok) {window.location.replace('/trai-tim'); return;}
      if (response.status === 404 || response.status === 429) {window.location.assign('/404'); return;}
      status.textContent = 'Cánh cửa chưa mở được. Em thử lại sau một chút nhé.';
    } catch {status.textContent = 'Kết nối vừa gián đoạn. Em thử lại nhé.';}
    button.disabled = false;
    button.textContent = 'Mở cánh cửa nhỏ';
  });
}
let observer;
let reading = false;
function updateProgress() {
  if (!reading) return;
  const length = document.documentElement.scrollHeight - window.innerHeight;
  const progress = length > 0 ? Math.max(0, Math.min(1, window.scrollY / length)) : 1;
  $('#reading-progress').style.transform = 'scaleX(' + progress + ')';
}
window.addEventListener('scroll', updateProgress, {passive:true});
window.addEventListener('resize', updateProgress);
function makeBurst(button) {
  if (reduced.matches) return;
  const rect = button.getBoundingClientRect();
  for (let i = 0; i < 14; i++) {
    const piece = document.createElement('span');
    piece.className = 'burst';
    piece.textContent = i % 2 ? '✦' : '♡';
    piece.style.left = rect.left + rect.width / 2 + 'px';
    piece.style.top = rect.top + rect.height / 2 + 'px';
    const angle = Math.PI * 2 * i / 14;
    const distance = 100 + (i % 3) * 25;
    piece.style.setProperty('--bx', Math.cos(angle) * distance + 'px');
    piece.style.setProperty('--by', Math.sin(angle) * distance + 'px');
    document.body.append(piece);
    piece.addEventListener('animationend', () => piece.remove(), {once:true});
  }
}
async function closeLetter(event) {
  if (event) event.preventDefault();
  try {
    const response = await fetch('/api/close', {method:'POST',credentials:'same-origin'});
    if (!response.ok) throw new Error('Close failed');
    reading = false;
    observer?.disconnect();
    $('#letter-view')?.replaceChildren();
    window.location.replace('/');
  } catch {
    const status = $('#app-message');
    if (status) status.textContent = 'Chưa cất được lá thư. Em thử lại nhé.';
  }
}
document.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', closeLetter));
const openHeart = $('#open-heart');
if (openHeart) openHeart.addEventListener('click', async () => {
  openHeart.disabled = true;
  $('#app-message').textContent = 'Đang mở lá thư…';
  try {
    const response = await fetch('/api/letter', {credentials:'same-origin',cache:'no-store'});
    if (response.status === 404) {window.location.replace('/404'); return;}
    if (!response.ok) throw new Error('Letter unavailable');
    const sections = await response.json();
    makeBurst(openHeart);
    const view = $('#letter-view');
    const fragment = document.createDocumentFragment();
    sections.forEach((part, index) => {
      const section = document.createElement('section');
      section.className = 'letter-section' + (index === 0 ? ' first-letter seen' : '') + (part.interlude ? ' interlude' : '');
      const inner = document.createElement('div');
      inner.className = 'letter-reveal';
      if (part.interlude) {
        const symbol = document.createElement('div');
        symbol.className = 'interlude-heart';
        symbol.innerHTML = $('#heart-icon-template').innerHTML;
        const heading = document.createElement('h2');
        heading.textContent = part.text;
        const flowers = document.createElement('div');
        flowers.className = 'interlude-flower';
        flowers.innerHTML = $('#flower-template').innerHTML;
        inner.append(symbol, heading, flowers);
      } else {
        const title = document.createElement(index === 0 ? 'p' : 'h2');
        title.className = 'section-title';
        title.textContent = part.title;
        inner.append(title);
        if (index === 0) {
          const greeting = document.createElement('h1');
          greeting.className = 'letter-greeting';
          greeting.id = 'letter-heading';
          greeting.tabIndex = -1;
          greeting.textContent = 'Gửi em,';
          inner.append(greeting);
        }
        const text = document.createElement('p');
        text.className = 'letter-text';
        text.textContent = part.text;
        inner.append(text);
        if (index === 0) {
          const hint = document.createElement('p');
          hint.className = 'scroll-hint';
          hint.innerHTML = '<span class="scroll-line" aria-hidden="true"></span>Cuộn chậm thôi, còn vài điều anh muốn nói…';
          inner.append(hint);
        }
      }
      section.append(inner);
      fragment.append(section);
    });
    const ending = document.createElement('section');
    ending.className = 'letter-ending';
    ending.innerHTML = $('#heart-icon-template').innerHTML + '<p class="signature">Thương em,<br><span>Anh.</span></p><div class="ending-actions"><button class="text-button" id="read-again" type="button">Đọc lại từ đầu</button><button class="text-button" id="put-away" type="button">Cất lá thư</button></div>';
    fragment.append(ending);
    view.replaceChildren(fragment);
    if (!reduced.matches && 'IntersectionObserver' in window) {
      view.classList.add('has-reveal');
      observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) {entry.target.classList.add('seen'); observer.unobserve(entry.target);}
      }), {threshold:.08});
      view.querySelectorAll('.letter-section').forEach(section => observer.observe(section));
    }
    window.setTimeout(() => {
      $('#heart-view').hidden = true;
      view.hidden = false;
      document.body.classList.add('reading');
      $('#reading-progress').hidden = false;
      $('#app-message').textContent = '';
      reading = true;
      window.scrollTo({top:0,behavior:'instant'});
      $('#letter-heading').focus({preventScroll:true});
      updateProgress();
    }, reduced.matches ? 0 : 500);
    $('#read-again').addEventListener('click', () => {
      window.scrollTo({top:0,behavior:reduced.matches ? 'instant' : 'smooth'});
      $('#letter-heading').focus({preventScroll:true});
    });
    $('#put-away').addEventListener('click', closeLetter);
  } catch {
    $('#app-message').textContent = 'Chưa mở được lá thư. Em chạm lại vào trái tim nhé.';
    openHeart.disabled = false;
  }
});
window.addEventListener('pageshow', event => {if (event.persisted) window.location.reload();});
