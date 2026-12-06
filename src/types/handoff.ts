export type RepairJob = {
  id: string;
  shop_id: string;
  job_number: string;
  device_label: string;
  status: "IN_REPAIR" | "AWAITING_PARTS" | "READY_FOR_PICKUP" | "CLOSED";
  version: number;
  created_at: Date;
  updated_at: Date;
};

export type HandoffNote = {
  id: string;
  job_id: string;
  author_id: string;
  author_email?: string;
  client_note_id: string;
  body: string;
  authored_at: Date;
  created_at: Date;
};

export type HandoffTask = {
  id: string;
  job_id: string;
  job_number?: string;
  device_label?: string;
  source_note_id: string | null;
  assignee_id: string | null;
  assignee_email?: string | null;
  title: string;
  timing: string | null;
  timing_kind: "UNSPECIFIED" | "NOT_BEFORE" | "NOT_AFTER" | "CONDITION";
  status: "OPEN" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  version: number;
  created_by: string;
  created_at: Date;
  updated_at: Date;
};
