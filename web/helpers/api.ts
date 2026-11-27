// API messages stay English; the visitor sees Indonesian. Unknown messages are shown as they are.
const translations: Record<string, string> = {
  "Email is required": "Email wajib diisi.",
  "Password is required": "Password wajib diisi.",
  "Invalid email/password": "Email atau password salah.",
  "Message is required": "Pesan wajib diisi.",
  "Message must be at most 500 characters": "Pesan maksimal 500 karakter.",
  "Not found": "Tidak ditemukan.",
  "Internal server error": "Terjadi kesalahan di server.",
};

export type ApiError = { status: number; message: string };

export async function api(path: string, method = "GET", body?: object) {
  const token = localStorage.getItem("access_token");
  let res: Response;
  try {
    res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw { status: 0, message: "Tidak bisa terhubung ke server." };
  }

  const data = await res.json().catch(() => ({}));

  // The one place for an expired session: clear it and go back to login
  if (res.status === 401 && token) {
    localStorage.clear();
    window.location.replace("/login");
  }
  if (!res.ok) {
    throw { status: res.status, message: translations[data.message] || data.message };
  }
  return data;
}

export function saveSession(data: { access_token: string; email: string }) {
  localStorage.setItem("access_token", data.access_token);
  localStorage.setItem("email", data.email);
}
