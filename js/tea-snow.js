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

/* HOME이 아닌 페이지: 클릭하면 '茶' 글자가 팡! 하고 퍼짐 */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var COLORS = ['#e8968f', '#eab36a', '#8fc488', '#7fb4d1', '#a993cf', '#e094b9', '#c4a77d'];
  var COUNT = 10;         // 한 번에 나오는 글자 수
  var layer = document.createElement('div');
  layer.className = 'tea-pop';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);
  var rnd = function (a, b) { return a + Math.random() * (b - a); };

  window.addEventListener('pointerdown', function (e) {
    if (document.body.classList.contains('page-home')) return;
    if (e.button && e.button !== 0) return;
    if (e.target.closest && e.target.closest('#sound-btn')) return;
    for (var i = 0; i < COUNT; i++) {
      var el = document.createElement('span');
      el.textContent = '茶';
      el.style.left = e.clientX + 'px';
      el.style.top = e.clientY + 'px';
      el.style.color = COLORS[Math.floor(Math.random() * COLORS.length)];
      el.style.fontSize = rnd(10, 16).toFixed(1) + 'px';   // 글자 크기(px) 최소~최대
      layer.appendChild(el);
      var ang = (i / COUNT) * Math.PI * 2 + rnd(-0.3, 0.3);
      var dist = rnd(36, 80);
      var dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist;
      var rot = rnd(-160, 160);
      var anim = el.animate([
        { transform: 'translate(-50%,-50%) scale(.3) rotate(0deg)', opacity: 1, easing: 'cubic-bezier(.2,.8,.3,1)' },
        { transform: 'translate(calc(-50% + ' + dx * 0.8 + 'px), calc(-50% + ' + dy * 0.8 + 'px)) scale(1.1) rotate(' + rot * 0.6 + 'deg)', opacity: 1, offset: 0.6, easing: 'ease-in' },
        { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + (dy + 28) + 'px)) scale(.9) rotate(' + rot + 'deg)', opacity: 0 }
      ], { duration: rnd(750, 1000) });
      anim.onfinish = (function (n) { return function () { n.remove(); }; })(el);
    }
  }, true);
})();
