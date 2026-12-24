import "server-only";
import { cookies } from "next/headers";

// 저장한 뒤 다음 화면 아래에 한 번 띄울 글 (app/saved-toast.tsx가 읽고 바로 지운다). 둘째 줄은 작은 글씨
export async function setToast(line: string, second?: string | null) {
  (await cookies()).set("toast", second ? `${line}\n${second}` : line, {
    path: "/",
    maxAge: 60,
    sameSite: "lax",
  });
}
