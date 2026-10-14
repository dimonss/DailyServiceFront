import { apiClient, baseURL, getTokens } from './client';
import type { DailyTask } from './dailies';

export interface GroupMember {
  id: string;
  groupId: string;
  userProfileId?: string | null;
  telegramUsername: string;
  telegramId?: string | null;
  displayName: string;
  role: 'admin' | 'member' | 'export_only';
  includeInDailies: boolean;
  canExportXlsx: boolean;
  isActive: boolean;
  createdAt: string;
  todayStatus?: 'submitted' | 'partial' | 'missing' | 'exempt';
  todayTask?: DailyTask | null;
}

export interface GroupStats {
  totalMembers: number;
  requiredCount: number;
  submittedCount: number;
  partialCount: number;
  missingCount: number;
}

export interface DailyGroup {
  id: string;
  adminUserId: string;
  chatId?: string | null;
  threadId?: string | null;
  name: string;
  timezone: string;
  privateRemindTime: string;
  isPrivateRemindEnabled: boolean;
  publicRemindTime: string;
  isPublicRemindEnabled: boolean;
  groupReportTime: string;
  isGroupReportEnabled: boolean;
  nextDayRolloverHour: number;
  workDays: string;
  isActive: boolean;
  initCode?: string | null;
  createdAt: string;
  updatedAt: string;
  reportDate: string;
  isoDate: string;
  isCutoffPassed: boolean;
  members: GroupMember[];
  stats: GroupStats;
}

export interface MemberGroupItem {
  group: DailyGroup;
  membership: GroupMember;
  isAdmin: boolean;
  reportDate: string;
  isoDate: string;
  isCutoffPassed: boolean;
  myTodayTask: DailyTask | null;
  membersCount: number;
}

export interface GroupsOverviewResponse {
  adminGroup: DailyGroup | null;
  memberGroups: MemberGroupItem[];
  canCreateAdminGroup: boolean;
  botUsername: string;
}

export const getGroupsOverview = async (): Promise<GroupsOverviewResponse> => {
  const res = await apiClient.get('/groups');
  return res.data;
};

export const createAdminGroup = async (data: Partial<DailyGroup> & { name: string; includeAdminInDailies?: boolean }): Promise<DailyGroup> => {
  const res = await apiClient.post('/groups', data);
  return res.data;
};

export const getGroupDetails = async (groupId: string): Promise<DailyGroup & { isAdmin: boolean; myMembership: GroupMember | null }> => {
  const res = await apiClient.get(`/groups/${groupId}`);
  return res.data;
};

export const updateGroup = async (groupId: string, data: Partial<DailyGroup>): Promise<DailyGroup> => {
  const res = await apiClient.patch(`/groups/${groupId}`, data);
  return res.data;
};

export const regenerateInitCode = async (groupId: string): Promise<{ initCode: string; botUsername: string }> => {
  const res = await apiClient.post(`/groups/${groupId}/regenerate-init-code`);
  return res.data;
};

export const deleteGroup = async (groupId: string): Promise<void> => {
  await apiClient.delete(`/groups/${groupId}`);
};

export const addGroupMember = async (
  groupId: string,
  data: {
    telegramUsername: string;
    displayName: string;
    role: 'admin' | 'member' | 'export_only';
    includeInDailies: boolean;
    canExportXlsx: boolean;
  }
): Promise<GroupMember> => {
  const res = await apiClient.post(`/groups/${groupId}/members`, data);
  return res.data;
};

export const bulkImportGroupMembers = async (
  groupId: string,
  data: {
    availableUsers: string;
    availableUsersNames?: string;
    exportXlsxUsers?: string;
  }
): Promise<{ addedCount: number; added: GroupMember[] }> => {
  const res = await apiClient.post(`/groups/${groupId}/members/bulk`, data);
  return res.data;
};

export const updateGroupMember = async (
  groupId: string,
  memberId: string,
  data: Partial<GroupMember>
): Promise<GroupMember> => {
  const res = await apiClient.patch(`/groups/${groupId}/members/${memberId}`, data);
  return res.data;
};

export const removeGroupMember = async (groupId: string, memberId: string): Promise<void> => {
  await apiClient.delete(`/groups/${groupId}/members/${memberId}`);
};

export const triggerGroupReport = async (groupId: string): Promise<{ sent: boolean; message: string }> => {
  const res = await apiClient.post(`/groups/${groupId}/trigger-report`);
  return res.data;
};

export const triggerPublicRemind = async (groupId: string): Promise<{ sent: boolean; missingUsers: string[] }> => {
  const res = await apiClient.post(`/groups/${groupId}/trigger-public-remind`);
  return res.data;
};

export const triggerPrivateRemind = async (groupId: string): Promise<{ sentCount: number; missingUsers: string[] }> => {
  const res = await apiClient.post(`/groups/${groupId}/trigger-private-remind`);
  return res.data;
};

export const downloadGroupXlsx = async (groupId: string, period: 'all' | 'month' | 'week' = 'all') => {
  const res = await apiClient.get(`/groups/${groupId}/export-xlsx`, {
    params: { period },
    responseType: 'blob',
  });

  const contentDisp = res.headers['content-disposition'] || '';
  let filename = `team_tasks_${period}.xlsx`;
  const match = contentDisp.match(/filename="?([^"]+)"?/);
  if (match && match[1]) {
    filename = decodeURIComponent(match[1]);
  }

  const url = window.URL.createObjectURL(new Blob([res.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export const getGroupXlsxDirectUrl = (groupId: string, period: 'all' | 'month' | 'week' = 'all') => {
  const { accessToken } = getTokens();
  return `${baseURL}/groups/${groupId}/export-xlsx?period=${period}&token=${encodeURIComponent(accessToken || '')}`;
};
