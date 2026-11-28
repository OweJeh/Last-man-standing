import React from "react";
import { requireAdmin } from "@/lib/auth";
import { emailToPhone } from "@/lib/validations";
import { AdminSidebar } from "@/components/admin/admin-sidebar";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const admin = await requireAdmin();

  // Show phone number for phone-auth admins, real email for email-auth admins
  const displayIdentifier = admin.email?.endsWith("@lms.com")
    ? emailToPhone(admin.email)
    : (admin.email ?? "");

  return (
    <div className="min-h-screen md:h-screen bg-[#080808] text-white flex flex-col md:flex-row md:overflow-hidden">
      <AdminSidebar adminName={admin.full_name} adminEmail={displayIdentifier} />
      <main className="flex-1 min-w-0 w-full md:overflow-y-auto p-4 sm:p-6 lg:p-8 xl:p-10">
        {children}
      </main>
    </div>
  );
}
