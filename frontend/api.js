const request = async (path, options = {}) => {
  const response = await fetch(`/api${path}`, { headers: { "Content-Type": "application/json" }, ...options });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
};
export const api = {
  health: () => request("/health"),
  latest: () => request("/sensors/latest"),
  history: () => request("/sensors/history"),
  events: () => request("/events"),
  demo: () => request("/demo/sample", { method: "POST", body: "{}" }),
  clearDemo: () => request("/demo/clear", { method: "POST", body: "{}" })
};
