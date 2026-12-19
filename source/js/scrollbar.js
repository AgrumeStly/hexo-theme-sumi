(function () {
  'use strict';
  if (window.AgrumeScrollbar) return;
  // 触摸设备由系统自行处理 overlay 滚动，这里只在鼠标/触控板环境启用。
  if (window.matchMedia && !window.matchMedia('(pointer: fine)').matches) return;

  function bindOverlay(scroller, thumb) {
    let timer = null;
    let drag = null;
    function hide() {
      if (!drag && !thumb.matches(':hover')) thumb.style.opacity = '0';
    }
    function show() {
      thumb.style.opacity = '1';
      clearTimeout(timer);
      timer = setTimeout(hide, 700);
    }
    function update(showThumb) {
      const maxScroll = scroller.scrollHeight - scroller.clientHeight;
      const track = scroller.clientHeight;
      thumb.hidden = maxScroll <= 0 || track <= 0;
      if (thumb.hidden) return;
      const thumbH = Math.min(track, Math.max(24, (track / scroller.scrollHeight) * track));
      const thumbTop = (scroller.scrollTop / maxScroll) * (track - thumbH);
      thumb.style.height = thumbH + 'px';
      thumb.style.transform = 'translateY(' + thumbTop + 'px)';
      if (showThumb) show();
    }
    thumb.addEventListener('pointerenter', show);
    thumb.addEventListener('pointerleave', show);
    thumb.addEventListener('pointerdown', function (event) {
      if (event.button !== 0 || drag) return;
      update(false);
      const travel = scroller.clientHeight - thumb.getBoundingClientRect().height;
      if (thumb.hidden || travel <= 0) return;
      event.preventDefault();
      thumb.setPointerCapture(event.pointerId);
      drag = {
        id: event.pointerId, y: event.clientY, top: scroller.scrollTop,
        scale: (scroller.scrollHeight - scroller.clientHeight) / travel
      };
      show();
    });
    thumb.addEventListener('pointermove', function (event) {
      if (!drag || event.pointerId !== drag.id) return;
      scroller.scrollTop = drag.top + (event.clientY - drag.y) * drag.scale;
    });
    // 松手或取消时浏览器会自动释放指针捕获。
    thumb.addEventListener('lostpointercapture', function (event) {
      if (!drag || event.pointerId !== drag.id) return;
      drag = null;
      show();
    });
    window.addEventListener('scroll', function () { update(true); }, { passive: true });
    return update;
  }

  // 主页面滚动条（浮在视口上，不占宽度）；尺寸取 scrollingElement，事件绑在 window。
  const pageScroller = document.scrollingElement || document.documentElement;
  const pageThumb = document.createElement('div');
  pageThumb.className = 'overlay-scrollbar';
  pageThumb.setAttribute('aria-hidden', 'true');
  document.body.appendChild(pageThumb);
  const pageUpdate = bindOverlay(pageScroller, pageThumb);
  window.addEventListener('resize', function () { pageUpdate(false); });
  if (window.ResizeObserver) {
    new ResizeObserver(function () { pageUpdate(false); }).observe(document.body);
  }

  window.addEventListener('agrumestly:pagechange', function () { pageUpdate(false); });
  pageUpdate(false);

  window.AgrumeScrollbar = { update: pageUpdate };
})();
