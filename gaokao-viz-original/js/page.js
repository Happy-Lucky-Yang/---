/** 页面淡入淡出跳转 */
export function navigateTo(url) {
  document.body.classList.add('page-leave');
  setTimeout(() => { window.location.href = url; }, 380);
}

export function bindPageLinks() {
  document.querySelectorAll('[data-nav]').forEach(el => {
    el.addEventListener('click', e => {
      e.preventDefault();
      navigateTo(el.getAttribute('href') || el.dataset.nav);
    });
  });
}
