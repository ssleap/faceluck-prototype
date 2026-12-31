// Share, in-app browser helpers. A plain file (no inline code) so the page's
// Content-Security-Policy can forbid inline scripts.
(() => {
  // Never run inside another site's frame (clickjacking).
  if (window.top !== window.self) { document.documentElement.remove(); throw new Error('framed'); }

  const SDK = 'https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js';
  const SDK_HASH = 'sha384-DKYJZ8NLiK8MN4/C5P2dtSmLQ4KwPaoqAfyA/DfmEc1VDxu4yyC7wy6K1Hs90nka';
  const key = () => window.FACELUCK_KAKAO_JS_KEY ||
    document.querySelector('meta[name="faceluck-kakao-js-key"]')?.content || '';
  let loading;

  // Called when the share screen opens: Kakao is contacted only by people who
  // share, and is ready before the tap (popups need the tap itself).
  window.faceluckPrepareShare = function() {
    if (window.Kakao || !key()) return Promise.resolve();
    return loading ??= new Promise(resolve => {
      const s = document.createElement('script');
      s.src = SDK; s.integrity = SDK_HASH; s.crossOrigin = 'anonymous';
      s.onload = () => resolve();
      s.onerror = () => { loading = undefined; s.remove(); resolve(); };
      document.head.appendChild(s);
    });
  };

  window.faceluckShareToKakao = async function(title, description, url) {
    const kakaoKey = key();
    if (window.Kakao && kakaoKey) {
      try {
        if (!window.Kakao.isInitialized()) window.Kakao.init(kakaoKey);
        await window.Kakao.Share.sendDefault({
          objectType: 'feed',
          content: {
            title: title,
            description: description,
            imageUrl: new URL('og-image.png', document.baseURI).href,
            link: { mobileWebUrl: url, webUrl: url }
          },
          buttons: [{
            title: '내 관상과 인연점수 보기',
            link: { mobileWebUrl: url, webUrl: url }
          }]
        });
        return 'kakao';
      } catch {
        console.warn('Kakao Share fallback');
      }
    }

    if (navigator.share) {
      try {
        await navigator.share({ title: title, text: description, url: url });
        return 'nativeShare';
      } catch (error) {
        if (error && error.name === 'AbortError') return 'cancelled';
        console.warn('Native Share failed');
        return 'failed';
      }
    }

    return 'unavailable';
  };

  // Browsers inside chat/social apps often have no camera.
  const ua = navigator.userAgent || '';
  const kakaoTalk = /KAKAOTALK/i.test(ua);
  window.faceluckInAppBrowser = kakaoTalk || /Instagram|FBAN|FBAV|Line\/|NAVER\(inapp/i.test(ua);
  /** Opens this page in the real browser; false when the app offers no way. */
  window.faceluckOpenExternal = function() {
    const here = location.href;
    if (kakaoTalk) { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(here); return true; }
    if (/Android/i.test(ua)) {
      location.href = 'intent://' + here.replace(/^https?:\/\//, '') + '#Intent;scheme=https;end'; return true;
    }
    return false;
  };
})();
