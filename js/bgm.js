/* 배경음악 (BGM)
   - 처음 들어오면 바로 재생을 시도 (기본값 = 켜짐)
   - 브라우저가 자동 재생을 막으면, 방문자가 처음 클릭/터치/키 입력하는 순간 바로 재생
   - 오른쪽 위 스피커 버튼으로 켜고 끄기 (끈 선택은 이 브라우저에 기억)
   - 다른 탭으로 가면 잠시 멈춤 */
(function () {
  var SRC = 'assets/audio/bgm.mp3';
  var VOLUME = 0.35;          // 볼륨 (0~1)
  var KEY = 'oochamn-bgm';

  var btn = document.getElementById('sound-btn');
  if (!btn) return;

  var audio = new Audio(SRC);
  audio.loop = true;
  audio.preload = 'auto';
  audio.volume = VOLUME;

  var wants = true;
  try { wants = localStorage.getItem(KEY) !== 'off'; } catch (e) {}

  function render(on) {
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? '배경음악 끄기' : '배경음악 켜기');
  }
  function play() {
    audio.volume = VOLUME;
    var p = audio.play();
    if (p && p.then) p.then(function () { render(true); }, function () { /* 아직 막힘 → 첫 입력 때 다시 */ });
    else render(true);
  }
  function stop() {
    audio.pause();
    render(false);
  }
  function save() { try { localStorage.setItem(KEY, wants ? 'on' : 'off'); } catch (e) {} }

  // 스피커 버튼: 지금 소리가 안 나고 있으면 켜고, 나고 있으면 끔
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    wants = audio.paused;
    save();
    wants ? play() : stop();
  });

  // 자동 재생이 막혔을 때: 첫 사용자 입력에서 재생
  var EVENTS = ['pointerdown', 'touchend', 'click', 'keydown'];
  function onFirstInput(e) {
    if (btn.contains(e.target)) return;
    if (!wants || !audio.paused) { detach(); return; }
    play();
    if (!audio.paused) detach();
  }
  function detach() { EVENTS.forEach(function (t) { window.removeEventListener(t, onFirstInput, true); }); }
  audio.addEventListener('playing', detach);

  document.addEventListener('visibilitychange', function () {
    if (!wants) return;
    if (document.hidden) audio.pause();
    else if (btn.classList.contains('is-on')) audio.play().catch(function () {});
  });

  // 기본값: 켜짐 → 들어오자마자 재생 시도
  render(wants);
  if (wants) {
    EVENTS.forEach(function (t) { window.addEventListener(t, onFirstInput, true); });
    play();
  }
})();
