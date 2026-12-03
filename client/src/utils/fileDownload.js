/**
 * Securely download protected files via Bearer token (never exposing JWTs in URLs).
 */
export const downloadAuthenticatedFile = async (url, fallbackFileName = 'document', explicitToken = null) => {
  const token =
    explicitToken ||
    localStorage.getItem('campus360_token') ||
    localStorage.getItem('token');

  const response = await fetch(url, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    let message = `Download failed (HTTP ${response.status}).`;
    try {
      const json = await response.json();
      if (json?.message) message = json.message;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(message);
  }

  let fileName = fallbackFileName;
  const disposition = response.headers.get('content-disposition');
  if (disposition) {
    const match = disposition.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
    if (match?.[1]) {
      fileName = decodeURIComponent(match[1]);
    }
  }

  const blob = await response.blob();
  const objectUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(objectUrl);
};
