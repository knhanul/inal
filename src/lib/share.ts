/** 이야기 공유: 휴대폰 공유 시트(카카오톡 등)를 열고, 없으면 글을 복사한다. */
export async function shareText(payload: { title: string; text: string; url?: string }): Promise<'shared' | 'copied' | 'failed'> {
  const url = payload.url || (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : '');
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title: payload.title, text: payload.text, url });
      return 'shared';
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'failed';
  }
  try {
    await navigator.clipboard.writeText(`${payload.title}\n${payload.text}\n${url}`);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export function storyShareUrl(stationId: string): string {
  if (typeof window === 'undefined') return '';
  const u = new URL(window.location.origin + window.location.pathname);
  u.searchParams.set('tab', 'story');
  u.searchParams.set('stn', stationId);
  return u.toString();
}
