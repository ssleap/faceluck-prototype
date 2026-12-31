// First screen while the app downloads, and a way out when it does not arrive.
(() => {
  const splash = document.getElementById('splash');
  if (!splash) return;
  const slow = setTimeout(() => {
    document.getElementById('splash-note').textContent = '인터넷이 느린 것 같아요. 조금만 더 기다려 주세요.';
  }, 12000);
  const stuck = setTimeout(() => {
    document.getElementById('splash-text').textContent = '화면을 불러오지 못했어요';
    document.getElementById('splash-note').textContent = '인터넷 연결을 확인하고 다시 시도해 주세요. 계속 안 되면 크롬이나 사파리로 열어 주세요.';
    document.getElementById('splash-bar').remove();
    const b = document.createElement('button');
    b.textContent = '다시 불러오기';
    b.addEventListener('click', () => location.reload());
    splash.append(b);
  }, 45000);
  window.addEventListener('flutter-first-frame', () => {
    clearTimeout(slow); clearTimeout(stuck); splash.remove();
  }, { once: true });
})();
