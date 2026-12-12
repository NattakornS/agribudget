import CategoryFilter from '@/components/CategoryFilter';
import QuickExpenseDialog from '@/components/QuickExpenseDialog';
import FloatingActionButton from '@/components/FloatingActionButton';
import PageNavHeader from '@/components/PageNavHeader';
import RecordList from '@/components/RecordList';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCropFilter } from '@/contexts/CropFilterContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { useYearFilter } from '@/contexts/YearFilterContext';
import { createExpense, deleteExpense, getExpenses, updateExpense } from '@/services/expenseService';
import type { Expense, ExpenseFormData } from '@/types';
import UserAvatar from '@/components/UserAvatar';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertCircle, Calendar } from 'lucide-react';
import { getUserProfiles, type UserProfile } from '@/services/profileService';

const ExpensePage = () => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const { selectedCropId, crops: contextCrops, selectedCrop } = useCropFilter();
  const crops = contextCrops;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [selectedCategory, setSelectedCategory] = useState(t('all'));
  const [userProfiles, setUserProfiles] = useState<Map<string, UserProfile>>(new Map());

  const { selectedYear, isAllYears } = useYearFilter();

  // Extract unique categories from expenses
  const expenseCategories = useMemo(() => {
    const uniqueCategories = [...new Set(expenses.map(expense => expense.categories?.name).filter(Boolean))];
    return uniqueCategories.map((name, index) => ({
      id: `category-${index}`,
      name: name || t('uncategorized'),
      color: ['green', 'blue', 'red', 'yellow', 'purple', 'orange'][index % 6]
    }));
  }, [expenses, t]);

  // Filter expenses list based on selected crop, year, and category
  const filteredExpenses = useMemo(() => {
    return expenses.filter(expense => {
      const expenseYear = new Date(expense.expense_date).getFullYear();
      const matchesYear = isAllYears || expenseYear === selectedYear;
      const matchesCrop = !selectedCropId || expense.crop_id === selectedCropId;
      const matchesCategory = selectedCategory === t('all') || expense.categories?.name === selectedCategory;
      console.log(expense.categories?.name ,selectedCategory);
      
      return matchesYear && matchesCrop && matchesCategory;
    });
  }, [expenses, selectedCropId, selectedYear, isAllYears, selectedCategory]);

  const refreshExpenses = async () => {
    try {
      const expensesData = await getExpenses();
      setExpenses(expensesData as unknown as Expense[]);
    } catch (err: any) {
      setError(err.message);
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const expensesData = await getExpenses();
        setExpenses(expensesData as unknown as Expense[]);
        const uniqueUserIds = [...new Set((expensesData as any[]).map((e) => e.user_id).filter(Boolean))];
        const profiles = await getUserProfiles(uniqueUserIds).catch(() => []);
        setUserProfiles(new Map(profiles.map((p) => [p.id, p])));
        setError(null);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const closeModal = () => {
    setIsModalOpen(false);
    setSelectedExpense(null);
  };

  const handleSubmitExpense = async (data: ExpenseFormData) => {
    try {
      if (selectedExpense) {
        await updateExpense(selectedExpense.id, data);
      } else {
        await createExpense(data);
      }
      await refreshExpenses();
      setError(null);
      closeModal();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDeleteExpense = async () => {
    if (!selectedExpense) return;
    if (window.confirm(t('areYouSureDeleteExpense'))) {
      try {
        await deleteExpense(selectedExpense.id);
        await refreshExpenses();
        setIsModalOpen(false);
        setSelectedExpense(null);
      } catch (err: any) {
        setError(err.message);
      }
    }
  };

  const handleOpenModal = (expense?: Expense) => {
    if (expense) {
      // Deductions created from a sale are edited through that sale to keep both in sync
      if (expense.source_income_id) {
        if (window.confirm(`${t('quick.autoExpenseHint')}\n\n${t('quick.openSale')}?`)) {
          navigate('/income', { state: { openIncomeId: expense.source_income_id } });
        }
        return;
      }
      setSelectedExpense(expense);
    } else {
      setSelectedExpense(null);
    }
    setIsModalOpen(true);
  };

  // const handleDeleteWrapper = async () => {
  //   try {
  //     await handleDeleteExpense();
  //   } catch (error) {
  //     // Error is already handled in handleDeleteExpense
  //   }
  // };

  const renderExpenseItem = (expense: Expense) => {
    const profile = expense.profiles ?? userProfiles.get(expense.user_id);
    const isOwn = user?.id === expense.user_id;
    const displayName =
      profile?.display_name ||
      (isOwn ? user?.user_metadata?.full_name || user?.email : null);
    const avatarUrl =
      profile?.avatar_url ||
      (isOwn ? user?.user_metadata?.avatar_url : null);
    return (
    <div className="flex justify-between items-start">
      <div className="flex-1">
        <div className="flex items-center gap-2 mb-2">
          <UserAvatar
            displayName={displayName}
            avatarUrl={avatarUrl}
            size="sm"
          />
          <h3 className="font-semibold text-foreground">
            {expense.categories?.name || t('uncategorized')}
          </h3>
          <Badge variant="secondary">
            {expense.crops?.name || t('noCrop')}
          </Badge>
          {expense.source_income_id && (
            <Badge variant="outline" className="border-green-600/40 text-green-700 dark:text-green-400">
              {t('quick.autoFromSale')}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1 text-sm text-muted-foreground mb-1">
          <Calendar className="h-3 w-3" />
          {new Date(expense.expense_date).toLocaleDateString()}
        </div>
        {expense.detail && (
          <p className="text-sm text-muted-foreground">{expense.detail}</p>
        )}
        {expense.updated_by && expense.updated_by !== expense.user_id && (
          <p className="text-xs text-muted-foreground italic">
            {t('editedBy')} {expense.updated_by === user?.id ? t('you') : expense.updater?.display_name || t('cropMember')}
          </p>
        )}
      </div>
      <div className="text-right">
        <div className="flex items-center gap-1 text-lg font-semibold text-red-600">
          ฿{expense.total?.toLocaleString('en-US')}
        </div>
      </div>
    </div>
  );
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex justify-between items-center">
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-48" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                  <Skeleton className="h-6 w-20" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Page Header with Cover Image */}
      <PageNavHeader
        title={t('expenses')}
        description={t('trackAndManageExpenses')}
        coverImage={selectedCrop?.crop_type?.image}
      />

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Category Filter */}
      <div className="sticky -top-4 z-10 -mx-4 px-4 py-2 bg-background/95 backdrop-blur-sm border-b">
        <CategoryFilter
          categories={expenseCategories}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
        />
      </div>

      {/* Summary Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t('summary')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 text-red-600">฿</div>
            <span className="text-sm text-muted-foreground">
              {selectedCropId ? t('filteredExpenses') : t('totalExpenses')}
            </span>
            <span className="text-lg font-semibold text-red-600">
              ฿{filteredExpenses.reduce((sum, expense) => sum + expense.total, 0).toLocaleString('en-US')}
            </span>
            <span className="text-sm text-muted-foreground">
              ({filteredExpenses.length} {t('records')}
              {selectedCropId && expenses.length !== filteredExpenses.length && 
                ` ${t('of')} ${expenses.length}`})
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Expenses List */}
      <RecordList
        records={filteredExpenses}
        onRecordClick={handleOpenModal}
        renderItem={renderExpenseItem}
      />

      <FloatingActionButton onClick={() => handleOpenModal()} />

      <QuickExpenseDialog
        isOpen={isModalOpen}
        onClose={closeModal}
        onSubmit={handleSubmitExpense}
        onDelete={() => void handleDeleteExpense()}
        crops={crops}
        expenses={expenses}
        editing={selectedExpense}
        defaultCropId={selectedCropId}
      />
    </div>
  );
};

export default ExpensePage;
