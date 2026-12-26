'use client';
import { useState } from 'react';
import { useRequireAuth } from '@/hooks/useRequireAuth';
import UsersTab from './components/UsersTab';
import PaymentsTab from './components/PaymentsTab';
import PaymentMethodsTab from './components/PaymentMethodsTab';
import FilesTab from './components/FilesTab';
import AccessLogsTab from './components/AccessLogsTab';
import ArticlesTab from './components/ArticlesTab';
import { Users, CreditCard, FileText, Wallet, Eye, Newspaper } from 'lucide-react';
import { useLocale } from '@/lib/LocaleContext';
import { UI } from "@/lib/i18n";

type Tab = 'users' | 'payments' | 'paymentMethods' | 'files' | 'accessLogs' | 'articles';

export default function DashboardPage() {
  const { locale } = useLocale();
  const t = UI[locale];

  const { isLoading, user } = useRequireAuth({ requiredRole: 'ADMIN', redirectTo: '/', replace: false });
  const [activeTab, setActiveTab] = useState<Tab>('users');
  const [accessLogFileId, setAccessLogFileId] = useState<string | null>(null);

  const openAccessLogsForFile = (fileId: string) => {
    setAccessLogFileId(fileId);
    setActiveTab('accessLogs');
  };

  const TABS = [
    { id: 'users' as Tab, label: t.users, icon: Users },
    { id: 'payments' as Tab, label: t.payments, icon: CreditCard },
    { id: 'paymentMethods' as Tab, label: t.paymentMethods, icon: Wallet },
    { id: 'files' as Tab, label: t.files, icon: FileText },
    { id: 'accessLogs' as Tab, label: t.accessLogs, icon: Eye },
    { id: 'articles' as Tab, label: t.articlesManagement, icon: Newspaper },
  ];

  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-section-a section-padding flex items-center justify-center">
        <div className="text-[#8a6a6a]">{t.loading}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-section-a section-padding">
      <div className="max-w-7xl mx-auto px-4 py-25 sm:px-6">
        <div className="section-header">
          <span className="badge-primary">{t.dashboard}</span>
          <h1 className="text-3xl sm:text-4xl font-black text-[#2d1a1a] mt-3 mb-2 tracking-tight">
            {t.clinicManagement}
          </h1>
          <div className="divider-primary" />
        </div>

        {/* Tab navigation. The strip scrolls horizontally at narrow widths —
            there are seven tabs, and they must be usable at 375 px. */}
        <div className="flex gap-2 mb-8 flex-wrap overflow-x-auto pb-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`flex shrink-0 items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${activeTab === id
                  ? 'grad-rose text-white shadow-rose bg-secondary border border-[#fad4db]/60 cursor-pointer'
                  : 'bg-white/80 text-(--secondary) border border-[#fad4db]/60 hover:border-[#e8294a]/40 hover:text-[#e8294a] cursor-pointer'
                }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="card-base glass p-6">
          {activeTab === 'users' && <UsersTab />}
          {activeTab === 'payments' && <PaymentsTab />}
          {activeTab === 'paymentMethods' && <PaymentMethodsTab />}
          {activeTab === 'files' && <FilesTab onShowAccessLogs={openAccessLogsForFile} />}
          {activeTab === 'accessLogs' && (
            <AccessLogsTab
              fileId={accessLogFileId ?? undefined}
              onClearFilter={() => setAccessLogFileId(null)}
            />
          )}
          {activeTab === 'articles' && <ArticlesTab />}
        </div>
      </div>
    </div>
  );
}
