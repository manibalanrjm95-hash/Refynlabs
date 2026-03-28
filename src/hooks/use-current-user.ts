"use client";

import { useState, useEffect } from "react";

export interface CurrentUser {
    uid: string;
    name: string;
    email: string;
    avatar: string;
}

export function useCurrentUser() {
    const [user, setUser] = useState<CurrentUser | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch("/api/auth/me")
            .then((res) => (res.ok ? res.json() : null))
            .then((data) => {
                if (data && !data.error) setUser(data);
            })
            .catch(() => {})
            .finally(() => setLoading(false));
    }, []);

    return { user, loading };
}
