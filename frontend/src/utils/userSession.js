export function computeUserId(email) {
  const value = String(email || "demo@food.ai").trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return (hash % 100000) + 1;
}

export function getCurrentUser() {
  try {
    const raw = localStorage.getItem("fa_user") || sessionStorage.getItem("fa_user") || "{}";
    const user = JSON.parse(raw);
    if (!user || typeof user !== "object") return {};
    return user;
  } catch {
    return {};
  }
}

export function saveCurrentUser(user) {
  localStorage.setItem("fa_user", JSON.stringify(user));
}

export function getCurrentUserId() {
  const user = getCurrentUser();
  if (Number.isInteger(user.id) && user.id > 0) return user.id;
  const id = computeUserId(user.email || "demo@food.ai");
  saveCurrentUser({ ...user, id });
  return id;
}
