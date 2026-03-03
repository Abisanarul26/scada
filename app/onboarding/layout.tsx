"use client";

import React from 'react';
import { ModeToggle } from '@/components/ui/mode-toggle';
import { Button } from '@/components/ui/button';
import { LogOut, Sun, Moon } from 'lucide-react';
import { useAppStore } from '@/stores/appStore';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
    const logout = useAppStore((state) => state.logout);
    const router = useRouter();
    const { theme, setTheme } = useTheme();

    const handleLogout = () => {
        logout();
        router.replace('/login');
    };

    const toggleTheme = () => {
        setTheme(theme === 'dark' ? 'light' : 'dark');
    };

    return (
        <div className="min-h-screen bg-background text-foreground flex flex-col">
            <header className="flex justify-end items-center gap-2 p-4 z-50">
                <Button variant="ghost" size="icon" onClick={toggleTheme} title="Toggle Theme">
                    <Sun className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
                    <Moon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
                    <span className="sr-only">Toggle theme</span>
                </Button>
                <Button variant="outline" size="icon" onClick={handleLogout} title="Logout">
                    <LogOut className="h-[1.2rem] w-[1.2rem]" />
                    <span className="sr-only">Logout</span>
                </Button>
            </header>
            <main className="flex-1 flex flex-col relative">
                {children}
            </main>
        </div>
    );
}
