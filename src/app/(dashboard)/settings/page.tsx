"use client";

import React, { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    Settings01Icon,
    Notification01Icon,
    SmartPhone01Icon,
    Moon02Icon,
    Sun01Icon,
    SecurityIcon,
    Delete02Icon,
    CheckmarkCircle01Icon,
    Loading03Icon,
} from "@hugeicons/core-free-icons";

const SettingsIcon = (props: any) => <HugeiconsIcon icon={Settings01Icon} {...props} />;
const BellIcon = (props: any) => <HugeiconsIcon icon={Notification01Icon} {...props} />;
const AppearanceIcon = (props: any) => <HugeiconsIcon icon={SmartPhone01Icon} {...props} />;
const MoonIcon = (props: any) => <HugeiconsIcon icon={Moon02Icon} {...props} />;
const SunIcon = (props: any) => <HugeiconsIcon icon={Sun01Icon} {...props} />;
const ShieldIcon = (props: any) => <HugeiconsIcon icon={SecurityIcon} {...props} />;
const TrashIcon = (props: any) => <HugeiconsIcon icon={Delete02Icon} {...props} />;
const SaveIcon = (props: any) => <HugeiconsIcon icon={CheckmarkCircle01Icon} {...props} />;
const LoaderIcon = (props: any) => <HugeiconsIcon icon={Loading03Icon} {...props} />;
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";

export default function SettingsPage() {
    const { theme, setTheme, systemTheme } = useTheme();
    const [mounted, setMounted] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    // Toggle States
    const [notifications, setNotifications] = useState({
        weeklyReports: true,
        interviewReminders: true,
        productUpdates: false
    });

    // Hydration fix for next-themes
    useEffect(() => {
        setMounted(true);
    }, []);

    const handleSave = () => {
        setIsSaving(true);
        // Simulate API call
        setTimeout(() => setIsSaving(false), 800);
    };

    const handleNotificationToggle = (key: keyof typeof notifications) => {
        setNotifications(prev => ({ ...prev, [key]: !prev[key] }));
    };

    if (!mounted) return null; // Avoid hydration mismatch on initial theme render

    return (
        <div className="flex flex-col gap-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-3">
                        <SettingsIcon className="h-8 w-8 text-primary" />
                        <h2 className="text-3xl font-bold tracking-tight">App Settings</h2>
                    </div>
                    <p className="text-muted-foreground">
                        Manage your preferences, appearance, and account security.
                    </p>
                </div>

                <Button
                    onClick={handleSave}
                    disabled={isSaving}
                    className="shrink-0"
                >
                    {isSaving ? <LoaderIcon className="h-4 w-4 animate-spin mr-2" /> : <SaveIcon className="h-4 w-4 mr-2" />}
                    Save Changes
                </Button>
            </div>

            <div className="flex flex-col gap-8">
                {/* Theme & Appearance */}
                <Card className="flex flex-col md:flex-row gap-0 overflow-hidden">
                    <CardHeader className="md:w-1/3 shrink-0">
                        <CardTitle className="text-lg font-semibold flex items-center gap-2">
                            <AppearanceIcon className="h-5 w-5 text-primary" /> Appearance
                        </CardTitle>
                        <CardDescription className="mt-2">
                            Customize how RefynLabs looks on your device. Choose between Light, Dark, or let your system decide.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1 p-6 md:p-8">
                        {/* Light Mode Toggle */}
                        <button
                            onClick={() => setTheme('light')}
                            className={`flex flex-col items-center justify-center gap-3 p-6 rounded-lg border-2 transition-all ${theme === 'light' ? 'border-primary bg-primary/5' : 'border-input bg-background hover:bg-accent'
                                }`}
                        >
                            <div className={`p-3 rounded-full ${theme === 'light' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                                <SunIcon className="h-6 w-6" />
                            </div>
                            <span className={`text-sm font-semibold ${theme === 'light' ? 'text-primary' : 'text-foreground'}`}>Light Mode</span>
                        </button>

                        {/* Dark Mode Toggle */}
                        <button
                            onClick={() => setTheme('dark')}
                            className={`flex flex-col items-center justify-center gap-3 p-6 rounded-lg border-2 transition-all ${theme === 'dark' ? 'border-primary bg-primary/5' : 'border-input bg-background hover:bg-accent'
                                }`}
                        >
                            <div className={`p-3 rounded-full ${theme === 'dark' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                                <MoonIcon className="h-6 w-6" />
                            </div>
                            <span className={`text-sm font-semibold ${theme === 'dark' ? 'text-primary' : 'text-foreground'}`}>Dark Mode</span>
                        </button>

                        {/* System Preference Toggle */}
                        <button
                            onClick={() => setTheme('system')}
                            className={`flex flex-col items-center justify-center gap-3 p-6 rounded-lg border-2 transition-all ${theme === 'system' ? 'border-primary bg-primary/5' : 'border-input bg-background hover:bg-accent'
                                }`}
                        >
                            <div className={`p-3 rounded-full ${theme === 'system' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                                <AppearanceIcon className="h-6 w-6" />
                            </div>
                            <span className={`text-sm font-semibold ${theme === 'system' ? 'text-primary' : 'text-foreground'}`}>System Auto</span>
                            <span className="text-xs text-muted-foreground -mt-1">
                                Currently: {systemTheme}
                            </span>
                        </button>
                    </CardContent>
                </Card>

                {/* Notification Preferences */}
                <Card className="flex flex-col md:flex-row gap-0 overflow-hidden">
                    <CardHeader className="md:w-1/3 shrink-0">
                        <CardTitle className="text-lg font-semibold flex items-center gap-2">
                            <BellIcon className="h-5 w-5 text-primary" /> Notifications
                        </CardTitle>
                        <CardDescription className="mt-2">
                            Control which emails and alerts you receive from us. We promise to keep it quiet.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="flex flex-col gap-4 flex-1 p-6 md:p-8">
                        {/* Weekly Reports Toggle */}
                        <div className="flex items-center justify-between p-4 rounded-lg border bg-card">
                            <div className="flex flex-col gap-1">
                                <span className="text-sm font-semibold">Weekly Score Reports</span>
                                <span className="text-xs text-muted-foreground">Receive a summary of your Readiness Index trend every Monday.</span>
                            </div>
                            <Switch
                                checked={notifications.weeklyReports}
                                onCheckedChange={() => handleNotificationToggle('weeklyReports')}
                            />
                        </div>

                        {/* Interview Reminders Toggle */}
                        <div className="flex items-center justify-between p-4 rounded-lg border bg-card">
                            <div className="flex flex-col gap-1">
                                <span className="text-sm font-semibold">Interview Reminders</span>
                                <span className="text-xs text-muted-foreground">Get notified 24 hours before a scheduled human coach session.</span>
                            </div>
                            <Switch
                                checked={notifications.interviewReminders}
                                onCheckedChange={() => handleNotificationToggle('interviewReminders')}
                            />
                        </div>

                        {/* Product Updates Toggle */}
                        <div className="flex items-center justify-between p-4 rounded-lg border bg-card">
                            <div className="flex flex-col gap-1">
                                <span className="text-sm font-semibold">Product Updates</span>
                                <span className="text-xs text-muted-foreground">Occasional announcements about new features and models.</span>
                            </div>
                            <Switch
                                checked={notifications.productUpdates}
                                onCheckedChange={() => handleNotificationToggle('productUpdates')}
                            />
                        </div>
                    </CardContent>
                </Card>

                {/* General Security & API */}
                <Card className="flex flex-col md:flex-row gap-0 overflow-hidden">
                    <CardHeader className="md:w-1/3 shrink-0">
                        <CardTitle className="text-lg font-semibold flex items-center gap-2">
                            <ShieldIcon className="h-5 w-5 text-primary" /> Security & Platform
                        </CardTitle>
                        <CardDescription className="mt-2">
                            Manage API keys and connected third-party accounts.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="flex flex-col gap-6 flex-1 p-6 md:p-8">
                        <div className="flex flex-col gap-3">
                            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Change Password</label>
                            <Button variant="outline" className="w-fit">Send Reset Link</Button>
                        </div>

                        <div className="flex flex-col gap-3">
                            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Connected Accounts</label>
                            <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/50">
                                <div className="flex items-center gap-3">
                                    <div className="h-8 w-8 rounded bg-background border flex items-center justify-center text-sm font-bold">
                                        G
                                    </div>
                                    <span className="text-sm font-semibold">Google Integration</span>
                                </div>
                                <Button variant="secondary" size="sm">Disconnect</Button>
                            </div>
                            <div className="flex items-center justify-between p-4 rounded-lg border bg-muted/50">
                                <div className="flex items-center gap-3">
                                    <div className="h-8 w-8 rounded bg-[#0077b5] flex items-center justify-center text-white text-xs font-bold">
                                        in
                                    </div>
                                    <span className="text-sm font-semibold">LinkedIn Profile Sync</span>
                                </div>
                                <Button variant="secondary" size="sm">Connected</Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Danger Zone */}
                <Card className="border-destructive/50 bg-destructive/5">
                    <CardHeader>
                        <CardTitle className="text-lg font-bold text-destructive flex items-center gap-2">
                            <TrashIcon className="h-5 w-5" /> Danger Zone
                        </CardTitle>
                        <CardDescription className="text-destructive/80">
                            Permanently delete your account and wipe all mock interview data. This action is irreversible.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="flex justify-end">
                        <Button variant="destructive">
                            Delete Account
                        </Button>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
