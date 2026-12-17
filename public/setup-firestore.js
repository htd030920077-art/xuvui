const button = document.getElementById('copy-rules'),
  text = document.getElementById('rules-text'),
  status = document.getElementById('setup-status');
try {
  const response = await fetch(new URL('../firestore.rules?v=11', import.meta.url), { cache: 'no-store' });
  if (!response.ok) throw new Error();
  const rules = await response.text();
  if (!rules.startsWith("rules_version = '2';\n// XU VUI V10") ||
      !rules.trimEnd().endsWith('// XU VUI V10 END') ||
      !rules.includes('function rewardInvite(') || !rules.includes('match /mineParties/{r}') || !rules.includes('match /mineGifts/{code}') || !rules.includes('match /chickenFarms/{uid}'))
    throw new Error();
  text.value = rules;
  status.textContent = 'Đã tải V10 · ' + rules.trimEnd().split('\n').length + ' dòng. Bạn vẫn cần đăng Rules trên Firebase.';
  button.disabled = false;
  button.textContent = 'Sao chép toàn bộ Rules';
} catch {
  status.textContent =
    'Chưa tải đủ bản V10. Đừng dán bản cũ. Chờ GitHub Pages cập nhật rồi tải lại.';
}
button.onclick = async () => {
  try {
    await navigator.clipboard.writeText(text.value);
    status.textContent = 'Đã sao chép. Dán vào Firestore → Rules rồi nhấn Publish hoặc Publier.';
  } catch {
    text.parentElement.open = true;
    text.focus();
    text.select();
    status.textContent = 'Hãy sao chép phần văn bản đang được chọn, dán vào Rules và Publish.';
  }
};
