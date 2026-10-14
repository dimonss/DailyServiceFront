import { apiClient } from './client';

export interface DailyTask {
  id: string;
  groupId: string;
  memberId: string;
  userProfileId?: string | null;
  telegramUsername: string;
  yesterday: string;
  today?: string | null;
  reportDate: string;
  isoDate: string;
  createdAt: string;
  updatedAt: string;
  groupName?: string;
  displayName?: string;
  memberRole?: string;
  isToday?: boolean;
  canEdit?: boolean;
}

export const getMyDailies = async (params?: {
  groupId?: string;
  period?: string;
  search?: string;
}): Promise<DailyTask[]> => {
  const res = await apiClient.get('/dailies/my', { params });
  return res.data;
};

export const getGroupDailies = async (
  groupId: string,
  params?: {
    period?: string;
    memberId?: string;
    reportDate?: string;
    search?: string;
  }
): Promise<DailyTask[]> => {
  const res = await apiClient.get(`/dailies/group/${groupId}`, { params });
  return res.data;
};

export const upsertTodayDaily = async (data: {
  groupId: string;
  yesterday: string;
  today?: string | null;
}): Promise<DailyTask> => {
  const res = await apiClient.post('/dailies', data);
  return res.data;
};

export const updateDaily = async (
  id: string,
  data: { yesterday?: string; today?: string | null }
): Promise<DailyTask> => {
  const res = await apiClient.patch(`/dailies/${id}`, data);
  return res.data;
};

export const deleteDaily = async (id: string): Promise<void> => {
  await apiClient.delete(`/dailies/${id}`);
};

export const setActiveGroupForBot = async (groupId: string): Promise<void> => {
  await apiClient.post('/dailies/active-group', { groupId });
};
