
export type Priority = 'low' | 'medium' | 'high';

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  priority: Priority;
  category: string;
  dueDate: string;
}

export interface Habit {
  id: string;
  name: string;
  streak: number;
  lastCompleted: string | null;
  history: Record<string, boolean>;
  color: string;
}

export interface UserState {
  tasks: Task[];
  habits: Habit[];
  userName: string;
  xp: number;
  level: number;
}

export enum AppTab {
  DASHBOARD = 'dashboard',
  HABITS = 'habits',
  TASKS = 'tasks',
  AI = 'ai',
  SETTINGS = 'settings',
  VOICE = 'voice'
}
