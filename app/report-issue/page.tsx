'use client';

import { AppSidebar } from "@/components/app-sidebar";
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Separator } from "@/components/ui/separator";
import {
    SidebarInset,
    SidebarProvider,
    SidebarTrigger,
} from "@/components/ui/sidebar";

import { usePathname } from "next/navigation";
import { PLANT_LOCATION, APP_NAME } from "@/config/constants";
import ReportIssuePage from "./report";

const getActiveSectionFromPath = (pathname: string | null): string => {
    if (!pathname) return "Dashboard";
    const segments = pathname.split('/').filter(Boolean);
    if (segments.length > 0) {
        const sectionName = segments[0].replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        const pathMap: { [key: string]: string } = {
            "control": "Control Panel",
            "dashboard": "Dashboard",
            "simpledash": "Dashboard",
            "circuit": "Another Section",
            "help": "Help",
            "report-issue": "Support",
        };
        return pathMap[segments[0].toLowerCase()] || sectionName || "Dashboard";
    }
    return "Dashboard";
};

export default function ReportIssueLayout() {
    const pathname = usePathname();
    const currentPageTitle = 'Report an Issue';
    const activeSection = getActiveSectionFromPath(pathname);

    return (
        <SidebarProvider>
            <AppSidebar />
            <SidebarInset>
                <header className="flex h-16 shrink-0 items-center gap-2 border-b dark:border-slate-800 bg-background/80 dark:bg-slate-900/80 backdrop-blur-sm sticky top-0 z-30">
                    <div className="flex items-center gap-2 px-4">
                        <SidebarTrigger className="-ml-1 text-muted-foreground hover:text-foreground" />
                        <Separator
                            orientation="vertical"
                            className="mr-2 data-[orientation=vertical]:h-5 bg-border"
                        />
                        <Breadcrumb>
                            <BreadcrumbList>
                                <BreadcrumbItem className="hidden md:block">
                                    <BreadcrumbLink href="/" className="text-muted-foreground hover:text-foreground">
                                        {PLANT_LOCATION || APP_NAME}
                                    </BreadcrumbLink>
                                </BreadcrumbItem>
                                <BreadcrumbSeparator className="hidden md:block text-muted-foreground" />
                                <BreadcrumbItem>
                                    <BreadcrumbPage className="font-medium text-foreground">{currentPageTitle}</BreadcrumbPage>
                                </BreadcrumbItem>
                            </BreadcrumbList>
                        </Breadcrumb>
                    </div>
                </header>
                <main className="flex flex-1 flex-col gap-4 px-4 pt-0 bg-slate-50 dark:bg-slate-950">
                    <ReportIssuePage />
                </main>
            </SidebarInset>
        </SidebarProvider>
    )
}
