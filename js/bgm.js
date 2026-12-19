/* 배경음악 (BGM)
   - 브라우저 정책상 소리는 자동 재생이 막혀 있어서, 방문자가 처음 클릭/터치/키 입력할 때 재생 시작
   - 오른쪽 위 스피커 버튼으로 켜고 끄기 (선택은 이 브라우저에 기억)
   - 다른 탭으로 가면 잠시 멈춤 */
(function () {
  var SRC = 'assets/audio/bgm.mp3';
  var VOLUME = 0.35;          // 최대 볼륨 (0~1)
  var FADE = 1200;            // 페이드 시간 (ms)
  var KEY = 'oochamn-bgm';

  var btn = document.getElementById('sound-btn');
  if (!btn) return;

  var audio = new Audio(SRC);
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = 0;

  var wants = true;
  try { wants = localStorage.getItem(KEY) !== 'off'; } catch (e) {}
  var started = false, fadeId = 0;

  function render(on) {
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? '배경음악 끄기' : '배경음악 켜기');
  }
  function fadeTo(target, done) {
    var from = audio.volume, t0 = performance.now(), id = ++fadeId;
    (function step(now) {
      if (id !== fadeId) return;
      var k = Math.min(1, (now - t0) / FADE);
      audio.volume = Math.max(0, Math.min(1, from + (target - from) * k));
      if (k < 1) requestAnimationFrame(step); else if (done) done();
    })(t0);
  }
  function play() {
    var p = audio.play();
    if (p && p.catch) p.catch(function () { render(false); });
    started = true;
    render(true);
    fadeTo(VOLUME);
  }
  function stop() {
    render(false);
    fadeTo(0, function () { audio.pause(); });
  }
  function save() { try { localStorage.setItem(KEY, wants ? 'on' : 'off'); } catch (e) {} }

  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    wants = !(btn.classList.contains('is-on'));
    save();
    wants ? play() : stop();
  });

  function firstTouch(e) {
    if (btn.contains(e.target)) return;
    window.removeEventListener('pointerdown', firstTouch, true);
    window.removeEventListener('keydown', firstTouch, true);
    if (wants && !started) play();
  }
  window.addEventListener('pointerdown', firstTouch, true);
  window.addEventListener('keydown', firstTouch, true);

  document.addEventListener('visibilitychange', function () {
    if (!btn.classList.contains('is-on')) return;
    if (document.hidden) audio.pause();
    else audio.play().catch(function () {});
  });

  render(false);
})();
