const button = document.getElementById('copy-rules'),
  text = document.getElementById('rules-text'),
  status = document.getElementById('setup-status');
try {
  const response = await fetch(new URL('../firestore.rules?v=7', import.meta.url));
  if (!response.ok) throw new Error();
  const rules = await response.text();
  if (!rules.includes('match /mineGifts/{code}') || !rules.includes('match /chickenFarms/{uid}'))
    throw new Error();
  text.value = rules;
  button.disabled = false;
  button.textContent = 'Sao chép toàn bộ Rules';
} catch {
  status.textContent =
    'Chưa tải được quy tắc. Vui lòng tải lại trang hoặc mở tệp firestore.rules trong GitHub.';
}
button.onclick = async () => {
  try {
    await navigator.clipboard.writeText(text.value);
    status.textContent = 'Đã sao chép. Dán vào Firestore → Rules rồi nhấn Publish.';
  } catch {
    text.parentElement.open = true;
    text.focus();
    text.select();
    status.textContent = 'Hãy sao chép phần văn bản đang được chọn, dán vào Rules và Publish.';
  }
};
