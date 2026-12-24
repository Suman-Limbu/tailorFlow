import React, { useState, useEffect } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";

import {
  ChevronDown,
  LogOut,
  Menu,
  Scissors,
  LayoutDashboard,
  ClipboardList,
  Users,
  UserCog,
  CreditCard,
  Bell,
  Package,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import type { UserRole } from "@/types/auth";
import { NotificationBell } from "@/components/common/NotificationBell";
import { cn } from "@/utils/cn";

interface NavItem {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}

const navItemsByRole: Record<UserRole, NavItem[]> = {
  admin: [
    { name: "Dashboard", href: "/admin", icon: LayoutDashboard, end: true },
    { name: "Orders", href: "/admin/orders", icon: ClipboardList },
    { name: "Customers", href: "/admin/customers", icon: Users },
    { name: "Staff Accounts", href: "/admin/staff", icon: UserCog },
    { name: "Payments", href: "/admin/payments", icon: CreditCard },
  ],
  tailor: [
    { name: "Dashboard", href: "/tailor", icon: LayoutDashboard, end: true },
    { name: "Assigned Orders", href: "/tailor/orders", icon: Scissors },
    { name: "Customer Lookup", href: "/tailor/customers", icon: Users },
  ],
  customer: [
    { name: "Dashboard", href: "/customer", icon: LayoutDashboard, end: true },
    { name: "My Orders", href: "/customer/orders", icon: Package },
    { name: "Notifications", href: "/customer/notifications", icon: Bell },
  ],
};

// const roleBadgeVariants: Record<UserRole, "info" | "warning" | "neutral"> = {
//   admin: "info",
//   tailor: "warning",
//   customer: "neutral",
// };

export const DashboardLayout: React.FC = () => {
  const [profileOpen, setProfileOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close mobile drawer on Escape key press and lock background scrolling
  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [mobileOpen]);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const role = user?.role || "customer";
  const navItems = navItemsByRole[role] || [];


  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 z-30 border-r border-border bg-sidebar text-sidebar-foreground">
        {/* Brand Header */}
        <div className="flex h-16 shrink-0 items-center gap-1 px-6 border-b border-sidebar-border">
          <div className="flex h-10 w-10 items-center justify-center rounded-sm  text-sidebar-primary shadow-xs">
            <Scissors className="h-5 w-5 -rotate-45" />
          </div>

          <div>
            <span className="text-base font-bold tracking-tight text-sidebar-foreground block leading-tight">
              TailorFlow
            </span>
            <span className="text-[11px] text-sidebar-foreground/60 capitalize block leading-none mt-0.5">
              {role} Workspace
            </span>
          </div>
        </div>

        {/* Navigation List */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-2 ">
          {navItems.map((item) => (
            <NavLink
              key={item.href}
              to={item.href}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "group flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-accent text-primary font-semibold"
                    : "text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <item.icon
                    className={cn(
                      "h-5 w-5 shrink-0 transition-colors",
                      isActive
                        ? "text-primary"
                        : "text-sidebar-foreground/60 group-hover:text-sidebar-foreground",
                    )}
                  />
                  <span>{item.name}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* Mobile Off-Canvas Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          {/* Backdrop */}
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-foreground/50 backdrop-blur-xs transition-opacity"
            aria-hidden="true"
          />

          {/* Drawer Panel */}
          <div className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-card text-card-foreground shadow-xl animate-in slide-in-from-left duration-200">
            {/* Drawer Header */}
            <div className="flex h-16 items-center justify-between px-5 border-b border-border">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-primary text-primary-foreground shadow-xs">
                  <Scissors className="h-4 w-4 -rotate-45" />
                </div>
                <span className="text-base font-bold text-foreground">
                  TailorFlow
                </span>
              </div>

              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-sm p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Navigation Links */}
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.href}
                  to={item.href}
                  end={item.end}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "group flex items-center gap-3 px-3 py-2.5 rounded-sm text-sm font-medium transition-colors",
                      isActive
                        ? "bg-secondary text-secondary-foreground font-semibold"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        className={cn(
                          "h-5 w-5 shrink-0 transition-colors",
                          isActive
                            ? "text-primary"
                            : "text-muted-foreground group-hover:text-foreground",
                        )}
                      />
                      <span>{item.name}</span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>

            {/* Drawer Footer with Logout */}
            <div className="p-4 border-t border-border bg-muted/40 space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground text-xs font-bold">
                  {user?.full_name
                    ? user.full_name.charAt(0).toUpperCase()
                    : "U"}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-foreground truncate">
                    {user?.full_name}
                  </p>
                  <p className="text-[11px] text-muted-foreground capitalize">
                    {role}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-sm border border-border bg-card px-3 py-2 text-xs font-medium text-destructive shadow-2xs hover:bg-destructive/10 hover:border-destructive/30 cursor-pointer transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex flex-col flex-1 md:pl-64 min-w-0 min-h-screen bg-gray-200/40">
        {/* Header Bar */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-border bg-card/95 backdrop-blur-xs px-4 sm:px-6">
          {/* Left: Hamburger menu toggle on mobile */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="md:hidden flex h-10 w-10 items-center justify-center rounded-sm border border-border text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
              aria-label="Open mobile navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-3">
            <NotificationBell />

            {/* Vertical Divider */}
            <div className="h-6 w-px bg-border" aria-hidden="true" />

            {/* Profile Dropdown */}
            <div className="relative">
              {/* Profile Toggle */}
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-md p-1.5 hover:bg-muted transition-colors cursor-pointer"
                aria-label="Toggle profile menu"
                aria-expanded={profileOpen}
              >
                {/* Profile Image or Initial */}
               
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-semibold">
                    {user?.full_name?.charAt(0).toUpperCase() || "U"}
                  </div>
              

                {/* Name and Role */}
                <div className="hidden sm:flex flex-col text-left">
                  <span className="text-xs font-semibold text-foreground leading-tight">
                    {user?.full_name}
                  </span>
                  <span className="text-[11px] text-muted-foreground capitalize mt-0.5">
                    {role}
                  </span>
                </div>

                {/* Dropdown Arrow */}
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground transition-transform ${
                    profileOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* Dropdown Content */}
              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-44 rounded-md border border-border bg-card shadow-lg p-1 z-50">
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      handleLogout();
                    }}
                    className="flex w-full items-center gap-2 rounded-sm px-3 py-2 text-sm text-destructive hover:bg-muted transition-colors cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        {/* Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
