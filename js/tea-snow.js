/* HOME 화면에 '茶' 글자가 눈처럼 내리는 효과 (CSS: style.css 맨 아래 .tea-snow) */
(function () {
  var box = document.getElementById('tea-snow');
  if (!box) return;
  var COUNT = 28;                       // 글자 개수
  var SIZE = [11, 19];                  // 글자 크기(px) 최소~최대
  var SPEED = [12, 22];                 // 한 번 떨어지는 시간(초) 최소~최대
  var COLORS = ['#e8968f', '#eab36a', '#8fc488', '#7fb4d1', '#a993cf', '#e094b9', '#c4a77d'];
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var frag = document.createDocumentFragment();
  for (var i = 0; i < COUNT; i++) {
    var el = document.createElement('span');
    var dur = rnd(SPEED[0], SPEED[1]);
    el.textContent = '茶';
    el.style.left = rnd(0, 100).toFixed(2) + '%';
    el.style.fontSize = rnd(SIZE[0], SIZE[1]).toFixed(1) + 'px';
    el.style.color = COLORS[i % COLORS.length];
    el.style.opacity = rnd(0.75, 1).toFixed(2);
    el.style.animationDuration = dur.toFixed(2) + 's';
    el.style.animationDelay = (-rnd(0, dur)).toFixed(2) + 's';
    el.style.setProperty('--dx', rnd(-40, 40).toFixed(0) + 'px');
    el.style.setProperty('--rot', rnd(-120, 120).toFixed(0) + 'deg');
    frag.appendChild(el);
  }
  box.appendChild(frag);
})();
