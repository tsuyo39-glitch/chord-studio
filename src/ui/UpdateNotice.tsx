import { useRegisterSW } from 'virtual:pwa-register/react';

export function UpdateNotice() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;

  return (
    <div className="update" role="status">
      <span>新しい版があります</span>
      <button className="ghost" onClick={() => void updateServiceWorker(true)}>
        更新する
      </button>
      <button className="ghost" onClick={() => setNeedRefresh(false)}>
        あとで
      </button>
    </div>
  );
}
