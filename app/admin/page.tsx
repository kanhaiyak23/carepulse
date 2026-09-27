import Link from "next/link";
import React from "react";
import Image from "next/image";
import StatCard from "@/components/StatCard";
import { getRecentAppointmentList } from "@/lib/actions/appointment.actions";
import {DataTable} from "@/components/table/DataTable";
import {columns} from "@/components/table/columns";
import { redirect } from "next/navigation";
import { logoutAdmin } from "@/lib/actions/admin.actions";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const Admin = async() => {
    const appointments = await getRecentAppointmentList()
   
  return (
    <div className="mx-auto flex max-w-7xl flex-col space-y-14">
      <header className="admin-header">
        <Link href="/" className="cursor-pointer">
          <Image
            src="/assets/icons/logo-full.svg"
            alt="patient"
            height={32}
            width={162}
            className="h-8 w-fit "
          />
        </Link>
        <div className="flex items-center gap-6">
          <p className="text-16-semibold">Admin Dashboard</p>
          <form
            action={async () => {
              "use server";
              await logoutAdmin();
              redirect("/");
            }}
          >
            <button type="submit" className="text-14-regular text-dark-600 hover:text-green-500">
              Log out
            </button>
          </form>
        </div>
      </header>
      <main className="admin-main">
        <section className="w-full space-y-4">
            <h1 className="header">Welcome 👋</h1>
            <p className="text-dark-700">Start the day with managing new appointment</p>

        </section>
        <section className="admin-stat">
            <StatCard type="appointments" count={appointments.scheduledCount} label="Scheduled appointment" icon="/assets/icons/appointments.svg" />
            <StatCard type="pending" count={appointments.pendingCount} label="Pending appointment" icon="/assets/icons/pending.svg" />
            <StatCard type="cancelled" count={appointments.cancelledCount} label="Cancelled appointment" icon="/assets/icons/cancelled.svg" />
        </section>
        <DataTable columns={columns}    data = {appointments.documents}/>

      </main>
    </div>
  );
};

export default Admin;
