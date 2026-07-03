/** 页面淡入淡出跳转 + 卷轴卷起效果 */
export function navigateTo(url) {
  document.body.classList.add('page-leave');
  // 卷轴卷起 clip-path 动画
  document.body.style.transition = 'clip-path 0.38s cubic-bezier(0.4,0,0.2,1), opacity 0.38s cubic-bezier(0.4,0,0.2,1)';
  document.body.style.clipPath = 'inset(0 0 0 0)';
  requestAnimationFrame(() => {
    document.body.style.clipPath = 'inset(30% 10% 30% 10%)';
  });
  setTimeout(() => { window.location.href = url; }, 400);
}

export function bindPageLinks() {
  document.querySelectorAll('[data-nav]').forEach(el => {
    el.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(el.getAttribute('href') || el.dataset.nav);
    });
  });
}
