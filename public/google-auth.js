import { firebaseConfig } from './firebase-config.js';

export async function createGoogleAuth() {
  const [appSdk, authSdk] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js')
  ]);
  const app = appSdk.initializeApp(firebaseConfig);
  const auth = authSdk.getAuth(app);
  auth.languageCode = 'vi';
  await authSdk.setPersistence(auth, authSdk.browserLocalPersistence);
  await auth.authStateReady();
  const provider = new authSdk.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return {
    currentUser: () => auth.currentUser,
    // Invoke directly in a click handler so mobile browsers allow the popup.
    signIn: () => authSdk.signInWithPopup(auth, provider).then(result => result.user),
    signOut: () => authSdk.signOut(auth)
  };
}

export function googleErrorMessage(error) {
  const messages = {
    'auth/popup-closed-by-user': 'Bạn đã đóng cửa sổ Google. Nhấn nút để thử lại khi sẵn sàng.',
    'auth/cancelled-popup-request': 'Hãy hoàn tất đăng nhập trong cửa sổ Google đang mở.',
    'auth/popup-blocked': 'Trình duyệt đang chặn cửa sổ Google. Hãy cho phép cửa sổ bật lên rồi thử lại.',
    'auth/unauthorized-domain': 'Tên miền này chưa được chủ trang cho phép đăng nhập Google.',
    'auth/operation-not-allowed': 'Chủ trang chưa bật đăng nhập Google. Vui lòng quay lại sau.',
    'auth/network-request-failed': 'Không kết nối được Google. Kiểm tra mạng rồi thử lại.',
    'auth/web-storage-unsupported': 'Trình duyệt không cho lưu phiên đăng nhập. Hãy mở trang bằng Chrome hoặc Safari.',
    'auth/account-exists-with-different-credential': 'Email này đã dùng phương thức đăng nhập khác. Vui lòng liên hệ chủ trang.'
  };
  return messages[error?.code] || (error?.status ? error.message : 'Chưa thể đăng nhập Google. Vui lòng thử lại bằng Chrome hoặc Safari.');
}
