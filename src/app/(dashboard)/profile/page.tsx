"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import {
    User02Icon,
    Briefcase01Icon,
    Book02Icon,
    Target02Icon,
    Camera01Icon,
    CheckmarkCircle01Icon,
    Loading03Icon,
} from "@hugeicons/core-free-icons";

const UserProfileIcon = (props: any) => <HugeiconsIcon icon={User02Icon} {...props} />;
const WorkIcon = (props: any) => <HugeiconsIcon icon={Briefcase01Icon} {...props} />;
const EducationIcon = (props: any) => <HugeiconsIcon icon={Book02Icon} {...props} />;
const GoalIcon = (props: any) => <HugeiconsIcon icon={Target02Icon} {...props} />;
const SnapshotIcon = (props: any) => <HugeiconsIcon icon={Camera01Icon} {...props} />;
const SaveIcon = (props: any) => <HugeiconsIcon icon={CheckmarkCircle01Icon} {...props} />;
const LoaderIcon = (props: any) => <HugeiconsIcon icon={Loading03Icon} {...props} />;
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";

export default function ProfilePage() {
    const [isSaving, setIsSaving] = useState(false);

    const [profile, setProfile] = useState({
        firstName: "Sarah",
        lastName: "Chen",
        email: "sarah.chen@example.com",
        title: "Senior Product Engineer",
        targetRole: "Staff Software Engineer",
        targetCompanies: "Stripe, Vercel, OpenAI",
        bio: "Full-stack engineer specializing in React and distributed systems. Looking to transition into a staff-level role focused on frontend architecture."
    });

    const router = useRouter();

    const handleSave = () => {
        setIsSaving(true);
        setTimeout(() => {
            setIsSaving(false);
            router.push("/interview");
        }, 1000);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setProfile(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    return (
        <div className="flex flex-col gap-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-4">
                        <UserProfileIcon className="size-8 text-primary" />
                        <h2 className="text-3xl font-bold tracking-tight">Profile & Context</h2>
                    </div>
                    <p className="text-muted-foreground">
                        Manage your personal details and provide context for the AI interviewer.
                    </p>
                </div>

                <Button type="button" disabled={isSaving} onClick={handleSave} className="shrink-0">
                    {isSaving
                        ? <LoaderIcon data-icon="inline-start" className="animate-spin" />
                        : <SaveIcon data-icon="inline-start" />}
                    Save Changes
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column: Avatar & Timeline */}
                <div className="flex flex-col gap-8">
                    {/* Avatar Card */}
                    <Card className="flex flex-col items-center text-center">
                        <CardContent className="pt-8">
                            <div className="relative group cursor-pointer inline-block">
                                <div className="size-28 rounded-full bg-muted border-4 border-background flex items-center justify-center overflow-hidden shadow-sm">
                                    <span className="text-4xl font-bold text-muted-foreground">
                                        {profile.firstName[0]}{profile.lastName[0]}
                                    </span>
                                </div>
                                <div className="absolute inset-0 bg-black/60 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                    <SnapshotIcon className="size-6 text-white" />
                                </div>
                            </div>
                            <div className="mt-4 flex flex-col gap-1">
                                <h3 className="text-xl font-bold">{profile.firstName} {profile.lastName}</h3>
                                <p className="text-sm text-muted-foreground">{profile.title}</p>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Timeline Widget */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-sm font-semibold">Experience Context</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="relative flex flex-col gap-6 before:absolute before:inset-y-0 before:left-[11px] before:w-px before:bg-border">
                                <div className="flex gap-4 items-start relative pl-8">
                                    <div className="absolute left-0 size-6 rounded-full bg-background border-2 border-primary flex items-center justify-center shrink-0">
                                        <WorkIcon className="size-3 text-primary" />
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <p className="text-sm font-semibold">{profile.title}</p>
                                        <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Current Company • 2023 - Present</p>
                                    </div>
                                </div>

                                <div className="flex gap-4 items-start relative pl-8">
                                    <div className="absolute left-0 size-6 rounded-full bg-background border-2 border-muted flex items-center justify-center shrink-0">
                                        <EducationIcon className="size-3 text-muted-foreground" />
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <p className="text-sm font-semibold">B.S. Computer Science</p>
                                        <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">University Name • 2016 - 2020</p>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Right Column: Edit Forms */}
                <div className="lg:col-span-2 flex flex-col gap-8">
                    {/* Personal Details Form */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg font-bold flex items-center gap-2">
                                <UserProfileIcon className="size-5 text-primary" /> Personal Details
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <FieldGroup>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <Field>
                                        <FieldLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">First Name</FieldLabel>
                                        <Input
                                            id="firstName"
                                            name="firstName"
                                            value={profile.firstName}
                                            onChange={handleChange}
                                        />
                                    </Field>
                                    <Field>
                                        <FieldLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Last Name</FieldLabel>
                                        <Input
                                            id="lastName"
                                            name="lastName"
                                            value={profile.lastName}
                                            onChange={handleChange}
                                        />
                                    </Field>
                                </div>

                                <Field>
                                    <FieldLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Email Address</FieldLabel>
                                    <Input
                                        id="email"
                                        name="email"
                                        type="email"
                                        value={profile.email}
                                        onChange={handleChange}
                                        disabled
                                        className="bg-muted"
                                    />
                                </Field>

                                <Field>
                                    <FieldLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Current Title</FieldLabel>
                                    <Input
                                        id="title"
                                        name="title"
                                        value={profile.title}
                                        onChange={handleChange}
                                    />
                                </Field>
                            </FieldGroup>
                        </CardContent>
                    </Card>

                    {/* AI Context / Career Goals */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg font-bold flex items-center gap-2">
                                <GoalIcon className="size-5 text-primary" /> Interview Intent & Goals
                            </CardTitle>
                            <CardDescription>
                                The AI Interviewer uses this context to dynamically tailor your questions and evaluate your responses against specific industry standards.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <FieldGroup>
                                <Field>
                                    <FieldLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Target Role</FieldLabel>
                                    <Input
                                        id="targetRole"
                                        name="targetRole"
                                        value={profile.targetRole}
                                        onChange={handleChange}
                                        placeholder="e.g. Senior Backend Engineer"
                                    />
                                </Field>

                                <Field>
                                    <FieldLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Target Companies / Industry</FieldLabel>
                                    <Input
                                        id="targetCompanies"
                                        name="targetCompanies"
                                        value={profile.targetCompanies}
                                        onChange={handleChange}
                                        placeholder="e.g. FAANG, FinTech startups"
                                    />
                                </Field>

                                <Field>
                                    <FieldLabel className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Professional Bio / Focus Area</FieldLabel>
                                    <Textarea
                                        id="bio"
                                        name="bio"
                                        value={profile.bio}
                                        onChange={handleChange}
                                        rows={4}
                                    />
                                </Field>
                            </FieldGroup>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
