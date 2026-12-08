export interface CreateTaskInput {
  roomId: string;
  title: string;
  link?: string;
  userId: string;
}

export interface BatchTaskItem {
  title: string;
  link?: string;
}

export interface CreateTasksBatchInput {
  roomId: string;
  tasks: BatchTaskItem[];
  userId: string;
}
