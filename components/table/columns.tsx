"use client";

import { ColumnDef } from "@tanstack/react-table";
import { MoreHorizontal } from "lucide-react";
import StatusBadge from "../StatusBadge";

import { formatDateTime } from "@/lib/utils";
import Image from "next/image";

import { Doctors } from "@/constants";
import AppointmentModal from "../AppointmentModal";
import { Appointment } from "@/types/appwrite.types";
// This type is used to define the shape of our data.
// You can use a Zod schema here if you want.


export const columns: ColumnDef<Appointment>[] = [
  {
    header: "ID",
    cell: ({ row }) => <p className="text-14-medium">{row.index + 1}</p>,
  },
  {
    accessorKey: "patient",
    header: "Patient",
    cell: ({ row }) => (
      <p className="text-14-medium">{row.original.patient?.name||'unknow'}</p>
    ),
  },

  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <div className="min-w-[115px]">
        <StatusBadge status={row.original.status} />
      </div>
    ),
  },
  {
    accessorKey: "schedule",
    header: "Appointment",
    cell: ({ row }) => (
      <p className="text-14-regular min-w-[100px]">
        {formatDateTime(row.original.schedule).dateTime}
      </p>
    ),
  },
  {
    accessorKey: "primaryPhysician",
    header: () => "Doctor",
    cell: ({ row }) => {
      const doctor = Doctors.find(
        (doc) => doc.name === row.original.primaryPhysician
      );
      return (
        <div className="flex items-center gap-3">
          {doctor && <Image
            src={doctor.image}
            alt={doctor.name}
            width={100}
            height={100}
            className="size-8"
          />}
          <p className="whitespace-nowrap">Dr. {doctor?.name ?? row.original.primaryPhysician}</p>
        </div>
      );
    },
  },
  {
    id: "actions",
    header: () => {
      return <div className="pl-4">Actions</div>;
    },
    cell: ({ row: { original: data } }) => {
      //in place of using orginal we can name as data

      return (
        <div className="flex gap-1">
          <AppointmentModal
            type="schedule"
            patientId={data.patient?.$id||'na'}
            userId={data.userId}
            appointment={data}
           
          />
          <AppointmentModal
            type="cancel"
            patientId={data.patient?.$id||'na'}
            userId={data.userId}
            appointment={data}
           
          />
        </div>
      );
    },
  },
];
