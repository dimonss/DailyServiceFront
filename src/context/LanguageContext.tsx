import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'ru' | 'en';

export const translations = {
  ru: {
    // Auth & Login
    loginTitle: 'DailyService',
    loginSubtitle: 'Войдите для управления командными дейликами и Telegram-ботом',
    googleError: 'Ошибка входа через Google',
    telegramError: 'Ошибка входа через Telegram',
    or: 'или',

    // Layout & Themes
    myDailiesNav: 'Мои дейлики',
    adminGroupNav: 'Моя группа (Админ)',
    userDefault: 'Пользователь',
    logout: 'Выйти',
    headerTitle: 'Дейли-сервис и стендапы',
    telegramSettings: 'Привязка Telegram',
    themeDark: 'Тёмная тема',
    themeLight: 'Светлая тема',
    themeSystem: 'Системная тема',
    secUnit: 'с',

    // Telegram Modal
    telegramConnected: 'Подключен (ID: {id})',
    telegramNotConnected: 'Telegram не привязан',
    telegramConnectDesc:
      'Привяжите ваш Telegram-аккаунт для автоматической синхронизации с группами и получения напоминаний в личные сообщения.',
    unlinkTelegramBtn: 'Отвязать Telegram',
    generateCode: 'Получить код привязки',
    codeValidTime: 'Код действителен 15 минут. Отправьте его боту:',
    copyCode: 'Скопировать команду',
    codeCopied: 'Скопировано в буфер обмена!',
    sendCodeInstruction: 'Откройте бота в Telegram и отправьте команду /link или нажмите кнопку ниже:',
    openInTelegram: 'Открыть бота в Telegram',
    linkedChatsTitle: 'Подключенные чаты ({count}):',
    unsubscribeChat: 'Отключить чат',
    chatDisconnectedToast: 'Чат «{name}» отключен',
    telegramUnlinkedToast: 'Telegram-аккаунт отвязан',

    // Common UI
    save: 'Сохранить',
    cancel: 'Отмена',
    edit: 'Редактировать',
    delete: 'Удалить',
    undo: 'Отменить',
    close: 'Закрыть',
    showingCount: 'Показано {start}–{end} из {total}',
    showPerPage: 'Показывать по:',
    prevPage: 'Предыдущая страница',
    nextPage: 'Следующая страница',
  },
  en: {
    // Auth & Login
    loginTitle: 'DailyService',
    loginSubtitle: 'Sign in to manage team daily standups & Telegram bot',
    googleError: 'Google sign-in failed',
    telegramError: 'Telegram sign-in failed',
    or: 'or',

    // Layout & Themes
    myDailiesNav: 'My Dailies',
    adminGroupNav: 'My Group (Admin)',
    userDefault: 'User',
    logout: 'Log out',
    headerTitle: 'Daily Standup Service',
    telegramSettings: 'Telegram Link',
    themeDark: 'Dark theme',
    themeLight: 'Light theme',
    themeSystem: 'System theme',
    secUnit: 's',

    // Telegram Modal
    telegramConnected: 'Connected (ID: {id})',
    telegramNotConnected: 'Telegram not linked',
    telegramConnectDesc:
      'Link your Telegram account to automatically sync with your team groups and receive personal daily reminders.',
    unlinkTelegramBtn: 'Unlink Telegram',
    generateCode: 'Generate Link Code',
    codeValidTime: 'Code is valid for 15 minutes. Send it to the bot:',
    copyCode: 'Copy command',
    codeCopied: 'Copied to clipboard!',
    sendCodeInstruction: 'Open the bot in Telegram and send the /link command or click below:',
    openInTelegram: 'Open Bot in Telegram',
    linkedChatsTitle: 'Connected Chats ({count}):',
    unsubscribeChat: 'Disconnect chat',
    chatDisconnectedToast: 'Chat "{name}" disconnected',
    telegramUnlinkedToast: 'Telegram account unlinked',

    // Common UI
    save: 'Save',
    cancel: 'Cancel',
    edit: 'Edit',
    delete: 'Delete',
    undo: 'Undo',
    close: 'Close',
    showingCount: 'Showing {start}–{end} of {total}',
    showPerPage: 'Per page:',
    prevPage: 'Previous page',
    nextPage: 'Next page',
  },
};

export type TranslationKey = keyof typeof translations.ru;

interface LanguageContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey, params?: Record<string, string | number | null | undefined>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem('lang');
    return saved === 'en' ? 'en' : 'ru';
  });

  const setLang = (newLang: Language) => {
    setLangState(newLang);
    localStorage.setItem('lang', newLang);
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = (key: TranslationKey, params?: Record<string, string | number | null | undefined>): string => {
    let text = translations[lang][key] || translations.ru[key] || key;
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        text = text.replace(`{${k}}`, String(v ?? ''));
      });
    }
    return text;
  };

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        language: lang,
        setLanguage: setLang,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
};
