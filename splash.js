// First screen while the app downloads, a way out when it does not arrive, and
// the move out of chat apps whose built-in browser cannot open the camera.
// A reading takes a minute: Chrome need not offer to install us as an app.
addEventListener('beforeinstallprompt', e => e.preventDefault());
(() => {
  const at = id => document.getElementById(id), splash = at('splash');
  if (!splash) return;
  const say = (text, note) => { at('splash-text').textContent = text; at('splash-note').textContent = note; };
  const button = (label, onClick) => {
    const b = document.createElement('button');
    b.textContent = label; b.addEventListener('click', onClick); splash.append(b);
    return b;
  };

  function start() {
    const slow = setTimeout(() => {
      at('splash-note').textContent = '인터넷이 느린 것 같아요. 조금만 더 기다려 주세요.';
    }, 12000);
    const stuck = setTimeout(() => {
      say('화면을 불러오지 못했어요', '인터넷 연결을 확인하고 다시 시도해 주세요. 계속 안 되면 크롬이나 사파리로 열어 주세요.');
      at('splash-bar').remove();
      button('다시 불러오기', () => location.reload());
    }, 45000);
    window.addEventListener('flutter-first-frame', () => {
      clearTimeout(slow); clearTimeout(stuck); splash.remove();
    }, { once: true });
    const app = document.createElement('script');
    app.src = 'flutter_bootstrap.js'; app.async = true;
    document.body.append(app);
  }

  const ua = navigator.userAgent || '', android = /Android/i.test(ua), kakao = /KAKAOTALK/i.test(ua);
  const keep = (() => {
    try {
      // Stays put: asked to, back from paying here, or bought readings live here.
      return sessionStorage.getItem('gulluck.here') || new URLSearchParams(location.search).has('payment') ||
        localStorage.getItem('faceluck.checkout.v1') || (localStorage.getItem('faceluck.savedReadings.v1') ?? '[]').length > 2;
    } catch { return false; }
  })();
  const caged = kakao || /Line\//i.test(ua) || (android && /Instagram|FBAN|FBAV/i.test(ua));
  if (!caged || keep) return start();

  say('휴대폰 브라우저에서 이어서 볼게요', '이 앱 안에서는 카메라가 잘 안 켜져요. 새 창이 열리지 않으면 아래 버튼을 눌러 주세요.');
  at('splash-bar').remove();
  const move = () => window.faceluckOpenExternal();
  const first = button('브라우저로 열기', move);
  const stay = button('여기서 그냥 볼래요', () => {
    try { sessionStorage.setItem('gulluck.here', '1'); } catch {}
    first.remove(); stay.remove(); say('할머니가 등불을 켜고 있어요', '처음에는 몇 초 걸릴 수 있어요'); start();
  });
  // Instagram and Facebook allow it only after a tap.
  if (kakao || /Line\//i.test(ua)) move();
})();
