import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  getGroupsOverview,
  downloadGroupXlsx,
  type GroupsOverviewResponse,
  type MemberGroupItem,
} from '../../api/groups';
import {
  getMyDailies,
  upsertTodayDaily,
  updateDaily,
  deleteDaily,
  setActiveGroupForBot,
  type DailyTask,
} from '../../api/dailies';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Loader } from '../../components/ui/Loader';
import {
  Users,
  CheckCircle2,
  ClipboardList,
  PlusCircle,
  Settings,
  Send,
  Edit3,
  Trash2,
  Download,
  Clock,
  Search,
  Star,
  AlertCircle,
} from 'lucide-react';
import './DashboardPage.css';

export const DashboardPage = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [overview, setOverview] = useState<GroupsOverviewResponse | null>(null);
  const [dailies, setDailies] = useState<DailyTask[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters for My Dailies history
  const [filterGroupId, setFilterGroupId] = useState<string>('');
  const [filterPeriod, setFilterPeriod] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Quick Today Daily Form
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [yesterdayText, setYesterdayText] = useState<string>('');
  const [todayText, setTodayText] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [formFeedback, setFormFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Edit Modal state
  const [editingTask, setEditingTask] = useState<DailyTask | null>(null);
  const [editYesterday, setEditYesterday] = useState('');
  const [editToday, setEditToday] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  const fetchData = useCallback(async () => {
    try {
      const [ov, myTasks] = await Promise.all([
        getGroupsOverview(),
        getMyDailies({
          groupId: filterGroupId || undefined,
          period: filterPeriod !== 'all' ? filterPeriod : undefined,
          search: searchQuery || undefined,
        }),
      ]);
      setOverview(ov);
      setDailies(myTasks);

      const writableGroups = ov.memberGroups.filter((m) => m.membership.role !== 'export_only');
      if (writableGroups.length > 0) {
        const currentSelected =
          writableGroups.find((g) => g.group.id === selectedGroupId) ||
          writableGroups.find((g) => g.group.id === user?.activeGroupId) ||
          writableGroups[0];

        if (currentSelected && currentSelected.group.id !== selectedGroupId) {
          setSelectedGroupId(currentSelected.group.id);
          setYesterdayText(currentSelected.myTodayTask?.yesterday || '');
          setTodayText(currentSelected.myTodayTask?.today || '');
        }
      }
    } catch (e) {
      console.error('Failed to load dashboard data:', e);
    } finally {
      setLoading(false);
    }
  }, [filterGroupId, filterPeriod, searchQuery, selectedGroupId, user?.activeGroupId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSelectGroupForForm = (item: MemberGroupItem) => {
    setSelectedGroupId(item.group.id);
    setYesterdayText(item.myTodayTask?.yesterday || '');
    setTodayText(item.myTodayTask?.today || '');
    setFormFeedback(null);
  };

  const handleSetBotDefaultGroup = async (groupId: string) => {
    try {
      await setActiveGroupForBot(groupId);
      await refreshUser();
      setFormFeedback({ type: 'success', text: 'Активная группа для Telegram-бота обновлена!' });
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveTodayDaily = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormFeedback(null);

    if (!selectedGroupId) return;
    if (yesterdayText.trim().length < 9 || yesterdayText.trim().length > 560) {
      setFormFeedback({
        type: 'error',
        text: 'Поле «Что делал» должно содержать от 9 до 560 символов.',
      });
      return;
    }
    if (todayText.trim() && (todayText.trim().length < 9 || todayText.trim().length > 560)) {
      setFormFeedback({
        type: 'error',
        text: 'Поле «Что буду делать» должно содержать от 9 до 560 символов.',
      });
      return;
    }

    setSubmitting(true);
    try {
      await upsertTodayDaily({
        groupId: selectedGroupId,
        yesterday: yesterdayText.trim(),
        today: todayText.trim() || null,
      });
      setFormFeedback({ type: 'success', text: 'Супер! Твой дейлик успешно сохранен.' });
      await fetchData();
    } catch (err: any) {
      setFormFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Ошибка сохранения дейлика',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTask = async (task: DailyTask) => {
    try {
      await deleteDaily(task.id);
      if (task.groupId === selectedGroupId && task.isToday) {
        setYesterdayText('');
        setTodayText('');
      }
      setFormFeedback({ type: 'success', text: 'Дейлик удален.' });
      await fetchData();
    } catch (err: any) {
      setFormFeedback({
        type: 'error',
        text: err.response?.data?.message || 'Не удалось удалить дейлик',
      });
    }
  };

  const openEditModal = (task: DailyTask) => {
    setEditingTask(task);
    setEditYesterday(task.yesterday || '');
    setEditToday(task.today || '');
    setEditError('');
  };

  const handleEditModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;

    if (editYesterday.trim().length < 9 || editYesterday.trim().length > 560) {
      setEditError('Поле «Что делал» должно быть от 9 до 560 символов');
      return;
    }
    if (editToday.trim() && (editToday.trim().length < 9 || editToday.trim().length > 560)) {
      setEditError('Поле «Что буду делать» должно быть от 9 до 560 символов');
      return;
    }

    setEditSaving(true);
    try {
      await updateDaily(editingTask.id, {
        yesterday: editYesterday.trim(),
        today: editToday.trim() || null,
      });
      setEditingTask(null);
      await fetchData();
    } catch (err: any) {
      setEditError(err.response?.data?.message || 'Ошибка обновления дейлика');
    } finally {
      setEditSaving(false);
    }
  };

  if (loading) return <Loader />;

  const memberGroups = overview?.memberGroups || [];
  const writableGroups = memberGroups.filter((m) => m.membership.role !== 'export_only');
  const selectedMemberGroup = writableGroups.find((m) => m.group.id === selectedGroupId) || writableGroups[0];
  const submittedTodayCount = writableGroups.filter(
    (m) => m.myTodayTask?.yesterday && m.myTodayTask?.today
  ).length;

  return (
    <div className="dashboard-page animate-fade-in">
      {/* Top Stats */}
      <div className="stats-grid">
        <Card className="stat-card">
          <div className="stat-icon bg-neutral">
            <Users size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Мои группы (участник)</span>
            <span className="stat-value">{memberGroups.length}</span>
          </div>
        </Card>

        <Card className="stat-card">
          <div className="stat-icon bg-up">
            <CheckCircle2 size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Сдано сегодня</span>
            <span className="stat-value text-up">
              {submittedTodayCount} / {writableGroups.length}
            </span>
          </div>
        </Card>

        <Card className="stat-card">
          <div className="stat-icon bg-accent">
            <ClipboardList size={24} />
          </div>
          <div className="stat-info">
            <span className="stat-label">Всего моих дейликов</span>
            <span className="stat-value">{dailies.length}</span>
          </div>
        </Card>
      </div>

      {/* Admin Group Callout Banner */}
      {overview?.adminGroup ? (
        <div className="admin-banner glass">
          <div className="admin-banner-info">
            <div className="admin-badge">👑 Вы администратор группы</div>
            <h3>{overview.adminGroup.name}</h3>
            <p>
              Участников: <b>{overview.adminGroup.stats.totalMembers}</b> • Сдали сегодня ({overview.adminGroup.reportDate}):{' '}
              <b>
                {overview.adminGroup.stats.submittedCount} из {overview.adminGroup.stats.requiredCount}
              </b>
            </p>
          </div>
          <Button onClick={() => navigate('/admin-group')}>
            <Settings size={18} /> Панель администратора группы
          </Button>
        </div>
      ) : (
        <div className="admin-banner glass init-cta">
          <div className="admin-banner-info">
            <div className="admin-badge">🚀 Глобальный дейли-бот</div>
            <h3>Инициализируйте дейли-бота в своей Telegram-группе</h3>
            <p>
              Любой авторизованный пользователь может создать <b>1 собственную группу как администратор</b> и
              одновременно состоять как участник во многих других командах.
            </p>
          </div>
          <Button onClick={() => navigate('/admin-group')}>
            <PlusCircle size={18} /> Инициализировать бота в группе
          </Button>
        </div>
      )}

      {/* Member Groups & Today's Daily Submission */}
      {memberGroups.length === 0 ? (
        <Card className="empty-groups-card">
          <AlertCircle size={36} className="text-muted" />
          <h3>Вы пока не состоите ни в одной группе</h3>
          <p>
            Чтобы видеть свои дейлики или отправлять отчеты, попросите администратора вашей команды добавить ваш
            Telegram <b>@{user?.username || 'username'}</b> в список участников группы, либо инициализируйте свою
            собственную группу!
          </p>
          <div className="empty-groups-actions">
            <Button onClick={() => navigate('/admin-group')}>
              <PlusCircle size={18} /> Создать свою группу
            </Button>
          </div>
        </Card>
      ) : (
        <div className="daily-workspace-grid">
          {/* Left: My Groups List */}
          <div className="my-groups-column">
            <div className="section-header">
              <h2>Мои команды ({memberGroups.length})</h2>
            </div>
            <div className="member-groups-list">
              {memberGroups.map((item) => {
                const isSelected = selectedMemberGroup?.group.id === item.group.id;
                const isBotDefault = user?.activeGroupId === item.group.id || (memberGroups.length === 1);
                const hasFullDaily = !!(item.myTodayTask?.yesterday && item.myTodayTask?.today);
                const hasPartialDaily = !!(item.myTodayTask?.yesterday && !item.myTodayTask?.today);

                return (
                  <div
                    key={item.group.id}
                    className={`member-group-card glass ${isSelected ? 'selected' : ''}`}
                    onClick={() => item.membership.role !== 'export_only' && handleSelectGroupForForm(item)}
                  >
                    <div className="member-group-top">
                      <div>
                        <h4>{item.group.name}</h4>
                        <span className="member-group-meta">
                          Как: <b>{item.membership.displayName}</b> (@{item.membership.telegramUsername})
                        </span>
                      </div>
                      <span
                        className={`status-pill ${
                          item.membership.role === 'export_only'
                            ? 'neutral'
                            : hasFullDaily
                              ? 'success'
                              : hasPartialDaily
                                ? 'warning'
                                : 'danger'
                        }`}
                      >
                        {item.membership.role === 'export_only'
                          ? 'Только экспорт'
                          : hasFullDaily
                            ? '✅ Сдан'
                            : hasPartialDaily
                              ? '⏳ Частично'
                              : '❌ Не сдан'}
                      </span>
                    </div>

                    <div className="member-group-schedule">
                      <span>
                        <Clock size={14} /> Дата отчета: <b>{item.reportDate}</b> (отчет в {item.group.groupReportTime})
                      </span>
                      <span className={item.isCutoffPassed && !item.isAdmin ? 'cutoff-closed' : 'cutoff-open'}>
                        {item.isCutoffPassed ? '🔒 Дедлайн прошел' : '🟢 Прием открыт'}
                      </span>
                    </div>

                    <div className="member-group-footer" onClick={(e) => e.stopPropagation()}>
                      {writableGroups.length > 1 && item.membership.role !== 'export_only' && (
                        <button
                          type="button"
                          className={`mini-btn ${isBotDefault ? 'active-star' : ''}`}
                          onClick={() => handleSetBotDefaultGroup(item.group.id)}
                          title="Сделать активной группой при переписке с ботом в ЛС"
                        >
                          <Star size={14} />
                          <span>{isBotDefault ? 'Активна в TG' : 'Выбрать для TG'}</span>
                        </button>
                      )}
                      {(item.membership.canExportXlsx || item.isAdmin || item.membership.role === 'member') && (
                        <button
                          type="button"
                          className="mini-btn"
                          onClick={() => downloadGroupXlsx(item.group.id, 'week')}
                          title="Скачать XLSX отчет за неделю"
                        >
                          <Download size={14} />
                          <span>XLSX</span>
                        </button>
                      )}
                      {item.isAdmin && (
                        <button
                          type="button"
                          className="mini-btn accent"
                          onClick={() => navigate('/admin-group')}
                        >
                          <Settings size={14} />
                          <span>Настроить</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Write/Edit Today's Daily Form */}
          {selectedMemberGroup && (
            <Card className="daily-form-card">
              <div className="daily-form-header">
                <div>
                  <h3>
                    Дейлик на {selectedMemberGroup.reportDate} — «{selectedMemberGroup.group.name}»
                  </h3>
                  <p className="daily-form-subtitle">
                    {selectedMemberGroup.isCutoffPassed && !selectedMemberGroup.isAdmin
                      ? `Отчет в группу (${selectedMemberGroup.group.groupReportTime}) уже отправлен. Изменение заблокировано до ${selectedMemberGroup.group.nextDayRolloverHour}:00.`
                      : `Пиши без воды! Отчет уйдет в группу в ${selectedMemberGroup.group.groupReportTime} (${selectedMemberGroup.group.timezone}).`}
                  </p>
                </div>
                {selectedMemberGroup.myTodayTask &&
                  (!selectedMemberGroup.isCutoffPassed || selectedMemberGroup.isAdmin) && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => handleDeleteTask(selectedMemberGroup.myTodayTask!)}
                    >
                      <Trash2 size={15} /> Удалить
                    </Button>
                  )}
              </div>

              {formFeedback && (
                <div className={`feedback-banner ${formFeedback.type}`}>{formFeedback.text}</div>
              )}

              <form onSubmit={handleSaveTodayDaily} className="daily-form">
                <div className="form-field">
                  <div className="form-label-row">
                    <label htmlFor="yesterday-input">1️⃣ Что делал (выполненные задачи):</label>
                    <span className="char-counter">{yesterdayText.length} / 560</span>
                  </div>
                  <textarea
                    id="yesterday-input"
                    rows={4}
                    placeholder="Опиши, что сделал по задачам (от 9 до 560 символов)..."
                    value={yesterdayText}
                    onChange={(e) => setYesterdayText(e.target.value)}
                    disabled={selectedMemberGroup.isCutoffPassed && !selectedMemberGroup.isAdmin}
                    required
                  />
                </div>

                <div className="form-field">
                  <div className="form-label-row">
                    <label htmlFor="today-input">2️⃣ Что буду делать (план на сегодня):</label>
                    <span className="char-counter">{todayText.length} / 560</span>
                  </div>
                  <textarea
                    id="today-input"
                    rows={4}
                    placeholder="Опиши план работ на сегодня (от 9 до 560 символов)..."
                    value={todayText}
                    onChange={(e) => setTodayText(e.target.value)}
                    disabled={selectedMemberGroup.isCutoffPassed && !selectedMemberGroup.isAdmin}
                    required
                  />
                </div>

                <div className="daily-form-actions">
                  <Button
                    type="submit"
                    disabled={
                      submitting || (selectedMemberGroup.isCutoffPassed && !selectedMemberGroup.isAdmin)
                    }
                  >
                    <Send size={16} />
                    <span>
                      {submitting
                        ? 'Сохранение...'
                        : selectedMemberGroup.myTodayTask
                          ? 'Обновить дейлик'
                          : 'Записать дейлик'}
                    </span>
                  </Button>
                </div>
              </form>
            </Card>
          )}
        </div>
      )}

      {/* History of User's Dailies */}
      <div className="history-section">
        <div className="section-header history-header">
          <h2>История моих дейликов</h2>
          <search className="filters-bar">
            {memberGroups.length > 1 && (
              <select
                className="filter-select"
                value={filterGroupId}
                onChange={(e) => setFilterGroupId(e.target.value)}
                aria-label="Фильтр по группе"
              >
                <option value="">Все мои группы</option>
                {memberGroups.map((m) => (
                  <option key={m.group.id} value={m.group.id}>
                    {m.group.name}
                  </option>
                ))}
              </select>
            )}

            <div className="period-pills">
              {[
                { id: 'all', label: 'Все' },
                { id: 'today', label: 'Сегодня' },
                { id: 'week', label: 'За неделю' },
                { id: 'month', label: 'За месяц' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`period-pill ${filterPeriod === p.id ? 'active' : ''}`}
                  onClick={() => setFilterPeriod(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="search-input-wrap">
              <Search size={16} className="search-icon" />
              <input
                type="search"
                placeholder="Поиск по задачам или дате..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </search>
        </div>

        {dailies.length === 0 ? (
          <Card className="empty-history-card">
            <p>За выбранный период дейликов пока нет.</p>
          </Card>
        ) : (
          <div className="dailies-list">
            {dailies.map((task) => (
              <Card key={task.id} className="daily-item-card">
                <div className="daily-item-header">
                  <div className="daily-item-badges">
                    <span className="group-tag">{task.groupName || 'Группа'}</span>
                    <span className="date-tag">📅 {task.reportDate}</span>
                    {task.isToday && <span className="today-tag">Текущий день</span>}
                  </div>
                  {task.canEdit && (
                    <div className="daily-item-actions">
                      <button
                        type="button"
                        className="icon-action-btn"
                        onClick={() => openEditModal(task)}
                        title="Редактировать"
                      >
                        <Edit3 size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-action-btn danger"
                        onClick={() => handleDeleteTask(task)}
                        title="Удалить"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>

                <div className="daily-item-body">
                  <div className="daily-block">
                    <h5>Что делал:</h5>
                    <p>{task.yesterday}</p>
                  </div>
                  <div className="daily-block">
                    <h5>Что буду делать:</h5>
                    <p>{task.today || 'Пусто (ожидает заполнения)'}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Edit Daily Modal */}
      <Modal
        isOpen={!!editingTask}
        onClose={() => setEditingTask(null)}
        title={`Редактировать дейлик за ${editingTask?.reportDate || ''}`}
      >
        <form onSubmit={handleEditModalSubmit} className="daily-form">
          {editError && <div className="feedback-banner error">{editError}</div>}
          <div className="form-field">
            <div className="form-label-row">
              <label htmlFor="edit-yesterday">Что делал:</label>
              <span className="char-counter">{editYesterday.length} / 560</span>
            </div>
            <textarea
              id="edit-yesterday"
              rows={4}
              value={editYesterday}
              onChange={(e) => setEditYesterday(e.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <div className="form-label-row">
              <label htmlFor="edit-today">Что буду делать:</label>
              <span className="char-counter">{editToday.length} / 560</span>
            </div>
            <textarea
              id="edit-today"
              rows={4}
              value={editToday}
              onChange={(e) => setEditToday(e.target.value)}
              required
            />
          </div>
          <div className="modal-form-actions">
            <Button type="button" variant="secondary" onClick={() => setEditingTask(null)}>
              Отмена
            </Button>
            <Button type="submit" disabled={editSaving}>
              {editSaving ? 'Сохранение...' : 'Сохранить'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
