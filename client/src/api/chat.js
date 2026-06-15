export async function sendMessage(message, sessionId) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sessionId }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }

  return data;
}

export async function clearSession(sessionId) {
  if (!sessionId) return;
  await fetch(`/api/chat/${sessionId}`, { method: 'DELETE' });
}
