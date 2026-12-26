import { NextResponse } from "next/server";
import {
    signSessionToken,
    COOKIE_NAME,
    COOKIE_MAX_AGE,
    type SessionUser,
} from "@/lib/auth";

/**
 * Endpoint POST /api/auth/login
 * Memverifikasi kredensial admin (env ADMIN_USERNAME / ADMIN_PASSWORD)
 * lalu membuat token sesi bertanda tangan HMAC-SHA256.
 *
 * Response: { status, message, data: { uid, username, role, region } } + cookie auth_token.
 */
export async function POST(req: Request) {
    try {
        const { username, password } = await req.json();

        if (!username || !password) {
            return NextResponse.json(
                { status: "fail", message: "Username dan kata sandi wajib diisi." },
                { status: 400 }
            );
        }

        let user: SessionUser | null = null;

        // Verifikasi kredensial admin pusat (env)
        const envUser = process.env.ADMIN_USERNAME || "admin";
        const envPass = process.env.ADMIN_PASSWORD || "password123";
        if (username === envUser && password === envPass) {
            user = { uid: "superadmin", username: envUser, role: "superadmin", region: null };
        }

        if (!user) {
            return NextResponse.json(
                { status: "fail", message: "Username atau kata sandi salah." },
                { status: 401 }
            );
        }

        const exp = Math.floor(Date.now() / 1000) + COOKIE_MAX_AGE;
        const token = await signSessionToken({ ...user, exp });

        const res = NextResponse.json({
            status: "success",
            message: "Login berhasil",
            data: user,
        });
        res.cookies.set(COOKIE_NAME, token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            maxAge: COOKIE_MAX_AGE,
            path: "/",
        });
        return res;
    } catch (error: any) {
        console.error("Gagal login:", error);
        return NextResponse.json(
            { status: "error", message: "Terjadi kesalahan pada server." },
            { status: 500 }
        );
    }
}
