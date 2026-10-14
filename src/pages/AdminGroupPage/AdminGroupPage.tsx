import React, { useState, useEffect, useCallback } from 'react';
import {
  getGroupsOverview,
  createAdminGroup,
  updateGroup,
  regenerateInitCode,
  deleteGroup,
  addGroupMember,
  bulkImportGroupMembers,
  updateGroupMember,
  removeGroupMember,
  triggerGroupReport,
  triggerPublicRemind,
  triggerPrivateRemind,
  downloadGroupXlsx,
  type DailyGroup,
  type GroupMember,
} from '../../api/groups';
import { getGroupDailies, type DailyTask } from '../../api/dailies';
import { getTelegramChats, type TelegramChat } from '../../api/auth';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Loader } from '../../components/ui/Loader';
import { Modal } from '../../components/ui/Modal';
import {
  ShieldCheck,
  Users,
  Settings,
  Calendar,
  Send,
  Bell,
  MessageSquare,
  FileSpreadsheet,
  Plus,
  Trash2,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  Clock,
  AlertCircle,
  Search,
  Upload,
  Edit2,
  Sparkles,
  Link2,
} from 'lucide-react';
import './AdminGroupPage.css';

type AdminTab = 'board' | 'members' | 'settings' | 'history';

const TIMEZONES = [
  { value: 'Asia/Almaty', label: 'Алматы / Астана (UTC+5)' },
  { value: 'Asia/Bishkek', label: 'Бишкек (UTC+6)' },
  { value: 'Asia/Tashkent', label: 'Ташкент (UTC+5)' },
  { value: 'Europe/Moscow', label: 'Москва (UTC+3)' },
  { value: 'Asia/Yekaterinburg', label: 'Екатеринбург (UTC+5)' },
  { value: 'Asia/Novosibirsk', label: 'Новосибирск (UTC+7)' },
  { value: 'Europe/Minsk', label: 'Минск (UTC+3)' },
  { value: 'Asia/Tbilisi', label: 'Тбилиси (UTC+4)' },
  { value: 'Asia/Dubai', label: 'Дубай (UTC+4)' },
  { value: 'Europe/Berlin', label: 'Берлин (UTC+1/UTC+2)' },
  { value: 'UTC', label: 'UTC (Всемирное время)' },
];

const WEEKDAYS = [
  { day: '1', short: 'Пн', full: 'Понедельник' },
  { day: '2', short: 'Вт', full: 'Вторник' },
  { day: '3', short: 'Ср', full: 'Среда' },
  { day: '4', short: 'Чт', full: 'Четверг' },
  { day: '5', short: 'Пт', full: 'Пятница' },
  { day: '6', short: 'Сб', full: 'Суббота' },
  { day: '0', short: 'Вс', full: 'Воскресенье' },
];

export const AdminGroupPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [group, setGroup] = useState<DailyGroup | null>(null);
  const [botUsername, setBotUsername] = useState('team_daily_bot');
  const [activeTab, setActiveTab] = useState<AdminTab>('board');

  // Toast / feedback banner
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 5000);
  };

  // Create group form state
  const [createName, setCreateName] = useState('');
  const [createTimezone, setCreateTimezone] = useState('Asia/Almaty');
  const [createPrivateTime, setCreatePrivateTime] = useState('09:00');
  const [createPublicTime, setCreatePublicTime] = useState('09:05');
  const [createReportTime, setCreateReportTime] = useState('09:15');
  const [includeAdminInDailies, setIncludeAdminInDailies] = useState(true);
  const [creating, setCreating] = useState(false);

  // Settings edit state
  const [editName, setEditName] = useState('');
  const [editTimezone, setEditTimezone] = useState('Asia/Almaty');
  const [editChatId, setEditChatId] = useState('');
  const [editThreadId, setEditThreadId] = useState('');
  const [editPrivateTime, setEditPrivateTime] = useState('09:00');
  const [editPrivateEnabled, setEditPrivateEnabled] = useState(true);
  const [editPublicTime, setEditPublicTime] = useState('09:05');
  const [editPublicEnabled, setEditPublicEnabled] = useState(true);
  const [editReportTime, setEditReportTime] = useState('09:15');
  const [editReportEnabled, setEditReportEnabled] = useState(true);
  const [editRolloverHour, setEditRolloverHour] = useState(16);
  const [editWorkDays, setEditWorkDays] = useState<string[]>(['1', '2', '3', '4', '5']);
  const [savingSettings, setSavingSettings] = useState(false);

  // Detected Telegram chats for 1-click binding
  const [detectedChats, setDetectedChats] = useState<TelegramChat[]>([]);
  const [copiedInit, setCopiedInit] = useState(false);

  // Member management state
  const [newUsername, setNewUsername] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newRole, setNewRole] = useState<'member' | 'admin' | 'export_only'>('member');
  const [newIncludeInDailies, setNewIncludeInDailies] = useState(true);
  const [newCanExport, setNewCanExport] = useState(false);
  const [addingMember, setAddingMember] = useState(false);

  // Bulk import modal
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkUsers, setBulkUsers] = useState('');
  const [bulkNames, setBulkNames] = useState('');
  const [bulkExportUsers, setBulkExportUsers] = useState('');
  const [bulkLoading, setBulkLoading] = useState(false);

  // Edit member modal
  const [editingMember, setEditingMember] = useState<GroupMember | null>(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberUsername, setEditMemberUsername] = useState('');
  const [editMemberRole, setEditMemberRole] = useState<'admin' | 'member' | 'export_only'>('member');

  // Group history state
  const [historyTasks, setHistoryTasks] = useState<DailyTask[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyPeriod, setHistoryPeriod] = useState<'all' | 'month' | 'week'>('month');
  const [historyMemberId, setHistoryMemberId] = useState<string>('');
  const [historySearch, setHistorySearch] = useState<string>('');

  // Manual action loading state
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const syncSettingsFromGroup = (g: DailyGroup) => {
    setEditName(g.name);
    setEditTimezone(g.timezone || 'Asia/Almaty');
    setEditChatId(g.chatId || '');
    setEditThreadId(g.threadId || '');
    setEditPrivateTime(g.privateRemindTime || '09:00');
    setEditPrivateEnabled(g.isPrivateRemindEnabled);
    setEditPublicTime(g.publicRemindTime || '09:05');
    setEditPublicEnabled(g.isPublicRemindEnabled);
    setEditReportTime(g.groupReportTime || '09:15');
    setEditReportEnabled(g.isGroupReportEnabled);
    setEditRolloverHour(g.nextDayRolloverHour ?? 16);
    setEditWorkDays(
      (g.workDays || '1,2,3,4,5')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
    );
  };

  const fetchAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const overview = await getGroupsOverview();
      setBotUsername(overview.botUsername || 'team_daily_bot');
      setGroup(overview.adminGroup);
      if (overview.adminGroup) {
        syncSettingsFromGroup(overview.adminGroup);
      }
      try {
        const chats = await getTelegramChats();
        setDetectedChats(chats.filter(c => c.type !== 'private'));
      } catch {
        // Ignore if no chats
      }
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Не удалось загрузить данные группы');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  const fetchGroupHistory = useCallback(async () => {
    if (!group) return;
    setHistoryLoading(true);
    try {
      const list = await getGroupDailies(group.id, {
        period: historyPeriod,
        memberId: historyMemberId || undefined,
        search: historySearch.trim() || undefined,
      });
      setHistoryTasks(list);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка загрузки истории дейликов');
    } finally {
      setHistoryLoading(false);
    }
  }, [group, historyPeriod, historyMemberId, historySearch]);

  useEffect(() => {
    if (activeTab === 'history' && group) {
      fetchGroupHistory();
    }
  }, [activeTab, group, fetchGroupHistory]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createName.trim()) return;
    setCreating(true);
    try {
      const created = await createAdminGroup({
        name: createName.trim(),
        timezone: createTimezone,
        privateRemindTime: createPrivateTime,
        publicRemindTime: createPublicTime,
        groupReportTime: createReportTime,
        includeAdminInDailies,
      });
      setGroup(created);
      syncSettingsFromGroup(created);
      showFeedback('success', 'Группа успешно создана! Теперь привяжите её к Telegram-группе.');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка создания группы');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!group) return;
    setSavingSettings(true);
    try {
      const updated = await updateGroup(group.id, {
        name: editName.trim(),
        timezone: editTimezone,
        chatId: editChatId.trim() ? editChatId.trim() : null,
        threadId: editThreadId.trim() ? editThreadId.trim() : null,
        privateRemindTime: editPrivateTime,
        isPrivateRemindEnabled: editPrivateEnabled,
        publicRemindTime: editPublicTime,
        isPublicRemindEnabled: editPublicEnabled,
        groupReportTime: editReportTime,
        isGroupReportEnabled: editReportEnabled,
        nextDayRolloverHour: Number(editRolloverHour),
        workDays: editWorkDays.join(','),
      });
      setGroup(updated);
      syncSettingsFromGroup(updated);
      showFeedback('success', 'Настройки группы и расписания сохранены!');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка сохранения настроек');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCopyInitCommand = () => {
    if (!group?.initCode) return;
    navigator.clipboard.writeText(`/init ${group.initCode}`);
    setCopiedInit(true);
    setTimeout(() => setCopiedInit(false), 2000);
  };

  const handleRegenerateCode = async () => {
    if (!group) return;
    try {
      const res = await regenerateInitCode(group.id);
      setGroup(prev => (prev ? { ...prev, initCode: res.initCode } : prev));
      showFeedback('success', `Новый код инициализации: /init ${res.initCode}`);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка обновления кода');
    }
  };

  const handleToggleWorkDay = (day: string) => {
    setEditWorkDays(prev =>
      prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]
    );
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!group || !newUsername.trim() || !newDisplayName.trim()) return;
    setAddingMember(true);
    try {
      await addGroupMember(group.id, {
        telegramUsername: newUsername.trim().replace(/^@/, ''),
        displayName: newDisplayName.trim(),
        role: newRole,
        includeInDailies: newIncludeInDailies,
        canExportXlsx: newCanExport,
      });
      setNewUsername('');
      setNewDisplayName('');
      setNewRole('member');
      setNewIncludeInDailies(true);
      setNewCanExport(false);
      await fetchAdminData();
      showFeedback('success', 'Участник добавлен в команду!');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка добавления участника');
    } finally {
      setAddingMember(false);
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!group || !bulkUsers.trim()) return;
    setBulkLoading(true);
    try {
      const res = await bulkImportGroupMembers(group.id, {
        availableUsers: bulkUsers.trim(),
        availableUsersNames: bulkNames.trim() || undefined,
        exportXlsxUsers: bulkExportUsers.trim() || undefined,
      });
      setIsBulkModalOpen(false);
      setBulkUsers('');
      setBulkNames('');
      setBulkExportUsers('');
      await fetchAdminData();
      showFeedback('success', `Импортировано участников: ${res.addedCount}`);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка массового импорта');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleToggleMemberField = async (
    member: GroupMember,
    field: 'includeInDailies' | 'canExportXlsx'
  ) => {
    if (!group) return;
    const nextVal = !member[field];
    try {
      await updateGroupMember(group.id, member.id, { [field]: nextVal });
      setGroup(prev =>
        prev
          ? {
              ...prev,
              members: prev.members.map(m =>
                m.id === member.id ? { ...m, [field]: nextVal } : m
              ),
            }
          : prev
      );
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка обновления участника');
    }
  };

  const handleSaveEditMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!group || !editingMember) return;
    try {
      await updateGroupMember(group.id, editingMember.id, {
        displayName: editMemberName.trim(),
        telegramUsername: editMemberUsername.trim().replace(/^@/, ''),
        role: editMemberRole,
      });
      setEditingMember(null);
      await fetchAdminData();
      showFeedback('success', 'Данные участника обновлены');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка обновления участника');
    }
  };

  const handleDeleteMember = async (member: GroupMember) => {
    if (!group) return;
    if (!window.confirm(`Удалить участника ${member.displayName} (@${member.telegramUsername}) из группы?`)) {
      return;
    }
    try {
      await removeGroupMember(group.id, member.id);
      await fetchAdminData();
      showFeedback('success', `Участник @${member.telegramUsername} удален`);
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка удаления участника');
    }
  };

  const handleDeleteGroup = async () => {
    if (!group) return;
    if (
      !window.confirm(
        `Вы уверены, что хотите удалить группу «${group.name}» и все её настройки? Это действие необратимо.`
      )
    ) {
      return;
    }
    try {
      await deleteGroup(group.id);
      setGroup(null);
      showFeedback('success', 'Группа удалена. Теперь вы можете инициализировать новую группу.');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка удаления группы');
    }
  };

  // Manual bot actions
  const handleTriggerReport = async () => {
    if (!group) return;
    setActionLoading('report');
    try {
      const res = await triggerGroupReport(group.id);
      showFeedback('success', res.message || 'Сводный отчет отправлен в Telegram-группу!');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка отправки отчета');
    } finally {
      setActionLoading(null);
    }
  };

  const handleTriggerPublicRemind = async () => {
    if (!group) return;
    setActionLoading('public');
    try {
      const res = await triggerPublicRemind(group.id);
      showFeedback(
        'success',
        res.missingUsers.length > 0
          ? `Напоминание отправлено в группу (отмечено: ${res.missingUsers.length})`
          : 'Все участники уже сдали дейли! Отправлено поздравление в группу.'
      );
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка публичного напоминания');
    } finally {
      setActionLoading(null);
    }
  };

  const handleTriggerPrivateRemind = async () => {
    if (!group) return;
    setActionLoading('private');
    try {
      const res = await triggerPrivateRemind(group.id);
      showFeedback(
        'success',
        `Личные напоминания отправлены (${res.sentCount} из ${res.missingUsers.length} не сдавших)`
      );
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка отправки личных напоминаний');
    } finally {
      setActionLoading(null);
    }
  };

  const handleExportXlsx = async (period: 'all' | 'month' | 'week') => {
    if (!group) return;
    setActionLoading(`xlsx-${period}`);
    try {
      await downloadGroupXlsx(group.id, period);
      showFeedback('success', 'Excel-файл сформирован и скачан');
    } catch (err: any) {
      showFeedback('error', err?.response?.data?.message || 'Ошибка выгрузки Excel');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="admin-group-loading">
        <Loader />
      </div>
    );
  }

  // ==================== STATE 1: NO ADMIN GROUP YET ====================
  if (!group) {
    return (
      <div className="admin-group-page">
        <div className="admin-role-banner">
          <ShieldCheck size={20} />
          <div>
            <strong>Правило ролей сервиса:</strong> Вы можете быть{' '}
            <span className="highlight">Администратором в 1 группе</span> и одновременно{' '}
            <span className="highlight">Участником во множестве групп</span>.
          </div>
        </div>

        {feedback && (
          <div className={`admin-feedback-banner ${feedback.type}`}>
            {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{feedback.text}</span>
          </div>
        )}

        <Card className="admin-init-card">
          <div className="admin-init-header">
            <div className="admin-init-icon">
              <Sparkles size={28} />
            </div>
            <div>
              <h2>Инициализировать дейли-бота для вашей команды</h2>
              <p>
                Создайте свою команду, добавьте участников по Telegram username и подключите бота{' '}
                <code>@{botUsername}</code> к вашей группе в Telegram.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateGroup} className="admin-init-form">
            <div className="form-grid-2">
              <Input
                label="Название команды / Telegram-группы"
                placeholder="Например: Продуктовая команда Alpha"
                value={createName}
                onChange={e => setCreateName(e.target.value)}
                required
              />
              <div className="input-wrapper">
                <label className="input-label">Часовой пояс команды</label>
                <select
                  className="input-field"
                  value={createTimezone}
                  onChange={e => setCreateTimezone(e.target.value)}
                >
                  {TIMEZONES.map(tz => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-grid-3">
              <Input
                type="time"
                label="Личное напоминание (ЛС)"
                value={createPrivateTime}
                onChange={e => setCreatePrivateTime(e.target.value)}
              />
              <Input
                type="time"
                label="Тег не сдавших в группе"
                value={createPublicTime}
                onChange={e => setCreatePublicTime(e.target.value)}
              />
              <Input
                type="time"
                label="Сводный отчет в группу (дедлайн)"
                value={createReportTime}
                onChange={e => setCreateReportTime(e.target.value)}
              />
            </div>

            <label className="admin-checkbox-row">
              <input
                type="checkbox"
                checked={includeAdminInDailies}
                onChange={e => setIncludeAdminInDailies(e.target.checked)}
              />
              <span>Я тоже пишу ежедневные дейлики в этой группе (включить меня в опрос)</span>
            </label>

            <div className="admin-init-actions">
              <Button type="submit" variant="primary" size="lg" isLoading={creating}>
                <Plus size={18} /> Создать группу и получить код привязки
              </Button>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  // ==================== STATE 2: ADMIN GROUP EXISTS ====================
  return (
    <div className="admin-group-page">
      {/* Top Header & Quick Stats */}
      <div className="admin-header-card">
        <div className="admin-header-main">
          <div>
            <div className="admin-title-row">
              <h2>{group.name}</h2>
              <Badge variant={group.chatId ? 'success' : 'warning'}>
                {group.chatId ? `Telegram подключен (${group.chatId})` : 'Ожидает привязки к Telegram'}
              </Badge>
              <Badge variant="info">Дата отчета: {group.reportDate}</Badge>
            </div>
            <p className="admin-subtitle">
              Часовой пояс: <strong>{group.timezone}</strong> • Дедлайн отчета:{' '}
              <strong>{group.groupReportTime}</strong> • Переход на след. день после:{' '}
              <strong>{group.nextDayRolloverHour}:00</strong>
            </p>
          </div>

          <div className="admin-xlsx-bar">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleExportXlsx('week')}
              isLoading={actionLoading === 'xlsx-week'}
            >
              <FileSpreadsheet size={15} /> XLSX (Неделя)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleExportXlsx('month')}
              isLoading={actionLoading === 'xlsx-month'}
            >
              <FileSpreadsheet size={15} /> XLSX (Месяц)
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleExportXlsx('all')}
              isLoading={actionLoading === 'xlsx-all'}
            >
              <FileSpreadsheet size={15} /> XLSX (Все)
            </Button>
          </div>
        </div>

        {/* Telegram Init Banner if chatId not bound yet */}
        {!group.chatId && group.initCode && (
          <div className="admin-bind-instruction">
            <div className="admin-bind-left">
              <Link2 size={20} />
              <div>
                <strong>Привяжите Telegram-группу за 2 шага:</strong>
                <p>
                  1. Добавьте бота <code>@{botUsername}</code> в вашу Telegram-группу. 2. Отправьте в
                  группу команду <code>/init {group.initCode}</code> (или выберите чат во вкладке
                  «Настройки»).
                </p>
              </div>
            </div>
            <div className="admin-bind-actions">
              <button className="init-code-pill" onClick={handleCopyInitCommand}>
                <code>/init {group.initCode}</code>
                {copiedInit ? <Check size={15} /> : <Copy size={15} />}
              </button>
              <a
                href={`https://t.me/${botUsername}?startgroup=true`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-sm"
              >
                <ExternalLink size={14} /> Добавить в группу
              </a>
            </div>
          </div>
        )}

        {/* Stats Pills */}
        <div className="admin-stats-grid">
          <div className="admin-stat-box">
            <span className="stat-label">Участников в опросе</span>
            <span className="stat-value">{group.stats.requiredCount}</span>
          </div>
          <div className="admin-stat-box success">
            <span className="stat-label">Сдали сегодня</span>
            <span className="stat-value">{group.stats.submittedCount}</span>
          </div>
          <div className="admin-stat-box warning">
            <span className="stat-label">Заполнили частично</span>
            <span className="stat-value">{group.stats.partialCount}</span>
          </div>
          <div className="admin-stat-box danger">
            <span className="stat-label">Еще не сдали</span>
            <span className="stat-value">{group.stats.missingCount}</span>
          </div>
        </div>
      </div>

      {feedback && (
        <div className={`admin-feedback-banner ${feedback.type}`}>
          {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="admin-tabs">
        <button
          className={`admin-tab-btn ${activeTab === 'board' ? 'active' : ''}`}
          onClick={() => setActiveTab('board')}
        >
          <CheckCircle2 size={17} /> Доска стендапа ({group.reportDate})
        </button>
        <button
          className={`admin-tab-btn ${activeTab === 'members' ? 'active' : ''}`}
          onClick={() => setActiveTab('members')}
        >
          <Users size={17} /> Участники ({group.members.length})
        </button>
        <button
          className={`admin-tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <Settings size={17} /> Настройки и Telegram
        </button>
        <button
          className={`admin-tab-btn ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <Calendar size={17} /> Архив дейликов
        </button>
      </div>

      {/* ==================== TAB 1: TODAY STANDUP BOARD ==================== */}
      {activeTab === 'board' && (
        <div className="admin-tab-panel">
          <Card className="admin-manual-triggers-card">
            <div className="triggers-info">
              <h4>Ручное управление ботом в Telegram</h4>
              <p>
                Вы можете в любой момент отправить сводный отчет в группу или напомнить участникам о
                дейлике.
              </p>
            </div>
            <div className="triggers-buttons">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleTriggerPrivateRemind}
                isLoading={actionLoading === 'private'}
              >
                <MessageSquare size={15} /> Напомнить в ЛС не сдавшим
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleTriggerPublicRemind}
                isLoading={actionLoading === 'public'}
              >
                <Bell size={15} /> Тегнуть не сдавших в группе
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleTriggerReport}
                isLoading={actionLoading === 'report'}
              >
                <Send size={15} /> Опубликовать сводный отчет в группу
              </Button>
              <Button variant="ghost" size="sm" onClick={fetchAdminData}>
                <RefreshCw size={15} /> Обновить
              </Button>
            </div>
          </Card>

          <div className="standup-board-grid">
            {group.members.map(member => {
              const status = member.todayStatus || 'missing';
              const task = member.todayTask;
              return (
                <Card key={member.id} className={`standup-member-card status-${status}`}>
                  <div className="standup-member-header">
                    <div>
                      <h4>{member.displayName}</h4>
                      <span className="standup-username">@{member.telegramUsername}</span>
                    </div>
                    <Badge
                      variant={
                        status === 'submitted'
                          ? 'success'
                          : status === 'partial'
                          ? 'warning'
                          : status === 'exempt'
                          ? 'default'
                          : 'danger'
                      }
                    >
                      {status === 'submitted'
                        ? 'Сдал дейли'
                        : status === 'partial'
                        ? 'Только 1 вопрос'
                        : status === 'exempt'
                        ? 'Освобожден'
                        : 'Не сдал'}
                    </Badge>
                  </div>

                  {task ? (
                    <div className="standup-member-body">
                      <div className="standup-q-block">
                        <span className="q-label">Что делал:</span>
                        <p>{task.yesterday}</p>
                      </div>
                      <div className="standup-q-block">
                        <span className="q-label">Что будет делать:</span>
                        <p>{task.today || '— (ожидается ответ на 2-й вопрос)'}</p>
                      </div>
                    </div>
                  ) : (
                    <div className="standup-member-empty">
                      <Clock size={16} />
                      <span>
                        {status === 'exempt'
                          ? 'Участник отключен от обязательного опроса'
                          : `Ответа за ${group.reportDate} пока нет`}
                      </span>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: MEMBERS MANAGEMENT ==================== */}
      {activeTab === 'members' && (
        <div className="admin-tab-panel">
          <Card className="admin-add-member-card">
            <div className="card-header-flex">
              <div>
                <h3>Добавить участника команды</h3>
                <p>
                  Укажите Telegram username (без @) и имя на кириллице (используется в отчетах в группе
                  и в Excel).
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={() => setIsBulkModalOpen(true)}>
                <Upload size={15} /> Массовый импорт (формат teamReminderBot)
              </Button>
            </div>

            <form onSubmit={handleAddMember} className="add-member-form">
              <Input
                label="Telegram Username"
                placeholder="ivan_dev"
                value={newUsername}
                onChange={e => setNewUsername(e.target.value)}
                required
              />
              <Input
                label="Имя / ФИО (на кириллице)"
                placeholder="Иван Иванов"
                value={newDisplayName}
                onChange={e => setNewDisplayName(e.target.value)}
                required
              />
              <div className="input-wrapper">
                <label className="input-label">Роль в группе</label>
                <select
                  className="input-field"
                  value={newRole}
                  onChange={e => {
                    const r = e.target.value as 'member' | 'admin' | 'export_only';
                    setNewRole(r);
                    if (r === 'export_only') {
                      setNewIncludeInDailies(false);
                      setNewCanExport(true);
                    }
                  }}
                >
                  <option value="member">Участник команды</option>
                  <option value="export_only">Менеджер / Только выгрузка XLSX</option>
                  <option value="admin">Со-админ</option>
                </select>
              </div>

              <div className="add-member-checkboxes">
                <label className="admin-checkbox-row">
                  <input
                    type="checkbox"
                    checked={newIncludeInDailies}
                    onChange={e => setNewIncludeInDailies(e.target.checked)}
                  />
                  <span>Опрашивать на дейли</span>
                </label>
                <label className="admin-checkbox-row">
                  <input
                    type="checkbox"
                    checked={newCanExport}
                    onChange={e => setNewCanExport(e.target.checked)}
                  />
                  <span>Доступ к XLSX в боте</span>
                </label>
              </div>

              <Button type="submit" variant="primary" isLoading={addingMember}>
                <Plus size={16} /> Добавить
              </Button>
            </form>
          </Card>

          <Card className="admin-members-list-card">
            <div className="members-table-wrapper">
              <table className="members-table">
                <thead>
                  <tr>
                    <th>Имя (в отчете / Excel)</th>
                    <th>Telegram</th>
                    <th>Статус привязки</th>
                    <th>Роль</th>
                    <th>Пишет дейли</th>
                    <th>Выгрузка XLSX</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {group.members.map(member => (
                    <tr key={member.id}>
                      <td className="font-semibold">{member.displayName}</td>
                      <td>
                        <code>@{member.telegramUsername}</code>
                      </td>
                      <td>
                        {member.telegramId ? (
                          <Badge variant="success">Боту писал (ID: {member.telegramId})</Badge>
                        ) : (
                          <Badge variant="warning">Еще не писал боту /start</Badge>
                        )}
                      </td>
                      <td>
                        <Badge variant={member.role === 'admin' ? 'info' : 'default'}>
                          {member.role === 'admin'
                            ? 'Админ'
                            : member.role === 'export_only'
                            ? 'Экспорт'
                            : 'Участник'}
                        </Badge>
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={member.includeInDailies}
                          onChange={() => handleToggleMemberField(member, 'includeInDailies')}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={member.canExportXlsx}
                          onChange={() => handleToggleMemberField(member, 'canExportXlsx')}
                        />
                      </td>
                      <td>
                        <div className="table-row-actions">
                          <button
                            className="icon-btn"
                            title="Редактировать"
                            onClick={() => {
                              setEditingMember(member);
                              setEditMemberName(member.displayName);
                              setEditMemberUsername(member.telegramUsername);
                              setEditMemberRole(member.role);
                            }}
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            className="icon-btn danger"
                            title="Удалить участника"
                            onClick={() => handleDeleteMember(member)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ==================== TAB 3: SETTINGS & TELEGRAM BINDING ==================== */}
      {activeTab === 'settings' && (
        <div className="admin-tab-panel">
          <Card className="admin-settings-card">
            <h3>Привязка к группе в Telegram</h3>
            <p className="settings-hint">
              Вы можете привязать группу автоматически с помощью команды{' '}
              <code>/init {group.initCode}</code> внутри вашей Telegram-группы или указать{' '}
              <code>chatId</code> вручную.
            </p>

            <div className="init-code-panel">
              <div>
                <span className="init-code-caption">Команда для привязки в Telegram-группе:</span>
                <div className="init-code-row">
                  <code>/init {group.initCode}</code>
                  <Button variant="secondary" size="sm" onClick={handleCopyInitCommand}>
                    {copiedInit ? <Check size={15} /> : <Copy size={15} />} Скопировать
                  </Button>
                  <Button variant="ghost" size="sm" onClick={handleRegenerateCode}>
                    <RefreshCw size={15} /> Новый код
                  </Button>
                </div>
              </div>
              <a
                href={`https://t.me/${botUsername}?startgroup=true`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
              >
                <ExternalLink size={16} /> Пригласить @{botUsername} в группу
              </a>
            </div>

            {detectedChats.length > 0 && (
              <div className="detected-chats-box">
                <label className="input-label">
                  Или выберите одну из обнаруженных групп, куда вы уже добавили бота:
                </label>
                <div className="detected-chats-list">
                  {detectedChats.map(chat => (
                    <button
                      key={chat.chatId}
                      type="button"
                      className={`detected-chat-chip ${
                        editChatId === chat.chatId ? 'selected' : ''
                      }`}
                      onClick={() => setEditChatId(chat.chatId)}
                    >
                      <Users size={14} />
                      <span>{chat.title || chat.chatId}</span>
                      <code>{chat.chatId}</code>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="settings-form">
              <div className="form-grid-2">
                <Input
                  label="Название команды / группы"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  required
                />
                <div className="input-wrapper">
                  <label className="input-label">Часовой пояс</label>
                  <select
                    className="input-field"
                    value={editTimezone}
                    onChange={e => setEditTimezone(e.target.value)}
                  >
                    {TIMEZONES.map(tz => (
                      <option key={tz.value} value={tz.value}>
                        {tz.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-grid-2">
                <Input
                  label="Telegram Chat ID группы (например -1001234567890)"
                  placeholder="-100..."
                  value={editChatId}
                  onChange={e => setEditChatId(e.target.value)}
                />
                <Input
                  label="ID Топика / Темы в супергруппе (необязательно)"
                  placeholder="Оставьте пустым для основного чата"
                  value={editThreadId}
                  onChange={e => setEditThreadId(e.target.value)}
                />
              </div>

              <hr className="settings-divider" />
              <h4>Расписание напоминаний и дедлайнов</h4>

              <div className="form-grid-3">
                <div className="schedule-box">
                  <div className="schedule-box-header">
                    <label>Напоминание в ЛС</label>
                    <input
                      type="checkbox"
                      checked={editPrivateEnabled}
                      onChange={e => setEditPrivateEnabled(e.target.checked)}
                    />
                  </div>
                  <Input
                    type="time"
                    value={editPrivateTime}
                    onChange={e => setEditPrivateTime(e.target.value)}
                    disabled={!editPrivateEnabled}
                  />
                  <span className="schedule-hint">Бот пишет в личку тем, кто еще не сдал дейли</span>
                </div>

                <div className="schedule-box">
                  <div className="schedule-box-header">
                    <label>Публичный тег в группе</label>
                    <input
                      type="checkbox"
                      checked={editPublicEnabled}
                      onChange={e => setEditPublicEnabled(e.target.checked)}
                    />
                  </div>
                  <Input
                    type="time"
                    value={editPublicTime}
                    onChange={e => setEditPublicTime(e.target.value)}
                    disabled={!editPublicEnabled}
                  />
                  <span className="schedule-hint">Бот тегает не сдавших участников в общем чате</span>
                </div>

                <div className="schedule-box">
                  <div className="schedule-box-header">
                    <label>Публикация сводного отчета</label>
                    <input
                      type="checkbox"
                      checked={editReportEnabled}
                      onChange={e => setEditReportEnabled(e.target.checked)}
                    />
                  </div>
                  <Input
                    type="time"
                    value={editReportTime}
                    onChange={e => setEditReportTime(e.target.value)}
                    disabled={!editReportEnabled}
                  />
                  <span className="schedule-hint">
                    Итоговый отчет команды + закрытие редактирования за текущий день
                  </span>
                </div>
              </div>

              <div className="form-grid-2">
                <Input
                  type="number"
                  min={12}
                  max={23}
                  label="Час начала приема дейли на следующий рабочий день (0–23)"
                  value={editRolloverHour}
                  onChange={e => setEditRolloverHour(Number(e.target.value))}
                />

                <div className="input-wrapper">
                  <label className="input-label">Рабочие дни команды</label>
                  <div className="workdays-pills">
                    {WEEKDAYS.map(w => {
                      const active = editWorkDays.includes(w.day);
                      return (
                        <button
                          key={w.day}
                          type="button"
                          className={`workday-pill ${active ? 'active' : ''}`}
                          onClick={() => handleToggleWorkDay(w.day)}
                          title={w.full}
                        >
                          {w.short}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="settings-actions-row">
                <Button type="submit" variant="primary" isLoading={savingSettings}>
                  Сохранить настройки
                </Button>
                <Button type="button" variant="danger" onClick={handleDeleteGroup}>
                  <Trash2 size={16} /> Удалить группу
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* ==================== TAB 4: GROUP DAILIES ARCHIVE ==================== */}
      {activeTab === 'history' && (
        <div className="admin-tab-panel">
          <Card className="history-filters-card">
            <div className="history-filters-row">
              <div className="period-pills">
                <button
                  className={`period-pill ${historyPeriod === 'week' ? 'active' : ''}`}
                  onClick={() => setHistoryPeriod('week')}
                >
                  За неделю
                </button>
                <button
                  className={`period-pill ${historyPeriod === 'month' ? 'active' : ''}`}
                  onClick={() => setHistoryPeriod('month')}
                >
                  За месяц
                </button>
                <button
                  className={`period-pill ${historyPeriod === 'all' ? 'active' : ''}`}
                  onClick={() => setHistoryPeriod('all')}
                >
                  За всё время
                </button>
              </div>

              <select
                className="input-field history-member-select"
                value={historyMemberId}
                onChange={e => setHistoryMemberId(e.target.value)}
              >
                <option value="">Все участники ({group.members.length})</option>
                {group.members.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.displayName} (@{m.telegramUsername})
                  </option>
                ))}
              </select>

              <div className="history-search-box">
                <Search size={16} />
                <input
                  type="text"
                  placeholder="Поиск по тексту задач..."
                  value={historySearch}
                  onChange={e => setHistorySearch(e.target.value)}
                />
              </div>
            </div>
          </Card>

          {historyLoading ? (
            <Loader />
          ) : historyTasks.length === 0 ? (
            <Card className="history-empty-card">
              <p>Записей за выбранный период не найдено.</p>
            </Card>
          ) : (
            <div className="history-tasks-list">
              {historyTasks.map(task => (
                <Card key={task.id} className="history-task-card">
                  <div className="history-task-header">
                    <div>
                      <strong>{task.displayName || task.telegramUsername}</strong>{' '}
                      <span className="text-muted">@{task.telegramUsername}</span>
                    </div>
                    <Badge variant="info">{task.reportDate}</Badge>
                  </div>
                  <div className="history-task-grid">
                    <div>
                      <span className="q-label">Что делал:</span>
                      <p>{task.yesterday}</p>
                    </div>
                    <div>
                      <span className="q-label">Что будет делать:</span>
                      <p>{task.today || '—'}</p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bulk Import Modal (teamReminderBot compatible) */}
      <Modal
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
        title="Массовый импорт участников (формат teamReminderBot)"
      >
        <form onSubmit={handleBulkImport} className="bulk-modal-form">
          <Textarea
            label="Telegram usernames через вертикальную черту |"
            placeholder="user1|user2|user3"
            value={bulkUsers}
            onChange={e => setBulkUsers(e.target.value)}
            required
          />
          <Textarea
            label="Имена на кириллице через | (в том же порядке)"
            placeholder="Иван Иванов|Петр Петров|Анна Сидорова"
            value={bulkNames}
            onChange={e => setBulkNames(e.target.value)}
          />
          <Input
            label="Usernames с правом выгрузки Excel через | (необязательно)"
            placeholder="manager1|lead2"
            value={bulkExportUsers}
            onChange={e => setBulkExportUsers(e.target.value)}
          />
          <div className="modal-actions">
            <Button type="button" variant="ghost" onClick={() => setIsBulkModalOpen(false)}>
              Отмена
            </Button>
            <Button type="submit" variant="primary" isLoading={bulkLoading}>
              Импортировать
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Member Modal */}
      <Modal
        isOpen={!!editingMember}
        onClose={() => setEditingMember(null)}
        title="Редактировать участника"
      >
        <form onSubmit={handleSaveEditMember} className="bulk-modal-form">
          <Input
            label="Имя / ФИО (на кириллице)"
            value={editMemberName}
            onChange={e => setEditMemberName(e.target.value)}
            required
          />
          <Input
            label="Telegram Username (без @)"
            value={editMemberUsername}
            onChange={e => setEditMemberUsername(e.target.value)}
            required
          />
          <div className="input-wrapper">
            <label className="input-label">Роль</label>
            <select
              className="input-field"
              value={editMemberRole}
              onChange={e =>
                setEditMemberRole(e.target.value as 'admin' | 'member' | 'export_only')
              }
            >
              <option value="member">Участник команды</option>
              <option value="export_only">Менеджер / Только выгрузка XLSX</option>
              <option value="admin">Со-админ</option>
            </select>
          </div>
          <div className="modal-actions">
            <Button type="button" variant="ghost" onClick={() => setEditingMember(null)}>
              Отмена
            </Button>
            <Button type="submit" variant="primary">
              Сохранить
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
