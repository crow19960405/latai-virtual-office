// 在畫面繪製前套用已儲存的主題，避免重新整理時閃爍。首次載入預設為「辣台紅金總部」。
(function () {
  var ids = ['latai-red-gold', 'dark-tech', 'warm-wood', 'cyber-neon', 'classic-light'];
  var theme = 'latai-red-gold';
  try {
    var saved = window.localStorage.getItem('latai-office-theme');
    if (saved && ids.indexOf(saved) !== -1) theme = saved;
  } catch (error) {
    theme = 'latai-red-gold';
  }
  document.documentElement.dataset.theme = theme;
})();
